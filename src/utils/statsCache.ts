// 개인 통계는 그날 게임이 끝나거나 게스트 기록이 합쳐질 때만 바뀐다.
// 그때 표시를 바꿔 두면 통계 페이지가 조회 키에 이 표시를 넣어 다음 방문에 다시 조회한다.
// 메모리 캐시라 다른 탭에서 바뀐 것도 이 표시로 알 수 있다.
const STATS_CHANGED_KEY = "newmantle_stats_changed_at";

export function markStatsChanged() {
  try {
    localStorage.setItem(STATS_CHANGED_KEY, String(Date.now()));
  } catch {
    // 저장하지 못하면 새로고침 전까지 이전 통계가 보일 뿐이다
  }
}

export function statsChangedMarker(): string {
  try {
    return localStorage.getItem(STATS_CHANGED_KEY) ?? "";
  } catch {
    return "";
  }
}
