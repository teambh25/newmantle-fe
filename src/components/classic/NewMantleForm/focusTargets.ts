// 입력창·기록 표 포커스. 서로 다른 컴포넌트가 상대 쪽으로 커서를 옮겨서 id로 찾는다
export const GAME_INPUT_ID = "game-input";
export const HISTORY_TABLE_ID = "history-table";

/** 입력창에 커서를 둔다. 모바일 키보드를 올리려면 누르는 동작 처리 안에서 불러야 한다 (iOS) */
export const focusGameInput = () => document.getElementById(GAME_INPUT_ID)?.focus();

/** 기록 표로 커서를 옮긴다. 기록이 없어 표가 대상이 아니면 false */
export function focusHistoryTable(): boolean {
  const table = document.getElementById(HISTORY_TABLE_ID);
  if (!table) return false;
  table.focus();
  return true;
}

/** Tab(next)·Shift+Tab(prev). Alt·Ctrl·Cmd와 같이 누른 Tab은 브라우저에 맡긴다(null) */
export function tabDirection(e: React.KeyboardEvent): "next" | "prev" | null {
  if (e.key !== "Tab" || e.altKey || e.ctrlKey || e.metaKey) return null;
  return e.shiftKey ? "prev" : "next";
}
