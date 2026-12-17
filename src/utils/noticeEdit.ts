import type { Notification } from "@/static/notifications";
import { getKSTDateString } from "./date";

/** id가 null이면 새 공지, 있으면 그 id의 기존 공지를 고친다 */
export type NoticeDraft = Omit<Notification, "id"> & { id: string | null };

export type NoticeChange =
  | { kind: "add"; after: Notification }
  | { kind: "update"; before: Notification; after: Notification };

export type DraftResult =
  | { ok: true; notices: Notification[]; change: NoticeChange }
  | { ok: false; reason: "empty" | "unchanged" | "unknown-id" };

export function newDraft(now: Date = new Date()): NoticeDraft {
  return { id: null, title: "", content: "", date: getKSTDateString(now), type: "update" };
}

// 새 공지 id는 최댓값 + 1. 지운 공지의 id를 다시 쓰지 않도록 개수가 아니라 최댓값을 본다
function nextId(notices: Notification[]): string {
  return String(Math.max(0, ...notices.map((n) => Number(n.id))) + 1);
}

export function applyDraft(base: Notification[], draft: NoticeDraft): DraftResult {
  if (!draft.title.trim() || !draft.content.trim() || !draft.date) return { ok: false, reason: "empty" };

  const fields = { title: draft.title, content: draft.content, date: draft.date, type: draft.type };

  if (draft.id === null) {
    const after = { id: nextId(base), ...fields };
    return { ok: true, notices: [...base, after], change: { kind: "add", after } };
  }

  const before = base.find((n) => n.id === draft.id);
  if (!before) return { ok: false, reason: "unknown-id" };

  const after = { id: before.id, ...fields };
  if (sameFields(before, after)) {
    return { ok: false, reason: "unchanged" };
  }
  return {
    ok: true,
    notices: base.map((n) => (n.id === after.id ? after : n)),
    change: { kind: "update", before, after },
  };
}

function sameFields(a: Notification, b: Notification) {
  return a.title === b.title && a.content === b.content && a.date === b.date && a.type === b.type;
}
