import { vi } from "vitest";
import { MOBILE_WIDTH_QUERY } from "@/hooks/useMediaQuery";

// 주 입력이 터치인 기기(폰·태블릿). jsdom의 matchMedia는 setup.ts 기본값(모두 false)이라 PC로 보인다.
// stubGlobal로 바꾸므로 setup.ts의 unstubAllGlobals가 테스트마다 되돌린다
export function asTouchDevice() {
  const base = window.matchMedia;
  vi.stubGlobal("matchMedia", (query: string) => ({ ...base(query), matches: query === "(pointer: coarse)" }));
}

// 모바일 화면 폭(Tailwind sm 미만). 기본값(모두 false)은 PC 폭이다
export function asMobileWidth() {
  const base = window.matchMedia;
  vi.stubGlobal("matchMedia", (query: string) => ({ ...base(query), matches: query === MOBILE_WIDTH_QUERY }));
}
