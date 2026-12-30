import type { Notice } from "./notifications";

export interface NoticeHistory {
  notices: Notice[];
  unread: number;
}

/** Reject malformed transport data rather than presenting a false empty history. */
export function parseNoticeHistory(value: unknown): NoticeHistory {
  if (!value || typeof value !== "object") throw new Error("Notification history unavailable");
  const payload = value as Record<string, unknown>;
  if (
    !Array.isArray(payload["items"]) ||
    !Number.isInteger(payload["unread"]) ||
    Number(payload["unread"]) < 0
  )
    throw new Error("Notification history unavailable");
  const notices = payload["items"].map((item: unknown): Notice => {
    if (!item || typeof item !== "object") throw new Error("Invalid notification");
    const row = item as Record<string, unknown>;
    const kind = row["kind"];
    if (
      typeof row["id"] !== "string" ||
      typeof row["title"] !== "string" ||
      typeof row["body"] !== "string" ||
      (kind !== "achievement" && kind !== "system" && kind !== "security") ||
      typeof row["created_at"] !== "string" ||
      !Number.isFinite(Date.parse(row["created_at"])) ||
      (row["read_at"] !== null && typeof row["read_at"] !== "string")
    )
      throw new Error("Invalid notification");
    return {
      id: row["id"],
      kind,
      title: row["title"],
      body: row["body"],
      at: Date.parse(row["created_at"]),
      read: row["read_at"] !== null,
    };
  });
  return { notices, unread: Number(payload["unread"]) };
}

/** A stale response must never replace the next account's notification list. */
export function shouldAcceptNoticeHistory(
  requestAccount: string,
  activeAccount: string | null,
  preview: boolean,
) {
  return !preview && requestAccount === activeAccount;
}
