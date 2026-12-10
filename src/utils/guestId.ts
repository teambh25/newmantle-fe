import { setUserProperties } from "@/utils/amplitude";

// 문의 대응용 게스트 id 저장 (docs/rules/amplitude.md 3장)
export const GUEST_ID_KEY = "newmantle_guest_id";

/**
 * 개발 서버에서만 쓰는 고정 게스트 id (`.env.development`의 `NEXT_PUBLIC_DEV_GUEST_ID`).
 * 운영 빌드에서는 값이 있어도 쓰지 않는다 (docs/specs/dev-mode Dec-5)
 */
export function devGuestId(): string | null {
  if (process.env.NODE_ENV !== "development") return null;
  return process.env.NEXT_PUBLIC_DEV_GUEST_ID || null;
}

/**
 * 저장된 게스트 id를 읽고, 없으면 새로 만들어 저장한다.
 * 개발 서버에 고정 id가 있으면 저장된 예전 id를 고정 id로 바꾼다 (docs/specs/dev-mode Dec-4).
 * 새로 저장할 때 Amplitude 사용자 속성 `guest_id`도 여기서 보낸다. 게임 요청·피드백 어디서 만들든 빠지지 않게 한다 (docs/specs/feedback-migration Dec-8)
 */
export function ensureGuestId(): string {
  const stored = localStorage.getItem(GUEST_ID_KEY);
  const fixed = devGuestId();
  if (stored && (!fixed || stored === fixed)) return stored;
  const guestId = fixed ?? crypto.randomUUID();
  localStorage.setItem(GUEST_ID_KEY, guestId);
  setUserProperties({ guest_id: guestId });
  return guestId;
}
