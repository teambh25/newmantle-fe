// 결과창에서 로그인하러 나갔다가 돌아오면 결과창을 다시 연다. 이 탭에서만 유효하다
const KEY = "newmantle_result_return";

export function markResultReturn(gameDate: string) {
  try {
    sessionStorage.setItem(KEY, gameDate);
  } catch {
    // 저장하지 못하면 다시 열지 않는다
  }
}

/** 그 날짜의 결과창에서 나갔었는지. 한 번 읽으면 지워 새로고침에는 다시 열리지 않는다 */
export function takeResultReturn(gameDate: string): boolean {
  try {
    const marked = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return marked === gameDate;
  } catch {
    return false;
  }
}
