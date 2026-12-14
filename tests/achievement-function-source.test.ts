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
