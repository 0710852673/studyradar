import { describe, expect, test } from "bun:test";
import { requireRestoreQuery } from "../src/lib/studyos/restore-guards";

describe("restore query safeguards", () => {
  test("returns successful query data", () => {
    expect(requireRestoreQuery("profile lookup", { data: [{ id: "student-a" }], error: null }))
      .toEqual([{ id: "student-a" }]);
  });

  test("stops restore when a prerequisite query fails", () => {
    expect(() => requireRestoreQuery("profile lookup", {
      data: [],
      error: { message: "permission denied" },
    })).toThrow("Backup restore profile lookup failed: permission denied");
  });
});
