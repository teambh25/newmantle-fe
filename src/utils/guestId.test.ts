// 로직: 게스트 id 최초 생성 여부 (docs/rules/amplitude.md 3장). 저장소는 jsdom의 실제 localStorage를 쓴다
import { afterEach, describe, expect, it, vi } from "vitest";
import * as amplitude from "@amplitude/analytics-browser";
import { ensureGuestId, GUEST_ID_KEY } from "./guestId";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe("게스트 id 최초 생성", () => {
  it("저장된 게스트 id가 없으면 → 새 id를 만들어 저장하고 그 id를 돌려준다", () => {
    const guestId = ensureGuestId();

    expect(guestId).toMatch(UUID);
    expect(localStorage.getItem(GUEST_ID_KEY)).toBe(guestId);
  });

  it("저장된 게스트 id가 있으면 → 그 값을 그대로 돌려준다", () => {
    localStorage.setItem(GUEST_ID_KEY, "11111111-2222-4333-8444-555555555555");

    expect(ensureGuestId()).toBe("11111111-2222-4333-8444-555555555555");
  });

  // 게임 요청·피드백 어디서 만들든 빠지지 않게, 만드는 곳에서 보낸다 (docs/specs/feedback-migration Dec-8)
  it("저장된 게스트 id가 없으면 → 게스트 id를 얻을 때 Amplitude 사용자 속성을 한 번 보낸다", () => {
    ensureGuestId();

    expect(amplitude.identify).toHaveBeenCalledTimes(1);
  });

  it("저장된 게스트 id가 있으면 → 게스트 id를 얻어도 Amplitude 사용자 속성을 보내지 않는다", () => {
    localStorage.setItem(GUEST_ID_KEY, "11111111-2222-4333-8444-555555555555");

    ensureGuestId();

    expect(amplitude.identify).not.toHaveBeenCalled();
  });
});

// 로직: 개발 서버의 고정 게스트 id (docs/specs/dev-mode Dec-4, Dec-5)
describe("고정 게스트 id", () => {
  const FIXED_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const OLD_ID = "11111111-2222-4333-8444-555555555555";

  function useFixedId(nodeEnv: string) {
    vi.stubEnv("NODE_ENV", nodeEnv);
    vi.stubEnv("NEXT_PUBLIC_DEV_GUEST_ID", FIXED_ID);
  }

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("개발 환경에 고정 게스트 id가 설정돼 있고 저장된 게스트 id가 없음 → 게스트 id를 얻음 → 고정 id를 돌려주고 저장한다", () => {
    useFixedId("development");

    expect(ensureGuestId()).toBe(FIXED_ID);
    expect(localStorage.getItem(GUEST_ID_KEY)).toBe(FIXED_ID);
  });

  it("개발 환경에 고정 게스트 id가 설정돼 있고 다른 게스트 id가 저장됨 → 게스트 id를 얻음 → 고정 id를 돌려주고 저장값도 고정 id로 바뀐다", () => {
    useFixedId("development");
    localStorage.setItem(GUEST_ID_KEY, OLD_ID);

    expect(ensureGuestId()).toBe(FIXED_ID);
    expect(localStorage.getItem(GUEST_ID_KEY)).toBe(FIXED_ID);
  });

  it("개발 환경에 고정 게스트 id가 설정돼 있고 다른 게스트 id가 저장됨 → 게스트 id를 얻음 → Amplitude 사용자 속성을 한 번 보낸다", () => {
    useFixedId("development");
    localStorage.setItem(GUEST_ID_KEY, OLD_ID);

    ensureGuestId();

    expect(amplitude.identify).toHaveBeenCalledTimes(1);
  });

  it("운영 환경에 고정 게스트 id가 설정돼 있고 저장된 게스트 id가 없음 → 게스트 id를 얻음 → 고정 id가 아닌 새 id를 만든다", () => {
    useFixedId("production");

    const guestId = ensureGuestId();

    expect(guestId).toMatch(UUID);
    expect(guestId).not.toBe(FIXED_ID);
  });
});
