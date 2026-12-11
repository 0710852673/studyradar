import { describe, expect, test } from "bun:test";
import { ACHIEVEMENTS, type AchievementContext } from "../src/lib/studyos/achievements";

describe("automatic achievement milestones", () => {
  const context: AchievementContext = {
    totalHours: 100,
    currentStreak: 7,
    longestStreak: 30,
    sessions: [{} as never],
  };

  test("defines the full set of durable award IDs", () => {
    expect(ACHIEVEMENTS.map((achievement) => achievement.id)).toEqual([
      "h10", "h100", "h500", "s7", "s30", "first",
    ]);
  });

  test("calculates hour, streak and first-session progress from saved study data", () => {
    const progress = Object.fromEntries(
      ACHIEVEMENTS.map((achievement) => [achievement.id, achievement.progress(context)]),
    );
    expect(progress).toEqual({
      h10: 100,
      h100: 100,
      h500: 100,
      s7: 30,
      s30: 30,
      first: 1,
    });
  });

  test("keeps unearned milestones below their thresholds", () => {
    const early: AchievementContext = {
      totalHours: 2.5,
      currentStreak: 2,
      longestStreak: 2,
      sessions: [{} as never],
    };
    expect(ACHIEVEMENTS.find((a) => a.id === "h10")?.progress(early)).toBe(2.5);
    expect(ACHIEVEMENTS.find((a) => a.id === "s7")?.progress(early)).toBe(2);
  });
});
