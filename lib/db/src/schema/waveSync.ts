import { pgTable, text, uuid, timestamp, integer, index } from "drizzle-orm/pg-core";
import { testerProfiles } from "./testerProfile";

// One encrypted Astrowaves record per participating account. No birth
// details, activities, notes or encryption keys in server-readable columns.
export const waveSyncRecords = pgTable("wave_sync_records", {
  id: uuid("id").primaryKey(),
  testerId: text("tester_id").notNull().unique().references(() => testerProfiles.testerId, { onDelete: "cascade" }),
  revision: integer("revision").default(1).notNull(),
  payload: text("payload").notNull(),
});

export const waveSyncDevices = pgTable("wave_sync_devices", {
  tokenHash: text("token_hash").primaryKey(),
  id: uuid("id").defaultRandom().unique().notNull(),
  recordId: uuid("record_id").notNull().references(() => waveSyncRecords.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("ix_wave_sync_devices_record").on(t.recordId)]);

// A new invitation invalidates the previous one. The eight-digit code
// only requests access. An existing device must approve that specific
// public key before the new device can retrieve a wrapped record key.
export const waveSyncInvites = pgTable("wave_sync_invites", {
  recordId: uuid("record_id").primaryKey().references(() => waveSyncRecords.id, { onDelete: "cascade" }),
  issuer: uuid("issuer").notNull().references(() => waveSyncDevices.id, { onDelete: "cascade" }),
  id: uuid("id").defaultRandom().unique().notNull(),
  codeHash: text("code_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  sender: text("sender").notNull(),
  recipient: text("recipient"),
  claimHash: text("claim_hash").unique(),
  kind: text("kind"),
  wrapped: text("wrapped"),
});
