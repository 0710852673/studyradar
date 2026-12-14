import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { createFileRoute } from "@tanstack/react-router";
import { Flame, Lock, Trophy } from "lucide-react";
import { AppShell } from "@/components/studyos/AppShell";
import { Panel, StatCard } from "@/components/studyos/Primitives";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useStudyOS } from "@/lib/studyos/store";
import { ACHIEVEMENTS, achievementEncouragement } from "@/lib/studyos/achievements";
import { streaks, totalMinutes } from "@/lib/studyos/analytics";

export const Route = createFileRoute("/achievements")({
  head: () => ({
    meta: [
      { title: "Achievements & Streaks — Study Radar" },
      {
        name: "description",
        content: "Unlock study milestones, keep your streak alive and stay motivated.",
      },
      { property: "og:title", content: "Achievements & Streaks — Study Radar" },
      {
        property: "og:description",
        content: "Milestones for hours studied, streaks kept and papers completed.",
      },
    ],
  }),
  component: AchievementsPage,
});

function AchievementsPage() {
  const { data, profile, session, isAdminPreviewData } = useStudyOS();
  const userId = session?.user?.id;
  const [saved, setSaved] = useState<{ userId: string; ids: string[] } | null>(null);
  const [historyError, setHistoryError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!userId || isAdminPreviewData) return;
    let alive = true;
    const load = async () => {
      try {
        const { data: awards, error } = await supabase
          .from("achievement_awards")
          .select("achievement_id")
          .eq("user_id", userId);
        if (!alive) return;
        setHistoryError(Boolean(error));
        if (!error) setSaved({ userId, ids: (awards ?? []).map((a) => a.achievement_id) });
      } catch {
        if (alive) setHistoryError(true);
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, [userId, isAdminPreviewData, data.sessions, retry]);
  if (!profile) return null;
  const savedIds = new Set(!isAdminPreviewData && saved?.userId === userId ? saved?.ids : []);

  const s = streaks(data.sessions);
  const ctx = {
    totalHours: totalMinutes(data.sessions) / 60,
    currentStreak: s.current,
    longestStreak: s.longest,
    sessions: data.sessions,
  };

  const milestone =
    s.current >= 30
      ? "Legendary consistency — 30+ days straight."
      : s.current >= 7
        ? "One full week of momentum. Don't break it."
        : s.current >= 3
          ? "Three days in. The habit is forming."
          : "Study today to start a new streak.";

  return (
    <AppShell title="Achievements" subtitle="Proof that the hours added up">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Current streak" value={`${s.current} days`} icon={Flame} accent />
        <StatCard label="Longest streak" value={`${s.longest} days`} icon={Trophy} />
        <StatCard label="Missed days" value={s.missed} hint="Since your first session" />
      </div>

      <Panel className="mt-4">
        <p className="text-sm text-primary">{milestone}</p>
        <p className="mt-2 text-sm text-muted-foreground">{achievementEncouragement(ctx)}</p>
        {historyError && !isAdminPreviewData ? (
          <div className="mt-3 flex flex-wrap items-center gap-2" role="status">
            <p className="text-xs text-muted-foreground">
              Saved award history is temporarily unavailable. Your study progress is still shown
              below.
            </p>
            <Button size="sm" variant="outline" onClick={() => setRetry((n) => n + 1)}>
              Retry award history
            </Button>
          </div>
        ) : null}
      </Panel>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {ACHIEVEMENTS.map((a) => {
          const progress = Math.min(a.goal, a.progress(ctx));
          const done = savedIds.has(a.id) || progress >= a.goal;
          return (
            <div
              key={a.id}
              className={cn(
                "panel p-4 transition-transform duration-200 hover:-translate-y-0.5",
                done && "glow",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{a.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{a.description}</p>
                </div>
                {done ? (
                  <Trophy className="h-5 w-5 text-primary" />
                ) : (
                  <Lock className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <Progress value={done ? 100 : (progress / a.goal) * 100} className="mt-4 h-1.5" />
              <p className="num mt-2 text-xs text-muted-foreground">
                {savedIds.has(a.id)
                  ? "Award earned — keep going!"
                  : `${Number(progress.toFixed(2))} / ${a.goal}`}
              </p>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
