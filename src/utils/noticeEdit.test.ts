// 로직 레벨: 편집 페이지에서 쓴 공지를 공지 목록에 반영 (docs/specs/notice-editor)
import { describe, expect, it } from "vitest";
import type { Notification } from "@/static/notifications";
import { applyDraft, newDraft } from "./noticeEdit";

const notice = (id: string): Notification => ({
  id,
  title: `공지 ${id}`,
  content: `본문 ${id}`,
  date: "2026-11-01",
  type: "update",
});

const BASE = Array.from({ length: 13 }, (_, i) => notice(String(i + 1)));

describe("공지 편집 반영", () => {
  it("기존 공지 id가 1~13 → 새 공지 하나 추가 → 새 공지 id는 14이고 기존 공지는 그대로다", () => {
    const draft = { ...newDraft(new Date("2026-12-17T03:00:00Z")), title: "새 공지", content: "내용" };
    const result = applyDraft(BASE, draft);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.change.kind).toBe("add");
    expect(result.change.after.id).toBe("14");
    expect(result.notices.filter((n) => n.id !== "14")).toEqual(BASE);
  });

  it("날짜를 정하지 않은 새 공지, KST 2026-12-18 00:30 → 날짜는 2026-12-18", () => {
    expect(newDraft(new Date("2026-12-17T15:30:00Z")).date).toBe("2026-12-18");
  });

  it("기존 공지의 제목·본문 수정 → id와 나머지 공지는 그대로고 수정으로 잡힌다", () => {
    const result = applyDraft(BASE, { ...notice("5"), title: "바뀐 제목", content: "바뀐 본문" });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.change).toEqual({
      kind: "update",
      before: notice("5"),
      after: { ...notice("5"), title: "바뀐 제목", content: "바뀐 본문" },
    });
    expect(result.notices.filter((n) => n.id !== "5")).toEqual(BASE.filter((n) => n.id !== "5"));
    expect(result.notices.map((n) => n.id)).toEqual(BASE.map((n) => n.id));
  });

  it("아무것도 바꾸지 않음 → 바뀐 공지가 없다", () => {
    expect(applyDraft(BASE, notice("5"))).toEqual({ ok: false, reason: "unchanged" });
  });

  it("제목이나 본문이 비어 있음 → 막힌다", () => {
    const draft = newDraft(new Date("2026-12-17T03:00:00Z"));
    expect(applyDraft(BASE, { ...draft, title: "제목", content: " \n" })).toEqual({ ok: false, reason: "empty" });
    expect(applyDraft(BASE, { ...notice("5"), title: "" })).toEqual({ ok: false, reason: "empty" });
  });
});
