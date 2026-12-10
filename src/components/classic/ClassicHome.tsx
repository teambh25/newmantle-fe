"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import NoticeBanner from "@/components/classic/NoticeBanner";
import TempGuestNotice from "@/components/TempGuestNotice";
import ClassicFooter from "@/components/classic/Footer";
import RuleIntroModal from "@/components/classic/RuleIntroModal";
import { GAME_INPUT_ID } from "@/components/classic/NewMantleForm/GameForm";
import HeaderActions from "@/components/HeaderActions";
import type { useRuleIntroModal } from "@/hooks/useRuleIntroModal";
import type { useInputTooltip } from "@/hooks/useInputTooltip";
import { useProgressViewTooltip } from "@/hooks/useProgressViewTooltip";
import { useProgressView } from "@/hooks/useProgressView";
import type { UITheme } from "@/hooks/useUITheme";

const ClassicNewMantleForm = dynamic(() => import("@/components/classic/NewMantleForm"), {
  ssr: false,
});

interface ClassicHomeProps {
  theme: UITheme;
  setTheme: (theme: UITheme) => void;
  /** 첫 방문 모달·첫 입력 말풍선 상태. 게임 화면이 기록을 덮어쓰기 전에 읽어야 해서 메인(page.tsx)이 갖고 있다 */
  ruleModal: ReturnType<typeof useRuleIntroModal>;
  inputTooltip: ReturnType<typeof useInputTooltip>;
}

/** classic 테마 메인 화면 */
export default function ClassicHome({ theme, setTheme, ruleModal, inputTooltip }: ClassicHomeProps) {
  // 말풍선은 한 번에 하나: 모달 → 입력창 말풍선 → 설정 안내 말풍선 → 헤더 말풍선
  const settingsTooltip = useProgressViewTooltip("classic");
  const showInputTooltip = ruleModal.closed && inputTooltip.show;
  const showSettingsTooltip = ruleModal.closed && inputTooltip.done && settingsTooltip.show;
  const hideHeaderTooltip = !ruleModal.closed || !inputTooltip.done || !settingsTooltip.done;
  // 보기 방식(진행 상황 카드 / 상단바): 설정 패널에서 고르고 게임 화면이 그린다
  const progressView = useProgressView("classic");
  // 결과창이 열린 동안 헤더 로그인 버튼 강조 (docs/archive/ui/result-box/plan.md 요구사항 8)
  const [resultOpen, setResultOpen] = useState(false);

  return (
    <div className="flex flex-col min-h-screen font-sans">
      <TempGuestNotice />
      {/* 안 읽은 최신 공지만 맨 위 띠로. 전체 목록은 /notices (docs/archive/ui/notices/plan.md 2) */}
      <NoticeBanner />
      <main className="flex-grow flex flex-col items-center justify-start p-4 sm:p-6 md:p-8">
        {/* 작은 화면(375px)에서 한 줄에 들어가도록 부제를 숨기고 간격을 줄인다 (docs/archive/ui/header/plan.md 1) */}
        <div className="w-full max-w-2xl flex flex-row items-center justify-between gap-2 mb-6 mt-2 sm:mt-0">
          <Link href="/" className="flex flex-row items-end justify-start space-x-3 whitespace-nowrap hover:opacity-80 transition-opacity">
            <h1 className="text-2xl sm:text-3xl font-bold text-blue-600 dark:text-blue-400 leading-none">
              뉴맨틀
            </h1>
            <p className="hidden sm:block text-base sm:text-lg text-gray-600 dark:text-zinc-300 leading-none pb-0.5">
              단어 추측 게임
            </p>
          </Link>
          {/* 오른쪽 상단바는 모든 classic 페이지에 같게 (docs/specs/dark-mode Dec-12). 첫 방문 모달·입력창 말풍선이 끝나기 전에는 헤더 말풍선을 숨긴다 (docs/archive/rule/plan.md M-6, docs/archive/ui/input/plan.md 2). 결과창이 열려 있으면 로그인 강조 (docs/archive/ui/result-box/plan.md) */}
          <HeaderActions
            theme={theme}
            onThemeChange={setTheme}
            progressView={{ view: progressView.view, onChange: (v) => progressView.setView(v as typeof progressView.view) }}
            settingsTooltip={{ show: showSettingsTooltip, onDismiss: settingsTooltip.dismiss }}
            showShareLink
            hideTooltip={hideHeaderTooltip}
            spotlight={resultOpen}
          />
        </div>
        <div className="w-full max-w-2xl flex-grow flex flex-col">
          <ClassicNewMantleForm
            showInputTooltip={showInputTooltip}
            onInputTooltipDone={inputTooltip.dismiss}
            onResultOpenChange={setResultOpen}
            progressView={progressView}
          />
        </div>
      </main>
      <ClassicFooter />
      <RuleIntroModal
        open={ruleModal.open}
        onClose={ruleModal.close}
        onStart={() => document.getElementById(GAME_INPUT_ID)?.focus()}
      />
    </div>
  );
}
