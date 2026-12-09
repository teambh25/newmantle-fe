// 키를 문자열로 적는다. 앱 쪽 키 이름이 바뀌면 배포 전 기기에 남은 값을 못 읽게 되므로 테스트가 실패해야 한다

/** 게스트로 플레이하고 로그인 페이지를 거쳐 돌아온 직후: 합칠 게스트 기록이 있다는 표시와 게스트 id가 남아 있다 */
export function loggedInAfterGuest() {
  localStorage.setItem("newmantle_pending_link", "1");
  localStorage.setItem("newmantle_guest_id", "00000000-0000-4000-8000-000000000001");
}
