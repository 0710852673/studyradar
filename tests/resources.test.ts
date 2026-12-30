import { describe, expect, test } from "bun:test";
import { normalizeWebUrl, resourceUrlKey, splitSubjects } from "../src/lib/studyos/resources";

describe("Resource Hub input helpers", () => {
  test("normalizes valid HTTP and HTTPS links and removes fragments", () => {
    expect(normalizeWebUrl(" https://example.com/notes#chapter-1 ")).toBe(
      "https://example.com/notes",
    );
    expect(normalizeWebUrl("http://example.org/papers/")).toBe("http://example.org/papers/");
  });

  test("rejects unsafe schemes, credentials and non-public-looking hostnames", () => {
    expect(() => normalizeWebUrl("javascript:alert(1)")).toThrow();
    expect(() => normalizeWebUrl("ftp://example.com/file")).toThrow();
    expect(() => normalizeWebUrl("https://user:pass@example.com")).toThrow();
    expect(() => normalizeWebUrl("https://localhost")).toThrow();
  });

  test("uses the same duplicate key across scheme, case, fragment and trailing slash", () => {
    expect(resourceUrlKey("https://Example.com/notes/#top")).toBe(
      resourceUrlKey("http://example.com/notes"),
    );
  });

  test("trims, removes duplicate subjects and caps the list", () => {
    expect(splitSubjects(" Physics, Chemistry, Physics , Maths ")).toEqual([
      "Physics",
      "Chemistry",
      "Maths",
    ]);
    expect(
      splitSubjects(Array.from({ length: 15 }, (_, index) => `Subject ${index}`).join(",")),
    ).toHaveLength(12);
  });
});
