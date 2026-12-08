import { vi, type MockInstance } from "vitest";

// 브라우저 온라인 상태(navigator.onLine). jsdom은 항상 온라인이라 getter를 spy한다.
// setup.ts가 테스트마다 되돌린다 (restoreMocks: false라 spy가 다음 테스트로 새지 않게)

let onLineSpy: MockInstance | null = null;

export function goOffline() {
  onLineSpy = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
}

export function resetNetwork() {
  onLineSpy?.mockRestore();
  onLineSpy = null;
}
