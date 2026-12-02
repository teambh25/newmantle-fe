// 로그인 확인 전 상단바 자리를 로그인 상태에 맞게 잡기 위한 짐작 (docs/specs/dark-mode Dec-27)
// layout.tsx(서버 컴포넌트)의 인라인 스크립트도 쓰므로 "use client" 파일에 두지 않는다

/**
 * Supabase 로그인 쿠키(`sb-<ref>-auth-token`, 길면 `.0` `.1`로 나뉨)가 있는지.
 * 첫 그림 전 인라인 스크립트에 소스 그대로 들어가므로 바깥 값을 참조하지 않는다
 */
export function hasAuthCookie(cookie: string): boolean {
  return /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.\d+)?=/.test(cookie);
}

/** `<head>`에서 첫 그림 전에 로그인 쿠키가 있으면 `<html data-auth="in">`을 붙이는 스크립트 */
export const AUTH_HINT_SCRIPT = `try{if((${hasAuthCookie.toString()})(document.cookie))document.documentElement.dataset.auth="in"}catch(e){}`;
