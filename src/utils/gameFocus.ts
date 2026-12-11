// 입력창·기록 포커스. 서로 다른 컴포넌트가 상대 쪽으로 커서를 옮겨서 id로 찾는다. 두 테마가 같이 쓴다
export const GAME_INPUT_ID = "game-input";
export const HISTORY_TABLE_ID = "history-table";

/** 입력창에 커서를 둔다. 모바일 키보드를 올리려면 누르는 동작 처리 안에서 불러야 한다 (iOS) */
export const focusGameInput = () => document.getElementById(GAME_INPUT_ID)?.focus();

/** 기록으로 커서를 옮긴다. 기록이 없어 대상이 아니면 false */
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

const enabledButtons = (group: HTMLElement | null) =>
  Array.from(group?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);

/** 기록 표·입력창을 오가는 Space. Alt·Ctrl·Cmd·Shift와 같이 누른 것과 한글 조합 중인 것(입력으로 온다, takeTypedSpace)은 제외 */
const isPlainSpace = (e: React.KeyboardEvent) =>
  e.key === " " && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.nativeEvent.isComposing;

/**
 * 입력창 키: Tab은 켜진 버튼 첫째(힌트)로, Shift+Tab은 마지막(포기)으로. 켜진 버튼이 없으면 브라우저에 맡긴다.
 * Space는 기록으로. 친 글자는 입력창에 남는다
 */
export function onGameInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>, buttons: HTMLElement | null) {
  if (isPlainSpace(e)) {
    // 게임 단어에 띄어쓰기가 없어 기록이 없을 때도 공백은 넣지 않는다
    e.preventDefault();
    focusHistoryTable();
    return;
  }
  const dir = tabDirection(e);
  if (!dir) return;
  const list = enabledButtons(buttons);
  const to = dir === "next" ? list[0] : list[list.length - 1];
  if (to) {
    e.preventDefault();
    to.focus();
  }
}

/**
 * 한글 조합 중 Space는 키로 가로챌 수 없어 입력기가 글자를 완성하며 공백을 넣는다. 그 공백을 지우고 true(기록으로 옮길 신호).
 * 붙여넣은 글의 공백은 이동 신호가 아니라 그대로 둔다
 */
export function takeTypedSpace(e: React.ChangeEvent<HTMLInputElement>): boolean {
  const inputType = (e.nativeEvent as InputEvent).inputType;
  if (inputType === "insertFromPaste" || !e.target.value.includes(" ")) return false;
  e.target.value = e.target.value.replace(/ /g, "");
  return true;
}

/** 버튼 묶음 키: Tab은 힌트 → 포기 → 입력창, Shift+Tab은 그 반대 */
export function onGameButtonsTab(e: React.KeyboardEvent<HTMLElement>) {
  const dir = tabDirection(e);
  if (!dir) return;
  const buttons = enabledButtons(e.currentTarget);
  // 포기 확인 창(포털)의 키도 React에선 여기로 올라온다: 버튼 자신에서 누른 것만
  const at = buttons.indexOf(e.target as HTMLButtonElement);
  if (at === -1) return;
  e.preventDefault();
  const next = buttons[dir === "next" ? at + 1 : at - 1];
  if (next) next.focus();
  else focusGameInput();
}

/** 기록 키: Tab·Shift+Tab·Space 모두 입력창으로 */
export function onHistoryKeyDown(e: React.KeyboardEvent) {
  if (!tabDirection(e) && !isPlainSpace(e)) return;
  e.preventDefault();
  focusGameInput();
}
