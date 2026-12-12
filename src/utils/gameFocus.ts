import { useEffect } from "react";

// 입력창·기록 포커스. 서로 다른 컴포넌트가 상대 쪽으로 커서를 옮겨서 id로 찾는다. 두 테마가 같이 쓴다
export const GAME_INPUT_ID = "game-input";
export const HISTORY_TABLE_ID = "history-table";

/** 입력창에 커서를 둔다. 모바일 키보드를 올리려면 누르는 동작 처리 안에서 불러야 한다 (iOS) */
export const focusGameInput = () => document.getElementById(GAME_INPUT_ID)?.focus();

/** 입력창 밖에서 누른 글자 키인가. 윈도우·맥 입력기는 한글 키 이름을 Process로 넘겨서 눌린 키 자리(code)를 본다 */
const isTypingKey = (e: KeyboardEvent) =>
  !e.ctrlKey && !e.metaKey && !e.altKey &&
  ((e.key.length === 1 && e.key !== " ") || (e.key === "Process" && /^(Key[A-Z]|Digit\d)$/.test(e.code)));

/**
 * 게임 화면 어디서든 Esc → 입력창. 커서가 입력창·기록 밖으로 빠졌을 때 키보드로 돌아오는 길.
 * 입력창 밖에서 친 글자 키도 입력창으로 커서를 옮겨, 그 글자가 입력창에 들어가게 한다 (PC 시험).
 * 열린 창 안(창 닫기), 다른 입력칸, 한글 조합 중(조합 취소)의 키는 원래 동작에 맡긴다
 */
export function useEscapeToGameInput() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.defaultPrevented || (e.key !== "Escape" && !isTypingKey(e))) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.closest('[role="dialog"], [role="alertdialog"]')) return;
      if (target?.id !== GAME_INPUT_ID && target?.matches('input, textarea, select, [contenteditable="true"]')) return;
      // 막지 않는다: 키의 기본 동작(글자 넣기)이 옮겨 간 입력창에서 일어난다
      focusGameInput();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
}

/** 기록으로 커서를 옮긴다. 기록이 없어 대상이 아니면 false */
export function focusHistoryTable(): boolean {
  const table = document.getElementById(HISTORY_TABLE_ID);
  if (!table) return false;
  table.focus();
  return true;
}

/**
 * Tab(next)·Shift+Tab(prev). Alt·Ctrl·Cmd와 같이 누른 Tab은 브라우저에 맡긴다(null).
 * 윈도우·맥 입력기는 한글 조합 중 키 이름을 Process로 넘겨서 눌린 키 자리(code)도 본다
 */
export function tabDirection(e: React.KeyboardEvent): "next" | "prev" | null {
  if ((e.key !== "Tab" && e.code !== "Tab") || e.altKey || e.ctrlKey || e.metaKey) return null;
  return e.shiftKey ? "prev" : "next";
}

const enabledButtons = (group: HTMLElement | null) =>
  Array.from(group?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);

/** 입력창 키: Tab은 기록으로(친 글자는 남는다, 기록이 없으면 원래대로), Shift+Tab은 켜진 버튼 중 첫째(힌트)로 */
export function onGameInputKeyDown(e: React.KeyboardEvent, buttons: HTMLElement | null) {
  const dir = tabDirection(e);
  if (dir === "next" && focusHistoryTable()) e.preventDefault();
  if (dir === "prev") {
    const first = enabledButtons(buttons)[0];
    if (first) {
      e.preventDefault();
      first.focus();
    }
  }
}

/** 버튼 묶음 키: Shift+Tab은 힌트 → 포기 → 입력창 (자주 쓰는 힌트를 먼저, 포기는 한 번 더 눌러야) */
export function onGameButtonsTab(e: React.KeyboardEvent<HTMLElement>) {
  if (tabDirection(e) !== "prev") return;
  const buttons = enabledButtons(e.currentTarget);
  // 포기 확인 창(포털)의 키도 React에선 여기로 올라온다: 버튼 자신에서 누른 것만
  const at = buttons.indexOf(e.target as HTMLButtonElement);
  if (at === -1) return;
  e.preventDefault();
  const next = buttons[at + 1];
  if (next) next.focus();
  else focusGameInput();
}

/** 기록 키: Tab·Shift+Tab 모두 입력창으로 */
export function onHistoryKeyDown(e: React.KeyboardEvent) {
  if (!tabDirection(e)) return;
  e.preventDefault();
  focusGameInput();
}
