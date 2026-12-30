import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { toast } from "sonner";
import {
  validateMarkEntry,
  validateStudyEntry,
  validateWasteEntry,
} from "@/lib/studyos/validation";
import { supabase } from "@/integrations/supabase/client";
import { logSecurityIpEvent, syncConsent } from "./security";
import { recordActivity } from "./telemetry";
import { allowWrite, retryInSeconds, setWriteLimit } from "./ratelimit";
import { defaultExamDate } from "./subjects";
import { loadAdminPersonalPreview, saveAdminPersonalPreview } from "./admin-personal-preview";
import { fetchAllPages } from "./pagination";
import {
  DEFAULT_SETTINGS,
  EMPTY_DATA,
  type ChapterStatus,
  type MarkEntry,
  type Profile,
  type SiteSettings,
  type StudyOSData,
  type StudySession,
  type WasteEntry,
} from "./types";

/**
 * Cloud-backed data layer. Every read/write for the signed-in student funnels
 * through here, so pages never touch the backend directly.
 */

type ProfileRow = {
  id: string;
  name: string;
  track: string;
  exam_year: number;
  exam_date: string | null;
  stream: string | null;
  subjects: string[] | null;
  daily_target_hours: number;
  onboarded: boolean;
  avatar_url?: string | null;
  email?: string | null;
  city?: string | null;
  district?: string | null;
  mobile?: string | null;
  school?: string | null;
  grade?: string | null;
  guardian_name?: string | null;
  guardian_phone?: string | null;
  bio?: string | null;
  suspended?: boolean | null;
  suspended_reason?: string | null;
};

const opt = (v: string | null | undefined) => (v == null || v === "" ? undefined : v);

export function rowToProfile(r: ProfileRow): Profile {
  const track = (r.track === "OL" ? "OL" : "AL") as Profile["track"];
  return {
    id: r.id,
    name: r.name,
    track,
    examYear: r.exam_year,
    // Keep the published exam schedule authoritative for these cohorts.
    // Older profile rows may still contain stale dates from before the schedule update.
    examDate:
      track === "OL" && r.exam_year === 2026
        ? "2026-12-08"
        : track === "AL" && r.exam_year === 2027
          ? "2027-08-03"
          : track === "OL" && r.exam_year === 2028
            ? "2028-12-01"
            : track === "AL" && r.exam_year === 2028
              ? "2028-08-01"
              : (r.exam_date ?? defaultExamDate(track, r.exam_year)),
    stream: r.stream ?? undefined,
    subjects: r.subjects ?? [],
    dailyGoalHours: Number(r.daily_target_hours),
    weeklyGoalHours: Math.round(Number(r.daily_target_hours) * 7),
    onboarded: r.onboarded,
    avatarUrl: r.avatar_url ?? undefined,
    email: r.email ?? undefined,
    city: opt(r.city),
    district: opt(r.district),
    mobile: opt(r.mobile),
    school: opt(r.school),
    grade: opt(r.grade),
    guardianName: opt(r.guardian_name),
    guardianPhone: opt(r.guardian_phone),
    bio: opt(r.bio),
    suspended: Boolean(r.suspended),
    suspendedReason: opt(r.suspended_reason),
  };
}

/** Surface backend failures instead of silently swallowing them. */
function check(error: { message: string } | null, what: string) {
  if (error) {
    console.error(`[StudyRadar] ${what} failed:`, error.message);
    toast.error(`Could not ${what}`, { description: error.message });
    return false;
  }
  return true;
}

/** Applies the admin write-rate limit to student data writes. */
function throttled(): boolean {
  if (allowWrite()) return false;
  toast.error("Slow down a moment", {
    description: `Too many changes at once. Try again in about ${retryInSeconds()}s.`,
  });
  return true;
}

