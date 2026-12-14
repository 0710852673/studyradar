import { describe, expect, test } from "bun:test";
import {
  canSyncAchievements,
  syncAchievementNotices,
  type SavedAchievement,
} from "../src/lib/studyos/achievement-sync";

const award: SavedAchievement = {
  id: "award-1",
  title: "The First Step",
  description: "First session",
  awarded_at: "2026-12-14T05:00:00Z",
};
const now = new Date("2026-12-14T05:00:30Z").getTime();
const ok = (data: SavedAchievement[]) => Promise.resolve({ data, error: null });

describe("reliable automatic achievement notices", () => {
  test("preview, signed-out and loading states cannot synchronize real awards", () => {
    expect(canSyncAchievements(true, "admin", true)).toBe(false);
    expect(canSyncAchievements(false, "student", false)).toBe(false);
    expect(canSyncAchievements(true, null, false)).toBe(false);
    expect(canSyncAchievements(true, "student", false)).toBe(true);
  });
  test("a new award is published once even when it also appears in history", async () => {
    const notices: string[] = [];
    expect(
      await syncAchievementNotices({
        award: () => ok([award]),
        history: () => ok([award]),
        active: () => true,
        publish: (a) => notices.push(a.id),
        now,
      }),
    ).toBe(true);
    expect(notices).toEqual(["award-1"]);
  });
  test("failed RPC still restores saved awards and requests a retry", async () => {
    const notices: string[] = [];
    expect(
      await syncAchievementNotices({
        award: () => Promise.resolve({ data: null, error: { message: "temporary failure" } }),
        history: () => ok([award]),
        active: () => true,
        publish: (a) => notices.push(a.id),
        now,
      }),
    ).toBe(false);
    expect(notices).toEqual(["award-1"]);
  });
  test("network rejection restores history rather than dropping feedback", async () => {
    const notices: string[] = [];
    expect(
      await syncAchievementNotices({
        award: () => Promise.reject(new Error("offline")),
        history: () => ok([award]),
        active: () => true,
        publish: (a) => notices.push(a.id),
        now,
      }),
    ).toBe(false);
    expect(notices).toHaveLength(1);
  });
  test("interrupted sync is recovered from recent history without celebrating old awards", async () => {
    const celebrations: boolean[] = [];
    await syncAchievementNotices({
      award: () => ok([]),
      history: () => ok([award, { ...award, id: "old", awarded_at: "2026-12-01T05:00:00Z" }]),
      active: () => true,
      publish: (_, celebrate) => celebrations.push(celebrate),
      now,
    });
    expect(celebrations).toEqual([true, false]);
  });
  test("account changes or leaving a preview suppress stale results", async () => {
    let count = 0;
    await syncAchievementNotices({
      award: () => ok([award]),
      history: () => ok([award]),
      active: () => false,
      publish: () => count++,
    });
    expect(count).toBe(0);
  });
});
