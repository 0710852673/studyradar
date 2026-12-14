import { describe, expect, test } from "bun:test";
import {
  ACHIEVEMENTS,
  achievementEncouragement,
  type AchievementContext,
} from "../src/lib/studyos/achievements";

describe("automatic achievement milestones", () => {
  const context: AchievementContext = {
    totalHours: 100,
    currentStreak: 7,
    longestStreak: 30,
    sessions: [{} as never],
  };

  test("defines the full set of durable award IDs", () => {
    expect(ACHIEVEMENTS.map((achievement) => achievement.id)).toEqual([
      "h10",
      "h100",
      "h500",
      "s7",
      "s30",
      "first",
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

describe("student encouragement", () => {
  test("encourages a first study session when there is no study data", () => {
    expect(
      achievementEncouragement({ totalHours: 0, currentStreak: 0, longestStreak: 0, sessions: [] }),
    ).toContain("first study session");
  });
  test("uses exact remaining study minutes near a milestone", () => {
    expect(
      achievementEncouragement({
        totalHours: 9.5,
        currentStreak: 1,
        longestStreak: 1,
        sessions: [{} as never],
      }),
    ).toContain("30 more study minutes");
  });
  test("moves to the next milestone after reaching ten hours", () => {
    expect(
      achievementEncouragement({
        totalHours: 10,
        currentStreak: 1,
        longestStreak: 1,
        sessions: [{} as never],
      }),
    ).toContain("First 100 Hours");
  });
});
