"use client";
import { useEffect, useState } from "react";
import { setUserProperties } from "@/utils/amplitude";
import { DARK_MODE_STORAGE_KEY, type DarkModeSetting } from "@/utils/darkMode";

/**
 * classic 페이지의 다크 모드 버튼 상태. 마운트되면 저장값대로 `<html>`의 dark를 맞추고, 누르면 바꿔 저장한다.
 * 첫 그림은 layout.tsx 인라인 스크립트가 맡는다. excel 메인 화면은 useForceLight로 뺀다 (docs/specs/dark-mode Dec-10, Dec-11)
 */
export function useDarkMode() {
  // null: 저장값을 읽기 전. 읽기 전에 클래스를 건드리면 인라인 스크립트가 붙인 dark가 빠진다
  const [dark, setDark] = useState<boolean | null>(null);

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(DARK_MODE_STORAGE_KEY);
    } catch {
      // 저장소를 못 쓰면 라이트
    }
    setDark(saved === "dark");
  }, []);

  useEffect(() => {
    if (dark === null) return;
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const toggle = () => {
    const next = !dark;
    const value: DarkModeSetting = next ? "dark" : "light";
    setDark(next);
    try {
      localStorage.setItem(DARK_MODE_STORAGE_KEY, value);
    } catch {
      // 저장 못 해도 이번 화면에서는 바뀐다
    }
    // 사용자 속성만. 전환 이벤트는 보내지 않는다 (Dec-8)
    setUserProperties({ dark_mode: value, dark_mode_chosen: true });
  };

  return { dark: dark === true, toggle };
}

/** excel 메인 화면은 다크 설정과 상관없이 라이트 (Dec-5, Dec-11). 저장값은 그대로 둔다 */
export function useForceLight() {
  useEffect(() => {
    document.documentElement.classList.remove("dark");
  }, []);
}
