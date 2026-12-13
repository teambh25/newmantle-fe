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
  return useSyncExternalStore(
    subscribe,
    () => Math.max(0, window.visualViewport?.offsetTop ?? 0),
    () => 0,
  );
}
