import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("../docs/pending-achievement-function-fix.sql", import.meta.url),
  "utf8",
);

test("pending award correction uses the confirmed unique constraint instead of an ambiguous output-column name", () => {
  expect(sql).toContain(
    "ON CONFLICT ON CONSTRAINT achievement_awards_user_id_achievement_id_key DO NOTHING",
  );
  expect(sql).not.toContain("ON CONFLICT (user_id, achievement_id)");
});

test("pending correction derives the student from auth and never updates or deletes student data", () => {
  expect(sql).toContain("v_user_id uuid := auth.uid()");
  expect(sql).toContain("WHERE user_id = v_user_id");
  expect(sql).not.toMatch(/\b(?:DELETE\s+FROM|TRUNCATE|UPDATE\s+public\.)/i);
  expect(sql).not.toContain("wasted_time");
});

test("pending correction explicitly skips outbound email without relying on a migrated default", () => {
  expect(sql).toContain("(user_id, achievement_id, title, description, email_status)");
  expect(sql).toContain("eligible.description, 'skipped'");
  expect(sql).not.toMatch(/\b(?:net\.http_post|http_post|pg_notify)\s*\(/i);
});

test("pending correction keeps caller checks and all six existing study milestones", () => {
  expect(sql).toContain("IF v_user_id IS NULL THEN");
  expect(sql).toContain("RAISE EXCEPTION 'Authentication required'");
  expect(sql).toContain("SECURITY DEFINER\nSET search_path = public");
  expect(sql).toContain("FROM PUBLIC, anon;");
  expect(sql).toContain("TO authenticated, service_role;");
  for (const rule of [
    "v_session_count >= 1",
    "v_total_hours >= 10)",
    "v_total_hours >= 100)",
    "v_total_hours >= 500)",
    "v_longest_streak >= 7)",
    "v_longest_streak >= 30)",
  ]) {
    expect(sql).toContain(rule);
  }
});
