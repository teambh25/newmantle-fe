"use client";
import { useEffect } from "react";
import dynamic from "next/dynamic";
import AuthButton from "@/components/AuthButton";
import { SettingsButton } from "@/components/SettingsButton";
import ExcelSheetTabs from "@/components/excel/SheetTabs";
import ExcelFooter from "@/components/excel/Footer";
import Ribbon from "@/components/excel/Ribbon";
import NoticeBar from "@/components/excel/NoticeBar";
import TempGuestNotice from "@/components/TempGuestNotice";
import type { UITheme } from "@/hooks/useUITheme";
import { useGameDate } from "@/hooks/useGameDate";
import { useProgressViewTooltip } from "@/hooks/useProgressViewTooltip";
import { useProgressView } from "@/hooks/useProgressView";
import { useHistorySort } from "@/hooks/useHistorySort";
import { useForceLight } from "@/hooks/useDarkMode";
import { excelFileName } from "@/utils/date";

const ExcelNewMantleForm = dynamic(() => import("@/components/excel/NewMantleForm"), {
  ssr: false,
});

interface ExcelHomeProps {
  theme: UITheme;
  setTheme: (theme: UITheme) => void;
}

/** excel 테마 메인 화면 (docs/specs/excel-ui Dec-22) */
export default function ExcelHome({ theme, setTheme }: ExcelHomeProps) {
  // excel 메인 화면은 다크를 지원하지 않는다 (docs/specs/dark-mode Dec-1, Dec-11)
  useForceLight();
  // 게임 날짜는 엑셀 파일 이름에 (예: newmantle_2026_11_17.xlsx, docs/specs/excel-ui Dec-38)
  const gameDate = useGameDate();
  const fileName = excelFileName(gameDate);
  // 말풍선은 한 번에 하나: 설정 안내 말풍선 → 로그인 말풍선
  const settingsTooltip = useProgressViewTooltip("excel");
  // 보기 방식(순위 그래프 / 상단바): 설정 패널에서 고르고 게임 화면이 그린다
  const progressView = useProgressView("excel");
  // 기록 표 정렬: 리본 정렬 메뉴와 표 머리줄이 같이 쓴다
  const { sort: historySort, setSort: setHistorySort } = useHistorySort();
  const sortControl = { sort: historySort, onSort: setHistorySort };
  // 스크롤은 시트 안에서만: 화면 밖으로 삐져나간 요소가 있어도 페이지 전체가 따라 스크롤되지 않게 막는다
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, []);

  return (
    <div className="flex flex-col h-dvh excel-theme select-none overflow-hidden">
      <TempGuestNotice />
      {/* Excel Ribbon Top Bar */}
      <header className="w-full bg-[#217346] text-white px-4 py-2 flex items-center justify-between shrink-0 shadow-sm relative z-50">
         <div className="flex items-center space-x-4">
           {/* 파일 이름: 누르는 곳이 아니라 제목 (Dec-78) */}
           <span className="font-bold text-base flex items-center">{fileName}</span>
           {/* 장식 메뉴: 누를 수 있어 보이지 않게 hover·포인터 없음 (docs/specs/excel-ui Dec-78) */}
           <nav className="hidden md:flex space-x-4 text-sm opacity-90 cursor-default" aria-hidden="true">
             <span>File</span>
             <span className="font-bold border-b-2 border-white opacity-100 pb-0.5">Home</span>
             <span>Insert</span>
             <span>Page Layout</span>
             <span>Formulas</span>
             <span>Data</span>
             <span>Review</span>
             <span>View</span>
           </nav>
         </div>
         <div className="flex items-center space-x-4">
           <AuthButton variant="excel" hideTooltip={!settingsTooltip.done} />
           <SettingsButton
             theme={theme}
             onThemeChange={setTheme}
             progressView={{ view: progressView.view, onChange: (v) => progressView.setView(v as typeof progressView.view) }}
             tooltip={{ show: settingsTooltip.show, onDismiss: settingsTooltip.dismiss }}
             showShareLink
             variant="excel"
           />
         </div>
      </header>

      <Ribbon sort={sortControl} />

      {/* 안 읽은 최신 공지: 엑셀 메시지 표시줄 (Dec-90) */}
      <NoticeBar />

      <div id="excel-formula-bar" className="w-full shrink-0 bg-white z-20"></div>

      <main className="flex-grow w-full overflow-auto bg-white flex flex-col">
        <div className="w-full">
          <div className="excel-sheet border-none shadow-none">
            {/* Main Content Areas */}
            <div className="bg-white">
              <ExcelNewMantleForm progressView={progressView} historySort={sortControl} />
            </div>
          </div>
        </div>
      </main>

      <ExcelSheetTabs />
      <ExcelFooter />
    </div>
  );
}
