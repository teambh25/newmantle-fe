import { useCallback, useSyncExternalStore } from "react";

/** 미디어 쿼리가 맞는지. 서버 렌더에서는 false */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** 모바일 화면 폭: Tailwind `sm`(640px) 미만. 화면 배치를 모바일·PC로 나눌 때는 이 기준 하나만 쓴다 (`max-sm:` 클래스와 같은 경계) */
export const MOBILE_WIDTH_QUERY = "(max-width: 639.98px)";

/** 모바일 화면 폭인지. 서버 렌더와 첫 화면에서는 false(PC) */
export function useIsMobileWidth(): boolean {
  return useMediaQuery(MOBILE_WIDTH_QUERY);
}
