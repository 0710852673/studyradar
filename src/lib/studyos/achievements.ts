import type { StudySession } from "./types";

export interface Achievement {
  id: string;
  title: string;
  description: string;
  goal: number;
  progress: (ctx: AchievementContext) => number;
}

export interface AchievementContext {
  totalHours: number;
  currentStreak: number;
  longestStreak: number;
  sessions: StudySession[];
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: "h10",
    title: "First 10 Hours",
    description: "Log 10 total study hours",
    goal: 10,
    progress: (c) => c.totalHours,
  },
  {
    id: "h100",
    title: "First 100 Hours",
    description: "Log 100 total study hours",
    goal: 100,
    progress: (c) => c.totalHours,
  },
  {
    id: "h500",
    title: "500 Study Hours",
    description: "The long game pays off",
    goal: 500,
    progress: (c) => c.totalHours,
  },
  {
    id: "s7",
    title: "7 Day Streak",
    description: "Study 7 days in a row",
    goal: 7,
    progress: (c) => c.longestStreak,
  },
  {
    id: "s30",
    title: "30 Day Streak",
    description: "A full month of consistency",
    goal: 30,
    progress: (c) => c.longestStreak,
  },
  {
    id: "first",
    title: "The First Step",
    description: "Log your very first session",
    goal: 1,
    progress: (c) => c.sessions.length,
  },
];

/** Positive, actionable feedback; wasted time never participates in milestones. */
export function achievementEncouragement(ctx: AchievementContext): string {
  if (ctx.sessions.length === 0)
    return "Every habit starts with one step. Log your first study session to earn your first award.";
  const nextHours = ACHIEVEMENTS.find((a) => a.id.startsWith("h") && ctx.totalHours < a.goal);
  if (nextHours) {
    const minutes = Math.ceil((nextHours.goal - ctx.totalHours) * 60);
    const remaining =
      minutes < 60
        ? `${minutes} more study minutes`
        : `${Math.ceil(minutes / 60)} more study hours`;
    return `Your effort counts. ${remaining} to reach ${nextHours.title} — one focused session at a time.`;
  }
  return "Look how far you have come. Every focused session strengthens your study habit.";
}
