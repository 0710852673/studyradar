import { useEffect, useState } from "react";
import { Bell, ShieldAlert, Sparkles, Trophy } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { parseNoticeHistory } from "@/lib/studyos/notification-history";
import { useStudyOS } from "@/lib/studyos/store";
import { canSyncAchievements, syncAchievementNotices } from "@/lib/studyos/achievement-sync";
import {
  getNotices,
  markAllRead,
  pushNotice,
  subscribeNotices,
  type Notice,
} from "@/lib/studyos/notifications";

function useNotices(userId: string | null, preview: boolean, sessions: unknown) {
  const [list, setList] = useState<Notice[]>([]);
  const [durable, setDurable] = useState(false);
  const [unread, setUnread] = useState(0);
  const [historyError, setHistoryError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let alive = true;
    setDurable(false);
    setHistoryError(false);
    setList(userId ? [...getNotices(userId)] : []);
    setUnread(userId ? getNotices(userId).filter((notice) => !notice.read).length : 0);
    if (!userId || preview) return;
    let loaded = false;
    let latestRequest = 0;
    const load = async () => {
      const request = ++latestRequest;
      try {
        const result = await supabase.rpc("get_my_notification_history" as never);
        if (result.error) throw result.error;
        const history = parseNoticeHistory(result.data);
        if (!alive || request !== latestRequest) return;
        loaded = true;
        setList(history.notices);
        setUnread(history.unread);
        setDurable(true);
        setHistoryError(false);
      } catch {
        if (alive && request === latestRequest) {
          setHistoryError(true);
          if (!loaded) {
            setList([...getNotices(userId)]);
            setUnread(getNotices(userId).filter((notice) => !notice.read).length);
          }
        }
      }
    };
    const cached = () => {
      if (!alive) return;
      void load();
    };
    const unsubscribe = subscribeNotices(cached);
    void load();
    window.addEventListener("focus", cached);
    return () => {
      alive = false;
      unsubscribe();
      window.removeEventListener("focus", cached);
    };
  }, [userId, preview, sessions, refresh]);
  const markRead = async () => {
    if (!userId) return;
    if (!durable && !preview) {
      setHistoryError(true);
      return;
    }
    if (!durable) {
      markAllRead(userId);
      setList([...getNotices(userId)]);
      setUnread(0);
      return;
    }
    try {
      const { error } = await supabase.rpc("mark_my_notifications_read" as never);
      if (error) {
        setHistoryError(true);
        return;
      }
      setRefresh((value) => value + 1);
    } catch {
      setHistoryError(true);
    }
  };
  return { list, unread, durable, historyError, markRead };
}

