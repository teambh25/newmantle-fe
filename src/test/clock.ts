// 기기 타임존과 현재 시각을 고정하는 테스트 도구.
import { afterEach, vi } from "vitest";

export const KST_AFTERNOON = "2026-11-10T05:00:00Z"; // KST 11/10 14:00, LA 11/9 21:00
export const SAME_DAY = "2026-11-10T10:00:00Z"; // KST 11/10 19:00, LA 11/10 02:00
export const KST_BEFORE_MIDNIGHT = "2026-11-10T14:59:59Z"; // KST 11/10 23:59:59, LA 11/10 06:59:59
export const KST_MIDNIGHT = "2026-11-10T15:00:00Z"; // KST 11/11 00:00, LA 11/10 07:00

const originalTZ = process.env.TZ;

export function setClock(timeZone: string, isoTime: string) {
  process.env.TZ = timeZone;
  // setup.ts가 이미 interval만 가짜로 설치해 둬서, 해제 후 Date까지 포함해 다시 설치한다
  vi.useRealTimers();
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(new Date(isoTime));
}

// 이 모듈을 import한 테스트 파일에서 타임존을 원래대로 되돌린다 (시각은 setup.ts가 되돌림)
afterEach(() => {
  process.env.TZ = originalTZ;
});

/**
 * setTimeout까지 가짜 타이머로 바꾼다. setup.ts가 setInterval만 가짜로 깔아 두었으므로 한 번 풀고 다시 깐다.
 * 실제 시간도 같이 흐르게 해 두어(shouldAdvanceTime) waitFor·userEvent·가짜 서버가 멈추지 않는다
 */
export function fakeTimeouts() {
  vi.useRealTimers();
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"],
    shouldAdvanceTime: true,
  });
}
