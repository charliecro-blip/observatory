import { pgTable, text, uuid, timestamp, integer, index } from "drizzle-orm/pg-core";
import { testerProfiles } from "./testerProfile";

// A single browser alert, independent of recurring Compass subscriptions.
// Activity names, charts and busy intervals never enter the queue.
export const waveReminders = pgTable("wave_reminders", {
  id: uuid("id").primaryKey(),
  testerId: text("tester_id").notNull().references(() => testerProfiles.testerId, { onDelete: "cascade" }),
  startAt: timestamp("start_at", { withTimezone: true }).notNull(),
  leadMinutes: integer("lead_minutes").notNull(),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
}, (t) => [
  index("ix_wave_reminders_tester").on(t.testerId),
  index("ix_wave_reminders_due").on(t.nextAttemptAt),
]);
