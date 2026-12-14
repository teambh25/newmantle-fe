import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  const vv = window.visualViewport;
  if (!vv) return () => {};
  vv.addEventListener("resize", onChange);
  vv.addEventListener("scroll", onChange);
  return () => {
    vv.removeEventListener("resize", onChange);
    vv.removeEventListener("scroll", onChange);
  };
}

/**
 * 보이는 영역(visualViewport)이 페이지 화면(layout viewport) 위에서 얼마나 내려와 있는지(px).
 * 휴대폰 키보드가 열리면 보이는 영역만 줄고 그 안에서 따로 움직여서, 화면 위에 붙인(sticky) 것이 보이는 영역 위로 숨는다. 이만큼 더 내려 붙인다
 */
export function useVisualViewportTop(): number {
  return useSyncExternalStore(subscribe, getSnapshot, () => 0);
}

// 키보드만큼 보이는 영역이 줄어든 것보다 작은 차이는 키보드가 아니다 (주소창이 접히고 펴지는 정도)
const KEYBOARD_MIN_PX = 150;

// iOS 사파리는 키보드가 없을 때도 offsetTop을 0이 아닌 값으로 줄 때가 있어, 그 값을 더하면 붙은 띠가 화면 밖으로 밀려난다.
// 키보드가 열려 보이는 영역이 줄었을 때만 보정한다
function getSnapshot(): number {
  const vv = window.visualViewport;
  if (!vv || window.innerHeight - vv.height < KEYBOARD_MIN_PX) return 0;
  return Math.max(0, vv.offsetTop);
}
