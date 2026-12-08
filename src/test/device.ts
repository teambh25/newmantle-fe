import { vi } from "vitest";

// 주 입력이 터치인 기기(폰·태블릿). jsdom의 matchMedia는 setup.ts 기본값(모두 false)이라 PC로 보인다.
// stubGlobal로 바꾸므로 setup.ts의 unstubAllGlobals가 테스트마다 되돌린다
export function useTouchDevice() {
  const base = window.matchMedia;
  vi.stubGlobal("matchMedia", (query: string) => ({ ...base(query), matches: query === "(pointer: coarse)" }));
}
