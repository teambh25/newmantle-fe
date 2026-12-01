"use client";
import Link from "next/link";
import { BookOpen, Moon, Sun } from "lucide-react";
import AuthButton from "@/components/AuthButton";
import StatsLink from "@/components/StatsLink";
import { SettingsButton } from "@/components/SettingsButton";
import { useDarkMode } from "@/hooks/useDarkMode";
import { useUITheme, type UITheme } from "@/hooks/useUITheme";
import { headerIconClass } from "@/components/headerIcon";

interface HeaderActionsProps {
  theme: UITheme;
  onThemeChange: (theme: UITheme) => void;
  /** 지금 보고 있는 페이지. 그 버튼을 강조한다 */
  current?: "rule" | "stats";
  /** 로그인 페이지에서는 로그인 버튼을 뺀다 (Dec-12) */
  hideAuth?: boolean;
  /** 메인: 첫 방문 모달·말풍선이 끝나기 전에는 헤더 말풍선을 숨긴다 */
  hideTooltip?: boolean;
  /** 메인: 결과창이 열린 동안 로그인 버튼 강조 */
  spotlight?: boolean;
}

/**
 * classic 모든 페이지의 오른쪽 상단바: 규칙·통계·다크 모드·설정·로그인. 순서와 자리는 모든 페이지에서 같다.
 * 로그인하면 설정·로그인 자리가 닉네임 버튼 하나가 된다 (docs/specs/dark-mode Dec-12, Dec-16)
 */
export default function HeaderActions({
  theme,
  onThemeChange,
  current,
  hideAuth = false,
  hideTooltip = false,
  spotlight = false,
}: HeaderActionsProps) {
  const { dark, toggle } = useDarkMode();

  return (
    <div className="flex items-center shrink-0 space-x-1 sm:space-x-3">
      <Link
        href="/rule"
        className={headerIconClass(current === "rule")}
        title="규칙"
        aria-label="게임 규칙"
        aria-current={current === "rule" ? "page" : undefined}
      >
        <BookOpen size={20} />
      </Link>
      <StatsLink hideTooltip={hideTooltip} current={current === "stats"} />
      <button
        type="button"
        onClick={toggle}
        className={headerIconClass(false)}
        title="다크 모드"
        aria-label="다크 모드"
        aria-pressed={dark}
      >
        {dark ? <Sun size={20} /> : <Moon size={20} />}
      </button>
      <SettingsButton theme={theme} onThemeChange={onThemeChange} variant="classic" />
      {/* 로그인은 오른쪽 끝 (docs/tasks/ui/header/plan.md 3) */}
      {!hideAuth && <AuthButton hideTooltip={hideTooltip} tooltipAlign="end" spotlight={spotlight} />}
    </div>
  );
}

/** UI 테마 상태를 따로 갖지 않는 하위 페이지(규칙·공지·약관·로그인)용 */
export function SubpageHeaderActions(props: Omit<HeaderActionsProps, "theme" | "onThemeChange">) {
  const { theme, setTheme } = useUITheme();
  return <HeaderActions theme={theme} onThemeChange={setTheme} {...props} />;
}
