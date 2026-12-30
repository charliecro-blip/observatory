import { randomInt, randomUUID } from "node:crypto";
import { Router, type Request, type Response, type IRouter } from "express";
import { rateLimit } from "express-rate-limit";
import { and, eq, gt, isNull, isNotNull, lt, sql } from "drizzle-orm";
import { db, waveSyncRecords as records, waveSyncDevices as devices, waveSyncInvites as invites } from "@workspace/db";
import { verifySession } from "../lib/accountAuth.js";
import { hashSessionToken } from "../lib/sessionToken.js";

const router: IRouter = Router();
const lifetime = 10 * 60_000;
const limit = 1_500_000; // below the app's 2 MB JSON envelope
const kinds = new Set(["iphone", "phone", "browser", "tablet"]);
const validKey = (v: unknown) => typeof v === "string" && /^B[A-Za-z0-9_-]{86}$/.test(v);
const validId = (v: unknown) => typeof v === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const sealed = (v: unknown, max = limit) => typeof v === "string" && v.length >= 40 && v.length <= max && /^[a-zA-Z0-9_-]+$/.test(v);
const ok = (res: Response, value: object = {ok:true}) => { res.json(value); };
const fail = (res: Response, status: number, error: string) => { res.status(status).json({error}); };
const missing = (res: Response) => fail(res, 410, "expired");
const invalid = (res: Response) => fail(res, 400, "invalid");

// This token belongs to this router alone. The Compass session is sent
// only to the account endpoints in a first-party browser.
function tokenHash(req: Request) {
  const token = req.get("authorization")?.match(/^Bearer (awd_[A-Za-z0-9_-]{43})$/)?.[1];
  return token ? hashSessionToken(token) : null;
}
async function account(req: Request) {
  const id = req.get("x-tester-id")?.trim(), session = req.get("x-session-token")?.trim();
  if (!id || !session) return null;
  return (await verifySession(id,session)).state === "valid" ? id : null;
}
router.use((req,res,next) => {
  res.set("Cache-Control","private, no-store");
  if (req.method !== "POST" || !req.is("application/json") || !req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    invalid(res); return;
  }
  next();
});
const codeLimiter = rateLimit({windowMs:10 * 60000, limit:18, standardHeaders:"draft-7", legacyHeaders:false,
  handler: (_req,res) => fail(res,429,"slow_down")});
const inviteLimiter = rateLimit({windowMs:10 * 60000, limit:30, standardHeaders:"draft-7", legacyHeaders:false,
  handler: (_req,res) => fail(res,429,"slow_down")});

router.post("/account", async (req,res) => {
  const id = await account(req);
  if (!id) return fail(res,401,"sign_in");
  const [row] = await db.select({id:records.id}).from(records).where(eq(records.testerId,id));
  ok(res,{id:row?.id ?? null});
});

router.post("/create", async (req,res) => {
  const testerId = await account(req);
  if (!testerId) return fail(res,401,"sign_in");
  const {id,payload,kind} = req.body, hash = tokenHash(req);
  if (!hash || !validId(id) || !sealed(payload) || !kinds.has(kind)) return invalid(res);
  const created = await db.transaction(async tx => {
    const [row] = await tx.insert(records).values({id,testerId,payload}).onConflictDoNothing().returning({id:records.id});
    if (!row) return false;
    await tx.insert(devices).values({tokenHash:hash, recordId:id,kind});
    return true;
  });
  if (!created) return fail(res,409,"already_exists");
  ok(res,{id,revision:1});
});

router.post("/erase", async (req,res) => {
  const owner = await account(req);
  if (!owner) return fail(res,401,"sign_in");
  if (!validId(req.body.id)) return invalid(res);
  const [gone] = await db.delete(records).where(and(eq(records.testerId,owner),eq(records.id,req.body.id))).returning({id:records.id});
  if (!gone) return missing(res);
  ok(res);
});

// A code only lets a second device present its public key for approval.
// Claim in a single conditional update: two scans cannot both succeed.
router.post("/pair/claim", codeLimiter, async (req,res) => {
  const {code,recipient,kind,expected} = req.body, hash = tokenHash(req);
  if (!hash || !validKey(recipient) || !kinds.has(kind) || typeof code !== "string" || !/^\d{8}$/.test(code)) return invalid(res);
  if (expected != null && !validId(expected)) return invalid(res);
  const [offer] = await db.update(invites).set({recipient,kind,claimHash:hash})
    .where(and(eq(invites.codeHash,hashSessionToken(code)),gt(invites.expiresAt,new Date()),isNull(invites.claimHash),
      expected ? eq(invites.recordId,expected) : undefined))
    .returning({id:invites.id,recordId:invites.recordId,sender:invites.sender,expiresAt:invites.expiresAt});
  if (!offer) return missing(res);
  ok(res,offer);
});

router.post("/pair/wait", async (req,res) => {
  const hash = tokenHash(req);
  if (!hash || !validId(req.body.id)) return invalid(res);
  const [row] = await db.select({wrapped:invites.wrapped}).from(invites)
    .where(and(eq(invites.id,req.body.id),eq(invites.claimHash,hash),gt(invites.expiresAt,new Date())));
  if (!row) return missing(res);
  ok(res,{wrapped:row.wrapped});
});

