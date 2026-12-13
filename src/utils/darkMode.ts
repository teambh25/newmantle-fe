// 다크 모드 저장값과 다크 여부 규칙 (docs/specs/dark-mode)
// layout.tsx(서버 컴포넌트)의 인라인 스크립트도 쓰므로 "use client" 파일에 두지 않는다

/** 다크 설정 저장 키. 값은 "light" / "dark" */
export const DARK_MODE_STORAGE_KEY = "newmantle-dark-mode";
/** UI 테마 저장 키 (useUITheme). 첫 그림 전 스크립트가 같이 읽는다 */
export const UI_THEME_STORAGE_KEY = "newmantle-ui-theme";

/** 다크 모드를 아직 다듬는 중이라 상단바 버튼과 사용자 속성을 끄고 배포한다. 공개할 때 true로 */
export const DARK_MODE_RELEASED = false;

export type DarkModeSetting = "light" | "dark";

/**
 * 이 페이지를 다크로 보여줄지. 다크 설정만 따르고, excel 메인 화면만 항상 라이트 (Dec-2, Dec-11).
 * 첫 그림 전 인라인 스크립트에 소스 그대로 들어가므로 바깥 값을 참조하지 않는다
 */
export function isDarkPage(darkSetting: string | null, uiTheme: string | null, pathname: string): boolean {
  return darkSetting === "dark" && !(uiTheme === "excel" && pathname === "/");
}

/** `<head>`에서 첫 그림 전에 `<html>`에 dark를 붙이는 스크립트 (Dec-10) */
export const DARK_MODE_SCRIPT = `try{if((${isDarkPage.toString()})(localStorage.getItem(${JSON.stringify(
  DARK_MODE_STORAGE_KEY
)}),localStorage.getItem(${JSON.stringify(UI_THEME_STORAGE_KEY)}),location.pathname))document.documentElement.classList.add("dark")}catch(e){}`;
