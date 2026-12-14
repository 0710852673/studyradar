export interface SavedAchievement {
  id: string;
  title: string;
  description: string;
  awarded_at: string;
}

interface AwardResult {
  data: SavedAchievement[] | null;
  error: { message: string } | null;
}

/** Never synchronize browser-only samples against a real student's account. */
export function canSyncAchievements(ready: boolean, userId: string | null, preview: boolean) {
  return ready && Boolean(userId) && !preview;
}

/** Restore history even after a failed write, and recover awards from interrupted syncs. */
export async function syncAchievementNotices(options: {
  award: () => PromiseLike<AwardResult>;
  history: () => PromiseLike<AwardResult>;
  active: () => boolean;
  publish: (award: SavedAchievement, celebrate: boolean) => void;
  now?: number;
}): Promise<boolean> {
  const newlyAwarded = new Set<string>();
  let success = true;
  const now = options.now ?? Date.now();
  try {
    const result = await options.award();
    if (!options.active()) return false;
    success = !result.error;
    for (const award of result.data ?? []) {
      newlyAwarded.add(award.id);
      options.publish(award, true);
    }
  } catch {
    if (!options.active()) return false;
    success = false;
  }
  try {
    const result = await options.history();
    if (!options.active()) return false;
    success = success && !result.error;
    for (const award of result.data ?? []) {
      if (newlyAwarded.has(award.id)) continue;
      const age = now - new Date(award.awarded_at).getTime();
      options.publish(award, age >= 0 && age < 60_000);
    }
  } catch {
    success = false;
  }
  return success;
}