function when(ts: number) {
  const mins = Math.round((Date.now() - ts) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

/**
 * Watches for newly unlocked achievements and (for admins) fresh security
 * events, turning both into in-app notifications plus a toast.
 */
function useNotificationWatchers() {
  const { session, data, isAdmin, ready, isAdminPreviewData } = useStudyOS();
  const userId = session?.user?.id ?? null;
  const [awardSyncError, setAwardSyncError] = useState(false);

  useEffect(() => {
    if (!userId || !canSyncAchievements(ready, userId, isAdminPreviewData)) return;
    let alive = true;
    let running = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const sync = async () => {
      if (!alive || running) return;
      running = true;
      if (retry) clearTimeout(retry);
      const success = await syncAchievementNotices({
        award: () => supabase.rpc("award_my_eligible_achievements"),
        history: () =>
          supabase
            .from("achievement_awards")
            .select("id, title, description, awarded_at")
            .eq("user_id", userId)
            .order("awarded_at", { ascending: false })
            .limit(40),
        active: () => alive,
        publish: (award, celebrate) => {
          const description = `${award.description.replace(/\.$/, "")}. Your effort is adding up — keep going!`;
          const isNew = pushNotice(userId, {
            id: `award:${award.id}`,
            kind: "achievement",
            title: `Achievement unlocked — ${award.title}`,
            body: description,
            at: new Date(award.awarded_at).getTime(),
          });
          if (isNew && celebrate)
            toast.success(`Achievement unlocked: ${award.title}`, { description });
        },
      });
      running = false;
      if (alive) setAwardSyncError(!success);
      if (alive && !success) retry = setTimeout(() => void sync(), 30_000);
    };
    void sync();
    const resume = () => {
      void sync();
    };
    window.addEventListener("online", resume);
    window.addEventListener("focus", resume);
    return () => {
      alive = false;
      if (retry) clearTimeout(retry);
      window.removeEventListener("online", resume);
      window.removeEventListener("focus", resume);
    };
  }, [ready, userId, data.sessions, isAdminPreviewData]);

  useEffect(() => {
    if (!ready || !userId || !isAdmin || isAdminPreviewData) return;
    let alive = true;
    const check = async () => {
      const since = new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString();
      const { data: rows } = await supabase
        .from("security_events")
        .select("id, kind, severity, created_at")
        .neq("severity", "info")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(15);
      if (!alive) return;
      for (const r of rows ?? []) {
        const isNew = pushNotice(userId, {
          id: `sec:${r.id}`,
          kind: "security",
          title: `Security: ${r.kind}`,
          body: "Review the Security tab. Client-reported events are unverified.",
          at: new Date(r.created_at as string).getTime(),
        });
        if (isNew && r.severity === "critical") {
          toast.error(`Security alert: ${r.kind}`);
        }
      }

      const { data: awards } = await supabase
        .from("achievement_awards")
        .select("id, user_id, title, awarded_at, email_status")
        .gte("awarded_at", since)
        .order("awarded_at", { ascending: false })
        .limit(30);
      const awardUserIds: string[] = [
        ...new Set<string>((awards ?? []).map((a) => String(a.user_id))),
      ];
      const { data: studentProfiles } = awardUserIds.length
        ? await supabase.from("profiles").select("id, name").in("id", awardUserIds)
        : { data: [] as { id: string; name: string }[] };
      const studentNames = new Map<string, string>(
        (studentProfiles ?? []).map((p) => [p.id, p.name] as [string, string]),
      );
      for (const award of awards ?? []) {
        const studentName = studentNames.get(award.user_id) ?? "A student";
        const isNew = pushNotice(userId, {
          id: `admin-award:${award.id}`,
          kind: "achievement",
          title: `${studentName} unlocked an achievement`,
          body: award.title,
          at: new Date(award.awarded_at).getTime(),
        });
        if (isNew) toast.info(`${studentName} earned ${award.title}`);
      }
    };
    void check();
    const t = setInterval(() => void check(), 120_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [ready, userId, isAdmin, isAdminPreviewData]);
  return !isAdminPreviewData && awardSyncError;
}

const ICON = { achievement: Trophy, security: ShieldAlert, system: Sparkles } as const;

export function NotificationBell({ className }: { className?: string }) {
  const { session, profile, isAdminPreviewData, data } = useStudyOS();
  const userId = isAdminPreviewData ? (profile?.id ?? null) : (session?.user?.id ?? null);
  const awardSyncError = useNotificationWatchers();
  const { list, unread, durable, historyError, markRead } = useNotices(
    userId,
    isAdminPreviewData,
    data.sessions,
  );

  if (!userId) return null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-label="Notifications"
          className={cn(
            "relative flex h-9 w-9 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
            className,
          )}
        >
          <Bell className="h-4 w-4" />
          {unread > 0 ? (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-sm font-medium">Notifications</p>
          {list.length ? (
            <Button variant="ghost" size="sm" onClick={() => void markRead()}>
              Mark all read
            </Button>
          ) : null}
        </div>
        {historyError ? (
          <p
            role="status"
            className="border-b border-border px-4 py-3 text-xs text-muted-foreground"
          >
            Notification history could not sync. Existing notices are preserved. Please retry by
            reopening this page; account read state has not been changed.
          </p>
        ) : null}
        {durable ? (
          <p className="px-4 pt-3 text-xs text-muted-foreground">
            Saved account history · latest 40 notifications
          </p>
        ) : null}
        {awardSyncError ? (
          <p
            role="status"
            className="border-b border-border px-4 py-3 text-xs text-muted-foreground"
          >
            New awards could not sync yet. Saved awards remain available; we will retry
            automatically.
          </p>
        ) : null}
        <div className="max-h-80 overflow-y-auto">
          {list.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              Nothing yet. Milestones and account alerts land here.
            </p>
          ) : (
            list.map((n) => {
              const Icon = ICON[n.kind];
              return (
                <div
                  key={n.id}
                  className={cn(
                    "flex gap-3 border-b border-border/60 px-4 py-3 last:border-0",
                    !n.read && "bg-accent/40",
                  )}
                >
                  <Icon
                    className={cn(
                      "mt-0.5 h-4 w-4 shrink-0",
                      n.kind === "security" ? "text-destructive" : "text-primary",
                    )}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium leading-snug">{n.title}</p>
                    <p className="mt-0.5 break-words text-xs text-muted-foreground">{n.body}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">{when(n.at)}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
