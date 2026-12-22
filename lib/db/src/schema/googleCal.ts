import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const googleCalTokens = pgTable("google_cal_tokens", {
  id: serial("id").primaryKey(),
  testerId: text("tester_id").notNull().unique(),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  calendarEmail: text("calendar_email"),
  // Existing connections only read the primary calendar until their owner
  // opts in. No event content or secondary calendar IDs are stored.
  calendarMode: text("calendar_mode").$type<"primary" | "reference" | "busy">(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
