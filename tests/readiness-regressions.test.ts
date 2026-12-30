import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { minutesBySubject } from "../src/lib/studyos/admin-data";
import {
  parseNoticeHistory,
  shouldAcceptNoticeHistory,
} from "../src/lib/studyos/notification-history";
import { securityEventPayload } from "../src/lib/studyos/security";

test("subject hours sum durations rather than counting study entries", () => {
  expect(
    minutesBySubject([
      { subject: "Physics", minutes: 120 },
      { subject: "Physics", minutes: 45 },
      { subject: "Maths", minutes: 30 },
    ]),
  ).toEqual([
    ["Physics", 165],
    ["Maths", 30],
  ]);
});
test("notice history preserves server read state and total unread beyond display limit", () => {
  const history = parseNoticeHistory({
    items: [
      {
        id: "notice-1",
        kind: "achievement",
        title: "Milestone",
        body: "Keep going",
        created_at: "2026-12-30T00:00:00Z",
        read_at: "2026-12-30T01:00:00Z",
      },
    ],
    unread: 42,
  });
  expect(history.notices[0]?.read).toBe(true);
  expect(history.unread).toBe(42);
});
test("malformed history cannot be shown as a successful empty list", () => {
  expect(() => parseNoticeHistory({ items: [], unread: -1 })).toThrow();
  expect(() => parseNoticeHistory({ items: [{ id: "broken" }], unread: 0 })).toThrow();
});
test("preview and stale account notice responses are isolated", () => {
  expect(shouldAcceptNoticeHistory("student-a", "student-b", false)).toBe(false);
  expect(shouldAcceptNoticeHistory("student-a", "student-a", true)).toBe(false);
  expect(shouldAcceptNoticeHistory("student-a", "student-a", false)).toBe(true);
});
test("browser security signals contain no identities or raw device attributes", () => {
  expect(securityEventPayload("sign_in_failed", "/auth")).toEqual({
    kind: "sign_in_failed",
    path: "/auth",
  });
  expect(securityEventPayload("sign_in_success", "/auth")).toBeNull();
  expect(securityEventPayload("google_sign_in_failed", "/private/student-a")).toEqual({
    kind: "google_sign_in_failed",
    path: null,
  });
});
test("pending notification SQL is owner-only, idempotent and preserves history", () => {
  const sql = readFileSync("docs/pending-notification-storage.sql", "utf8");
  expect(sql).toContain("user_id = (select auth.uid())");
  expect(sql).toContain("ON CONFLICT (user_id, source_key) DO NOTHING");
  expect(sql).toContain("WHERE user_id = v_user AND read_at IS NULL");
  expect(sql).not.toMatch(/\b(?:DELETE FROM|TRUNCATE TABLE|DROP TABLE|http_post)\b/i);
});
test("pending security hardening restricts insert columns and attribution", () => {
  const sql = readFileSync("docs/pending-security-event-hardening.sql", "utf8");
  expect(sql).toContain("GRANT INSERT(kind, path)");
  expect(sql).toContain("AND email IS NULL AND detail IS NULL AND user_agent IS NULL");
  expect(sql).toContain("AND user_id IS NULL");
  expect(sql).not.toMatch(/GRANT INSERT\([^)]*(?:email|user_id|severity)/i);
});