router.post("/pair/finish", async (req,res) => {
  const hash = tokenHash(req);
  if (!hash || !validId(req.body.id)) return invalid(res);
  const result = await db.transaction(async tx => {
    const [invite] = await tx.delete(invites).where(and(eq(invites.id,req.body.id),eq(invites.claimHash,hash),
      gt(invites.expiresAt,new Date()),isNotNull(invites.wrapped))).returning();
    if (!invite || !invite.kind) return null;
    await tx.insert(devices).values({recordId:invite.recordId,kind:invite.kind,tokenHash:hash});
    return invite.recordId;
  });
  if (!result) return missing(res);
  ok(res,{id:result});
});

// Every remaining operation needs a live, narrowly scoped device grant.
router.use(async (req,res,next) => {
  const hash = tokenHash(req);
  const [grant] = hash ? await db.select({id:devices.id,recordId:devices.recordId})
    .from(devices).where(eq(devices.tokenHash,hash)).limit(1) : [];
  if (!grant) { fail(res,401,"unlinked"); return; }
  res.locals.grant = grant;
  next();
});

router.post("/read", async (req,res) => {
  const {recordId} = res.locals.grant;
  const rev = req.body.revision;
  if (!Number.isSafeInteger(rev) || rev < 0) return invalid(res);
  const [snapshot] = await db.select({id:records.id, revision:records.revision,
    payload:sql<string|null>`case when ${records.revision} = ${rev} then null else ${records.payload} end`})
    .from(records).where(eq(records.id,recordId));
  if (!snapshot) return missing(res);
  ok(res,snapshot);
});

router.post("/write", async (req,res) => {
  const {recordId} = res.locals.grant;
  const {revision,payload} = req.body;
  if (!Number.isSafeInteger(revision) || revision < 1 || !sealed(payload)) return invalid(res);
  const [row] = await db.update(records).set({payload,revision:revision+1})
    .where(and(eq(records.id,recordId),eq(records.revision,revision))).returning({revision:records.revision});
  if (!row) return fail(res,409,"reread");
  ok(res,row);
});

router.post("/devices", async (_req,res) => {
  const {id,recordId} = res.locals.grant;
  const rows = await db.select({id:devices.id,kind:devices.kind,createdAt:devices.createdAt})
    .from(devices).where(eq(devices.recordId,recordId)).orderBy(devices.createdAt);
  ok(res,{self:id,devices:rows});
});
router.post("/leave", async (_req,res) => {
  const {id} = res.locals.grant;
  await db.delete(devices).where(eq(devices.id,id));
  ok(res);
});
router.post("/revoke", async (req,res) => {
  const owner = await account(req), {recordId,id} = res.locals.grant;
  if (!owner) return fail(res,401,"sign_in");
  if (!validId(req.body.id) || req.body.id === id) return invalid(res);
  const [row] = await db.select({id:records.id}).from(records)
    .where(and(eq(records.id,recordId),eq(records.testerId,owner)));
  if (!row) return fail(res,403,"wrong_account");
  await db.delete(devices).where(and(eq(devices.id,req.body.id),eq(devices.recordId,recordId)));
  ok(res);
});

router.post("/pair/open", inviteLimiter, async (req,res) => {
  const {id:issuer, recordId} = res.locals.grant;
  const owner = await account(req);
  if (!owner) return fail(res,401,"sign_in");
  if (!validKey(req.body.sender)) return invalid(res);
  const [row] = await db.select({id:records.id}).from(records)
    .where(and(eq(records.id,recordId),eq(records.testerId,owner)));
  if (!row) return fail(res,403,"wrong_account");
  const [{total}] = await db.select({total:sql<number>`count(*)::integer`}).from(devices).where(eq(devices.recordId,recordId));
  if (total >= 8) return fail(res,409,"device_limit");
  const now = new Date(), expiresAt = new Date(+now+lifetime);
  const code = String(randomInt(100_000_000)).padStart(8,"0"), id = randomUUID();
  const values = {id,issuer,recordId,expiresAt,codeHash:hashSessionToken(code),sender:req.body.sender,
    recipient:null,claimHash:null,wrapped:null,kind:null};
  await db.delete(invites).where(lt(invites.expiresAt,now));
  await db.insert(invites).values(values).onConflictDoUpdate({target:invites.recordId,set:values});
  ok(res,{code,id,expiresAt});
});

const issuedBy = (id: string, device: string) =>
  and(eq(invites.id,id),eq(invites.issuer,device),gt(invites.expiresAt,new Date()));

router.post("/pair/check", async (req,res) => {
  if (!validId(req.body.id)) return invalid(res);
  const [row] = await db.select({recipient:invites.recipient,kind:invites.kind}).from(invites)
    .where(issuedBy(req.body.id,res.locals.grant.id));
  if (!row) return missing(res);
  ok(res,row);
});

router.post("/pair/approve", async (req,res) => {
  const {id,recipient,wrapped} = req.body;
  if (!validId(id) || !validKey(recipient) || !sealed(wrapped,256)) return invalid(res);
  const [row] = await db.update(invites).set({wrapped})
    .where(and(issuedBy(id,res.locals.grant.id),eq(invites.recipient,recipient),isNull(invites.wrapped)))
    .returning({id:invites.id});
  if (!row) return missing(res);
  ok(res);
});

router.post("/pair/cancel", async (req,res) => {
  if (!validId(req.body.id)) return invalid(res);
  await db.delete(invites).where(and(eq(invites.id,req.body.id),eq(invites.issuer,res.locals.grant.id)));
  ok(res);
});

// Never log a query, request body, pairing secret or device credential on
// a database error. The device retains its own pending copy for a retry.
router.use((_error: unknown, _req: Request, res: Response, _next: import("express").NextFunction) => {
  fail(res,503,"unavailable");
});
export default router;
