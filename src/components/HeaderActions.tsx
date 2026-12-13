"use client";
import Link from "next/link";
import { BookOpen, Moon, Sun } from "lucide-react";
import AuthButton from "@/components/AuthButton";
import StatsLink from "@/components/StatsLink";
import { SettingsButton } from "@/components/SettingsButton";
import type { ComponentProps } from "react";
import { useDarkMode } from "@/hooks/useDarkMode";
import { useUITheme, type UITheme } from "@/hooks/useUITheme";

type SettingsProps = ComponentProps<typeof SettingsButton>;
import { headerIconClass } from "@/components/headerIcon";

// 다크 모드는 아직 다듬는 중이라 버튼만 숨겨 배포한다. 공개할 때 true로
const SHOW_DARK_MODE_BUTTON = false;

interface HeaderActionsProps {
  theme: UITheme;
  /** 메인 화면만: 설정 패널의 테마·보기 방식·공유 링크 줄과 설정 안내 말풍선 */
  onThemeChange?: SettingsProps["onThemeChange"];
  progressView?: SettingsProps["progressView"];
  settingsTooltip?: SettingsProps["tooltip"];
  showShareLink?: SettingsProps["showShareLink"];
  /** 지금 보고 있는 페이지. 그 버튼을 강조한다 */
  current?: "rule" | "stats";
  /** 메인: 첫 방문 모달·말풍선이 끝나기 전에는 헤더 말풍선을 숨긴다 */
  hideTooltip?: boolean;
  /** 메인: 결과창이 열린 동안 로그인 버튼 강조 */
  spotlight?: boolean;
}

/**
 * classic 모든 페이지의 오른쪽 상단바: 규칙·통계·다크 모드·설정·로그인. 순서와 자리는 모든 페이지에서 같다.
 * 로그인하면 설정·로그인 자리가 닉네임 버튼 하나가 된다
 */
export default function HeaderActions({
  theme,
  onThemeChange,
  progressView,
  settingsTooltip,
  showShareLink,
  current,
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
      {SHOW_DARK_MODE_BUTTON && (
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
      )}
      <SettingsButton
        theme={theme}
        onThemeChange={onThemeChange}
        progressView={progressView}
        tooltip={settingsTooltip}
        showShareLink={showShareLink}
        variant="classic"
      />
      {/* 로그인은 오른쪽 끝 (docs/archive/ui/header/plan.md 3) */}
      <AuthButton hideTooltip={hideTooltip} tooltipAlign="end" spotlight={spotlight} />
    </div>
  );
}

/** 하위 페이지(규칙·통계·공지·약관)용. 테마를 바꿔도 보이는 변화가 없어 설정 패널에 테마·보기 방식 줄이 없다 */
export function SubpageHeaderActions(props: Pick<HeaderActionsProps, "current">) {
  const { theme } = useUITheme();
  return <HeaderActions theme={theme} {...props} />;
}