interface Store {
  ready: boolean;
  loadError: string | null;
  user: User | null;
  session: Session | null;
  isAdmin: boolean;
  isAdminPreviewData: boolean;
  adminPreviewTrack: "OL" | "AL" | null;
  setAdminPreviewTrack: (track: "OL" | "AL" | null) => Promise<void>;
  profile: Profile | null;
  avatarSrc: string | null;
  data: StudyOSData;
  settings: SiteSettings;
  refresh: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  updateProfile: (p: Partial<Profile>) => Promise<void>;
  uploadAvatar: (file: File) => Promise<void>;
  addSession: (s: Omit<StudySession, "id" | "createdAt">) => Promise<boolean>;
  updateSession: (id: string, s: Omit<StudySession, "id" | "createdAt">) => Promise<boolean>;
  removeSession: (id: string) => Promise<void>;
  addWaste: (w: Omit<WasteEntry, "id">) => Promise<boolean>;
  updateWaste: (id: string, w: Omit<WasteEntry, "id">) => Promise<boolean>;
  removeWaste: (id: string) => Promise<void>;
  addMark: (m: Omit<MarkEntry, "id">) => Promise<boolean>;
  updateMark: (id: string, m: Omit<MarkEntry, "id">) => Promise<boolean>;
  removeMark: (id: string) => Promise<void>;
  addChapter: (subject: string, title: string) => Promise<void>;
  setChapterStatus: (id: string, status: ChapterStatus) => Promise<void>;
  removeChapter: (id: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function StudyOSProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [avatarSrc, setAvatarSrc] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isAdminPreviewData, setIsAdminPreviewData] = useState(false);
  const [adminPreviewTrack, setAdminPreviewTrackState] = useState<"OL" | "AL" | null>(null);
  const [data, setData] = useState<StudyOSData>(EMPTY_DATA);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);

  const userId = session?.user?.id ?? null;

  const refreshSettings = useCallback(async () => {
    const { data, error } = await supabase.rpc("get_public_site_settings");
    if (error || !data?.length) return;
    const r = data[0] as Record<string, unknown>;
    setSettings({
      maintenanceMode: Boolean(r["maintenance_mode"]),
      maintenanceMessage: String(r["maintenance_message"] ?? DEFAULT_SETTINGS.maintenanceMessage),
      signupsEnabled: Boolean(r["signups_enabled"]),
      googleLoginEnabled: Boolean(r["google_login_enabled"]),
      announcement: (r["announcement"] as string | null) ?? null,
      announcementActive: Boolean(r["announcement_active"]),
      maxWritesPerMinute: Number(r["max_writes_per_minute"] ?? 60),
    });
    setWriteLimit(Number(r["max_writes_per_minute"] ?? 60));
  }, []);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  const load = useCallback(async (uid: string) => {
    setLoadError(null);
    const [p, roles, sessions, marks, chapters, wasted] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", uid),
      fetchAllPages((from, to) =>
        supabase
          .from("study_sessions")
          .select("*")
          .eq("user_id", uid)
          .order("date", { ascending: false })
          .order("id", { ascending: true })
          .range(from, to),
      ),
      fetchAllPages((from, to) =>
        supabase
          .from("marks")
          .select("*")
          .eq("user_id", uid)
          .order("date", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      ),
      fetchAllPages((from, to) =>
        supabase
          .from("chapters")
          .select("*")
          .eq("user_id", uid)
          .order("position", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      ),
      fetchAllPages((from, to) =>
        (supabase as any)
          .from("wasted_time")
          .select("*")
          .eq("user_id", uid)
          .order("date", { ascending: false })
          .order("id", { ascending: true })
          .range(from, to),
      ),
    ]);

    const failures = [
      p.error && `profile: ${p.error.message}`,
      roles.error && `roles: ${roles.error.message}`,
      sessions.error && `study sessions: ${sessions.error.message}`,
      marks.error && `marks: ${marks.error.message}`,
      chapters.error && `syllabus: ${chapters.error.message}`,
      wasted.error && `wasted time: ${wasted.error.message}`,
    ].filter((message): message is string => Boolean(message));
    if (failures.length) {
      const message = failures.join(" · ");
      console.error("[StudyRadar] Account data load failed:", message);
      setLoadError(message);
      toast.error("Your saved data could not be loaded", {
        description: "Your records have not been changed. Retry in a moment.",
      });
      return;
    }

    const prof = p.data ? rowToProfile(p.data as ProfileRow) : null;

    // OAuth redirects return to the app root, so finish referral attribution
    // from the short-lived tab value after the new session is available.
    try {
      const pendingReferral =
        typeof sessionStorage === "undefined"
          ? null
          : sessionStorage.getItem("sr_pending_referral");
      if (pendingReferral) {
        const { error: referralError } = await (supabase as any).rpc("record_my_referral", {
          p_code: pendingReferral,
        });
        if (!referralError) sessionStorage.removeItem("sr_pending_referral");
      }
    } catch {
      /* Referral attribution is optional and must never block profile loading. */
    }

    // Consent captured before an OAuth redirect lands on the profile row here.
    void syncConsent(
      uid,
      Boolean((p.data as { terms_accepted_at?: string } | null)?.terms_accepted_at),
    );

    // Avatars live in a private bucket, so stored paths need a signed URL.
    const raw = prof?.avatarUrl;
    if (!raw) {
      setAvatarSrc(null);
    } else if (raw.startsWith("http")) {
      setAvatarSrc(raw);
    } else {
      const { data: signed } = await supabase.storage
        .from("avatars")
        .createSignedUrl(raw, 60 * 60 * 24 * 7);
      setAvatarSrc(signed?.signedUrl ?? null);
    }

    const admin = (roles.data ?? []).some((r: { role: string }) => r.role === "admin");
    setIsAdmin(admin);
    const accountData: StudyOSData = {
      wasted: ((wasted as any).data ?? []).map((w: any) => ({
        id: w.id,
        date: w.date,
        minutes: w.minutes,
        reason: w.reason ?? undefined,
      })),
      sessions: (sessions.data ?? []).map((s: any) => ({
        id: s.id,
        date: s.date,
        subject: s.subject,
        minutes: s.minutes,
        note: s.note ?? undefined,
        createdAt: new Date(s.created_at).getTime(),
      })),
      marks: (marks.data ?? []).map((m: any) => ({
        id: m.id,
        subject: m.subject,
        examName: m.exam_name,
        date: m.date,
        marks: Number(m.marks),
        total: Number(m.total),
      })),
      chapters: (chapters.data ?? []).map((c: any) => ({
        id: c.id,
        subject: c.subject,
        title: c.title,
        status: c.status as ChapterStatus,
      })),
    };
    const requestedPreview =
      admin && typeof sessionStorage !== "undefined"
        ? sessionStorage.getItem("sr_admin_preview_track")
        : null;
    const previewTrack =
      requestedPreview === "OL" || requestedPreview === "AL" ? requestedPreview : null;
    setAdminPreviewTrackState(previewTrack);
    if (admin && prof && previewTrack) {
      const previewProfile: Profile = {
        ...prof,
        id: `admin-preview:${uid}:${previewTrack}`,
        name: previewTrack === "OL" ? "Sample O/L Student" : "Sample A/L Student",
        email: undefined,
        avatarUrl: undefined,
        city: undefined,
        district: undefined,
        mobile: undefined,
        school: "Sample College",
        grade: previewTrack === "OL" ? "11" : "13",
        guardianName: undefined,
        guardianPhone: undefined,
        bio: "Illustrative browser-only preview profile.",
        track: previewTrack,
        stream: previewTrack === "AL" ? "Physical Science" : undefined,
        subjects:
          previewTrack === "OL"
            ? [
                "Mathematics",
                "Science",
                "English",
                "Sinhala",
                "History",
                "Buddhism",
                "ICT",
                "Commerce",
              ]
            : ["Combined Mathematics", "Physics", "Chemistry"],
        dailyGoalHours: 6,
        weeklyGoalHours: 42,
        examYear: previewTrack === "OL" ? 2027 : 2027,
        examDate: defaultExamDate(previewTrack, 2027),
      };
      setProfile(previewProfile);
      setIsAdminPreviewData(true);
      setData(loadAdminPersonalPreview(uid, previewProfile));
    } else {
      setProfile(prof);
      setIsAdminPreviewData(false);
      setData(accountData);
    }
  }, []);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      setSession(s);
      if (e === "SIGNED_IN" && s?.user) {
        void logSecurityIpEvent("sign_in_success");
        void recordActivity("login", { userId: s.user.id, email: s.user.email ?? null });
        void supabase
          .from("profiles")
          .update({ last_seen_at: new Date().toISOString() } as never)
          .eq("id", s.user.id);
      }
      if (!s) {
        setProfile(null);
        setAvatarSrc(null);
        setIsAdmin(false);
        setIsAdminPreviewData(false);
        setLoadError(null);
        setData(EMPTY_DATA);
        setReady(true);
      }
    });
    supabase.auth.getSession().then(({ data: d }) => {
      setSession(d.session);
      if (!d.session) setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    void load(userId).finally(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [userId, load]);

  const refresh = useCallback(async () => {
    if (userId) await load(userId);
  }, [userId, load]);

  const value = useMemo<Store>(
    () => ({
      ready,
      loadError,
      session,
      user: session?.user ?? null,
      isAdmin,
      isAdminPreviewData,
      adminPreviewTrack,
      setAdminPreviewTrack: async (track) => {
        if (!userId || !isAdmin) return;
        try {
          if (typeof sessionStorage !== "undefined") {
            if (track) sessionStorage.setItem("sr_admin_preview_track", track);
            else sessionStorage.removeItem("sr_admin_preview_track");
          }
        } catch {
          toast.error("Preview mode could not be saved in this browser.");
          return;
        }
        setAdminPreviewTrackState(track);
        await load(userId);
      },
      profile,
      avatarSrc,
      data,
      settings,
      refresh,
      refreshSettings,
      updateProfile: async (p) => {
        if (isAdminPreviewData) {
          setProfile((current) => (current ? { ...current, ...p } : current));
          return;
        }
        if (throttled()) return;
        if (!userId) return;
        const patch: Record<string, unknown> = {};
        if (p.name !== undefined) patch["name"] = p.name;
        if (p.track !== undefined) patch["track"] = p.track;
        if (p.examYear !== undefined) patch["exam_year"] = p.examYear;
        if (p.examDate !== undefined) patch["exam_date"] = p.examDate;
        if (p.stream !== undefined) patch["stream"] = p.stream ?? null;
        if (p.subjects !== undefined) patch["subjects"] = p.subjects;
        if (p.dailyGoalHours !== undefined) patch["daily_target_hours"] = p.dailyGoalHours;
        if (p.onboarded !== undefined) patch["onboarded"] = p.onboarded;
        if (p.avatarUrl !== undefined) patch["avatar_url"] = p.avatarUrl ?? null;
        if (p.city !== undefined) patch["city"] = p.city ?? null;
        if (p.district !== undefined) patch["district"] = p.district ?? null;
        if (p.mobile !== undefined) patch["mobile"] = p.mobile ?? null;
        if (p.school !== undefined) patch["school"] = p.school ?? null;
        if (p.grade !== undefined) patch["grade"] = p.grade ?? null;
        if (p.guardianName !== undefined) patch["guardian_name"] = p.guardianName ?? null;
        if (p.guardianPhone !== undefined) patch["guardian_phone"] = p.guardianPhone ?? null;
        if (p.bio !== undefined) patch["bio"] = p.bio ?? null;

        // The signup trigger creates the row, but upsert keeps older accounts
        // and edge cases (missing row) working instead of silently no-op-ing.
        const { error } = await supabase
          .from("profiles")
          .upsert({ id: userId, ...patch } as never, { onConflict: "id" });
        if (!check(error, "save your profile")) return;
        await load(userId);
      },
      uploadAvatar: async (file) => {
        if (isAdminPreviewData) {
          toast.info("Profile image uploads are disabled in sample preview mode.");
          return;
        }
        if (throttled()) return;
        if (!userId) return;
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${userId}/avatar-${Date.now()}.${ext}`;
        const { error } = await supabase.storage
          .from("avatars")
          .upload(path, file, { upsert: true, contentType: file.type });
        if (!check(error, "upload your picture")) return;
        const { error: pErr } = await supabase
          .from("profiles")
          .update({ avatar_url: path })
          .eq("id", userId);
        if (!check(pErr, "save your picture")) return;
        await load(userId);
        toast.success("Profile picture updated");
      },
      addSession: async (s) => {
        if (throttled() || !userId) return false;
        const validationError = validateStudyEntry(s);
        if (validationError) {
          toast.error(validationError);
          return false;
        }
        if (isAdminPreviewData && adminPreviewTrack) {
          const next = {
            ...data,
            sessions: [
              ...data.sessions,
              { ...s, id: `admin-preview:session:${Date.now()}`, createdAt: Date.now() },
            ],
          };
          setData(next);
          saveAdminPersonalPreview(userId, adminPreviewTrack, next);
          return true;
        }
        const { error } = await supabase.from("study_sessions").insert({
          user_id: userId,
          date: s.date,
          subject: s.subject.trim(),
          minutes: s.minutes,
          note: s.note?.trim() || null,
        });
        if (!check(error, "save that study session")) return false;
        await load(userId);
        return true;
      },
      updateSession: async (id, s) => {
        if (throttled() || !userId) return false;
        const validationError = validateStudyEntry(s);
        if (validationError) {
          toast.error(validationError);
          return false;
        }
        if (isAdminPreviewData && adminPreviewTrack) {
          let found = false;
          const next = {
            ...data,
            sessions: data.sessions.map((row) => {
              if (row.id !== id) return row;
              found = true;
              return { ...row, ...s, subject: s.subject.trim(), note: s.note?.trim() || undefined };
            }),
          };
          if (!found) {
            toast.error("That study entry could not be found in this preview.");
            return false;
          }
          setData(next);
          saveAdminPersonalPreview(userId, adminPreviewTrack, next);
          return true;
        }
        const { data: updated, error } = await supabase
          .from("study_sessions")
          .update({
            date: s.date,
            subject: s.subject.trim(),
            minutes: s.minutes,
            note: s.note?.trim() || null,
          })
          .eq("id", id)
          .eq("user_id", userId)
          .select("id")
          .maybeSingle();
        if (!check(error, "update that study session")) return false;
        if (!updated) {
          toast.error("That study entry was not found for your account.");
          return false;
        }
        await load(userId);
        return true;
      },
      removeSession: async (id) => {
        if (throttled()) return;
        if (!userId) return;
        if (isAdminPreviewData && adminPreviewTrack) {
          const next = { ...data, sessions: data.sessions.filter((row) => row.id !== id) };
          setData(next);
          saveAdminPersonalPreview(userId, adminPreviewTrack, next);
          return;
        }
        const { data: deleted, error } = await supabase
          .from("study_sessions")
          .delete()
          .eq("id", id)
          .eq("user_id", userId)
          .select("id")
          .maybeSingle();
        if (!check(error, "delete that session")) return;
        if (!deleted) {
          toast.error("That study entry was not found for your account.");
          return;
        }
        await load(userId);
      },
      addWaste: async (w) => {
        if (throttled() || !userId) return false;
        const validationError = validateWasteEntry(w);
        if (validationError) {
          toast.error(validationError);
          return false;
        }
        if (isAdminPreviewData && adminPreviewTrack) {
          const next = {
            ...data,
            wasted: [...data.wasted, { ...w, id: `admin-preview:waste:${Date.now()}` }],
          };
          setData(next);
          saveAdminPersonalPreview(userId, adminPreviewTrack, next);
          return true;
        }
        const { error } = await (supabase as any).from("wasted_time").insert({
          user_id: userId,
          date: w.date,
          minutes: w.minutes,
          reason: w.reason?.trim() || null,
        });
        if (!check(error, "save that wasted time")) return false;
        await load(userId);
        return true;
      },
      updateWaste: async (id, w) => {
        if (throttled() || !userId) return false;
        const validationError = validateWasteEntry(w);
        if (validationError) {
          toast.error(validationError);
          return false;
        }
        if (isAdminPreviewData && adminPreviewTrack) {
          let found = false;
          const next = {
            ...data,
            wasted: data.wasted.map((row) => {
              if (row.id !== id) return row;
              found = true;
              return { ...row, ...w, reason: w.reason?.trim() || undefined };
            }),
          };
          if (!found) {
            toast.error("That wasted-time entry could not be found in this preview.");
            return false;
          }
          setData(next);
          saveAdminPersonalPreview(userId, adminPreviewTrack, next);
          return true;
        }
        const { data: updated, error } = await (supabase as any)
          .from("wasted_time")
          .update({ date: w.date, minutes: w.minutes, reason: w.reason?.trim() || null })
          .eq("id", id)
          .eq("user_id", userId)
          .select("id")
          .maybeSingle();
        if (!check(error, "update that wasted-time entry")) return false;
        if (!updated) {
          toast.error("That wasted-time entry was not found for your account.");
          return false;
        }
        await load(userId);
        return true;
      },
      removeWaste: async (id) => {
        if (throttled()) return;
        if (!userId) return;
        if (isAdminPreviewData && adminPreviewTrack) {
          const next = { ...data, wasted: data.wasted.filter((row) => row.id !== id) };
          setData(next);
          saveAdminPersonalPreview(userId, adminPreviewTrack, next);
          return;
        }
        const { data: deleted, error } = await (supabase as any)
          .from("wasted_time")
          .delete()
          .eq("id", id)
          .eq("user_id", userId)
          .select("id")
          .maybeSingle();
        if (!check(error, "delete that entry")) return;
        if (!deleted) {
          toast.error("That wasted-time entry was not found for your account.");
          return;
        }
        await load(userId);
      },
      addMark: async (m) => {
        if (throttled() || !userId) return false;
        const validationError = validateMarkEntry(m);
        if (validationError) {
          toast.error(validationError);
          return false;
        }
        if (isAdminPreviewData && adminPreviewTrack) {
          const next = {
            ...data,
            marks: [...data.marks, { ...m, id: `admin-preview:mark:${Date.now()}` }],
          };
          setData(next);
          saveAdminPersonalPreview(userId, adminPreviewTrack, next);
          return true;
        }
        const { error } = await supabase.from("marks").insert({
          user_id: userId,
          subject: m.subject.trim(),
          exam_name: m.examName.trim(),
          marks: m.marks,
          total: m.total,
          date: m.date,
        });
        if (!check(error, "save that result")) return false;
        await load(userId);
        return true;
      },
      updateMark: async (id, m) => {
        if (throttled() || !userId) return false;
        const validationError = validateMarkEntry(m);
        if (validationError) {
          toast.error(validationError);
          return false;
        }
        if (isAdminPreviewData && adminPreviewTrack) {
          let found = false;
          const next = {
            ...data,
            marks: data.marks.map((row) => {
              if (row.id !== id) return row;
              found = true;
              return { ...row, ...m, examName: m.examName.trim(), subject: m.subject.trim() };
            }),
          };
          if (!found) {
            toast.error("That result could not be found in this preview.");
            return false;
          }
          setData(next);
          saveAdminPersonalPreview(userId, adminPreviewTrack, next);
          return true;
        }
        const { data: updated, error } = await supabase
          .from("marks")
          .update({
            subject: m.subject.trim(),
            exam_name: m.examName.trim(),
            marks: m.marks,
            total: m.total,
            date: m.date,
          })
          .eq("id", id)
          .eq("user_id", userId)
          .select("id")
          .maybeSingle();
        if (!check(error, "update that result")) return false;
        if (!updated) {
          toast.error("That result was not found for your account.");
          return false;
        }
        await load(userId);
        return true;
      },
      removeMark: async (id) => {
        if (throttled()) return;
        if (!userId) return;
        if (isAdminPreviewData && adminPreviewTrack) {
          const next = { ...data, marks: data.marks.filter((row) => row.id !== id) };
          setData(next);
          saveAdminPersonalPreview(userId, adminPreviewTrack, next);
          return;
        }
        const { data: deleted, error } = await supabase
          .from("marks")
          .delete()
          .eq("id", id)
          .eq("user_id", userId)
          .select("id")
          .maybeSingle();
        if (!check(error, "delete that result")) return;
        if (!deleted) {
          toast.error("That result was not found for your account.");
          return;
        }
        await load(userId);
      },
      addChapter: async (subject, title) => {
        if (throttled()) return;
        if (!userId) return;
        if (isAdminPreviewData && adminPreviewTrack) {
          const next = {
            ...data,
            chapters: [
              ...data.chapters,
              {
                id: `admin-preview:chapter:${Date.now()}`,
                subject,
                title,
                status: "todo" as ChapterStatus,
              },
            ],
          };
          setData(next);
          saveAdminPersonalPreview(userId, adminPreviewTrack, next);
          return;
        }
        const { error } = await supabase
          .from("chapters")
          .insert({ user_id: userId, subject, title });
        if (!check(error, "add that chapter")) return;
        await load(userId);
      },
      setChapterStatus: async (id, status) => {
        if (throttled()) return;
        if (!userId) return;
        if (isAdminPreviewData && adminPreviewTrack) {
          const next = {
            ...data,
            chapters: data.chapters.map((row) => (row.id === id ? { ...row, status } : row)),
          };
          setData(next);
          saveAdminPersonalPreview(userId, adminPreviewTrack, next);
          return;
        }
        const { error } = await supabase
          .from("chapters")
          .update({ status })
          .eq("id", id)
          .eq("user_id", userId);
        if (!check(error, "update that chapter")) return;
        await load(userId);
      },
      removeChapter: async (id) => {
        if (throttled()) return;
        if (!userId) return;
        if (isAdminPreviewData && adminPreviewTrack) {
          const next = { ...data, chapters: data.chapters.filter((row) => row.id !== id) };
          setData(next);
          saveAdminPersonalPreview(userId, adminPreviewTrack, next);
          return;
        }
        const { error } = await supabase
          .from("chapters")
          .delete()
          .eq("id", id)
          .eq("user_id", userId);
        if (!check(error, "delete that chapter")) return;
        await load(userId);
      },
      signOut: async () => {
        await supabase.auth.signOut();
      },
    }),
    [
      ready,
      loadError,
      session,
      isAdmin,
      isAdminPreviewData,
      adminPreviewTrack,
      profile,
      avatarSrc,
      data,
      settings,
      refresh,
      refreshSettings,
      userId,
      load,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStudyOS(): Store {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStudyOS must be used inside StudyOSProvider");
  return ctx;
}
