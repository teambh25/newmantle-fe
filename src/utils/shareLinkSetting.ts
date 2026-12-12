/** 공유 텍스트에 링크를 넣을지. 설정 패널에서 바꾸고, 공유할 때마다 읽어 다른 화면에서 바꾼 값도 반영한다 */
const INCLUDE_LINK_KEY = "newmantle_share_include_link";

/** "0"이면 뺌, 없거나 다른 값이면 넣음 (기본은 링크 포함) */
export function readIncludeLink(): boolean {
  try {
    return localStorage.getItem(INCLUDE_LINK_KEY) !== "0";
  } catch {
    return true;
  }
}

export function writeIncludeLink(include: boolean) {
  try {
    localStorage.setItem(INCLUDE_LINK_KEY, include ? "1" : "0");
  } catch {
    // 저장 못 하면 이번 화면에서만 바뀐 것처럼 보이고 공유는 기본값을 따른다
  }
}
