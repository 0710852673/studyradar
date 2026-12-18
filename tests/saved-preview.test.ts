import { describe, expect, test } from "bun:test";
import { savedAccountId } from "../src/lib/studyos/saved";

describe("saved library account isolation", () => {
  test("preview never supplies a real account id to saved reads or writes", () => {
    expect(savedAccountId("student-a", true)).toBeUndefined();
    expect(savedAccountId("admin-a", true)).toBeUndefined();
  });
  test("member library remains scoped to the current account", () => {
    expect(savedAccountId("student-a", false)).toBe("student-a");
    expect(savedAccountId("student-b", false)).toBe("student-b");
    expect(savedAccountId(null, false)).toBeNull();
  });
});
