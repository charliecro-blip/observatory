import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { expect, it, describe } from "vitest";
import { webcrypto } from "node:crypto";

const base = join(__dirname, "../artifacts/tides");
const html = readFileSync(join(base, "astrowaves/web/app.html"), "utf8");
const section = html.slice(html.indexOf("var FB_KINDS ="), html.indexOf("// ---------- Find a time:"));
const revision = readFileSync(join(base, "static/waves/index.html"), "utf8")
  .match(/name="astrowaves-build" content="([^"]+)"/)?.[1];

function openForm() {
  const form = {
    disabled: false, isConnected: true, textContent: "Send", focus() {},
    getAttribute: (key: string) => key === "data-kind" ? "idea" : "",
  };
  const note = { value: "Can I see next week?", disabled: false };
  const name = { value: "Reader", disabled: false };
  const status = { textContent: "" };
  const records: { submissionId: string; context: Record<string, string> }[] = [];
  const replies: Array<Promise<{ ok: boolean; json: () => Promise<object> }>> = [];
  const fields: Record<string, unknown> = { "fb-note": note, "fb-from": name, "fb-state": status };
  let closed = false, sent = "";
  const web = vm.createContext({
    setTimeout, clearTimeout, AbortController, crypto: webcrypto, innerWidth: 320, innerHeight: 640,
    S: { birth: { date: "private date" }, goals: [{ label: "private words" }], stats: false, loc: { city: "private city" } },
    document: { getElementById: (s: string) => fields[s], querySelector: () => ({ content: revision }) },
    HOST: null, location: { hostname: "localhost" }, TAB: "today", layer: { querySelectorAll: () => [] },
    save() {}, closeSheet() { closed = true; }, toast(t: string) { sent = t; },
    fetch(_url: string, params: RequestInit) { records.push(JSON.parse(String(params.body))); return replies.shift(); }
  });
  vm.runInContext(section, web);
  function send() { return web.sendFeedback(form); }
  function reply(ok: boolean, json: object = { ok }) {
    replies.push(Promise.resolve({ ok, json: async () => json }));
  }
  return { send, reply, form, name, note, records, web, replies, status, closed: () => closed, sent: () => sent };
}

describe("Astrowaves feedback from the beta", () => {
  it("restores the controls and original draft on failure, with the same receipt on retry", async () => {
    const f = openForm();
    f.reply(false);
    await f.send();
    expect(f.closed()).toBe(false);
    expect(f.form).toMatchObject({ disabled: false, textContent: "Try again" });
    expect(f.note).toMatchObject({ disabled: false, value: "Can I see next week?" });
    expect(f.name).toMatchObject({ disabled: false, value: "Reader" });
    expect(f.status.textContent).toContain("couldn’t confirm");
    f.reply(true);
    await Promise.all([f.send(), f.send()]);
    expect(f.records).toHaveLength(2);
    expect(f.records[0].submissionId).toMatch(/^[0-9a-f]{32}$/);
    expect(f.records[0].submissionId).toEqual(f.records[1].submissionId);
    expect(f.records[0].context).toMatchObject({ view: "today", from: "Reader", build: revision, surface: "astrowaves-web" });
    expect(revision).toMatch(/^Web [0-9a-f]{8}$/);
    expect(JSON.stringify(f.records)).not.toContain("private");
    expect(f.closed()).toBe(true);
    expect(f.sent()).toBe("Feedback sent to Charlie");
  });
  it("does not treat a fallback page as a receipt and allows an edit to have a new ID", async () => {
    const f = openForm();
    f.reply(true, {});
    await f.send();
    expect(f.closed()).toBe(false);
    f.note.value = "Different note";
    f.name.value = "";
    f.reply(true);
    await f.send();
    expect(f.records[0].submissionId).not.toBe(f.records[1].submissionId);
    expect(f.records[1].context.from).toBe("");
    expect(f.records[1].context.install).toBe(f.records[0].context.install);
  });
  it("does not close a new sheet in response to an older note", async () => {
    const f = openForm();
    f.reply(true);
    const result = f.send();
    f.form.isConnected = false;
    await result;
    expect(f.closed()).toBe(false);
    expect(f.sent()).toBe("");
  });
});
