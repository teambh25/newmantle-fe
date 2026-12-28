"use client";
import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import WordTable, { SELECTED_HEADER } from "./WordTable";
import { selectedCell, zoomPercent } from "@/utils/excelSheet";
import { GameForm } from "./GameForm";
import { GameResult, resultRows } from "./GameResult";
import ExcelFeedbackDialog from "@/components/excel/FeedbackDialog";
import { RankChart } from "./RankChart";
import { ResultTabs, type SlotView } from "./ResultTabs";
import { TopBar } from "./TopBar";
import { HistoryHeader, type SortControl } from "./HistoryHeader";
import type { useProgressView } from "@/hooks/useProgressView";
import { REQUEST_ERROR_MESSAGES, useGameScreen } from "@/hooks/useGameScreen";
import { useAuthUser } from "@/hooks/useAuthUser";
import { useDailyResult } from "@/hooks/useDailyResult";
import { useShareImage } from "@/hooks/useShareImage";
import { useShareLink } from "@/hooks/useShareLink";
import { useGameDate } from "@/hooks/useGameDate";
import { excelFileName } from "@/utils/date";
import HintButton from "../HintButton";
import { focusGameInput } from "@/utils/gameFocus";
import GiveUpButton from "../GiveUpButton";
import SessionStallDialog from "@/components/SessionStallDialog";
import { ShareImagePreview } from "@/components/ShareImagePreview";
import { shareImageContent } from "@/utils/shareImage";

/** 기록 아래 빈 행 수 */
const SHEET_FILLER_ROWS = 30;

interface NewMantleFormProps {
  /** 방금 입력 자리 모양(순위 그래프 / 상단바). 설정 패널에서 고르므로 메인이 갖고 있다 */
  progressView: Pick<ReturnType<typeof useProgressView<"excel">>, "view" | "ready">;
  /** 기록 표 정렬. 리본 정렬 메뉴와 같이 쓰므로 메인이 갖고 있다 */
  historySort: SortControl;
}

// excel 게임 화면. 게임 동작은 classic과 같은 훅(useGameScreen)을 쓰고, 시트 행으로 그린다 (docs/specs/excel-ui)
export default function NewMantleForm({ progressView: { view: progressView, ready: viewReady }, historySort }: NewMantleFormProps) {
  const gameDate = useGameDate();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  // 끝난 뒤 결과 자리에 결과와 그래프 중 무엇을 보일지. 끝나는 순간·다시 들어왔을 때는 결과 (Dec-53)
  const [view, setView] = useState<SlotView>("result");
  const [mounted, setMounted] = useState(false);
  // 방금 입력 자리: 순위 그래프 / 상단바. 저장값을 읽기 전에는 둘 다 그리지 않는다
  const barMode = progressView === "bar";
  const {
    game: gameLogic,
    board,
    result,
    submit,
    startRequest,
    requestError,
    clearRequestError,
  } = useGameScreen(gameDate, "excel", barMode ? "bar" : "card", historySort.sort);
  const { share, streak } = useShareLink({
    gameDate,
    game: gameLogic,
  });
  const { user, viewer } = useAuthUser();
  const { data: daily, loading: dailyLoading, load: loadDaily } = useDailyResult({ gameDate, viewer, userId: user?.id ?? null });
  const { shareImage, preview, closePreview } = useShareImage(gameDate);

  useEffect(() => {
    setMounted(true);
  }, []);
  useEffect(() => {
    if (result.over) setView("result");
  }, [result.over]);
  // classic은 결과창을 열 때마다 받는다. excel은 결과가 시트에 늘 있어, 결과가 보이게 될 때와 사용자가 바뀔 때 받는다
  const resultShown = result.over && (barMode || view === "result");
  useEffect(() => {
    if (resultShown && gameDate && viewer !== "loading") loadDaily();
  }, [resultShown, gameDate, viewer, loadDaily]);
  // 그래프로 바꾸면 끝난 뒤 탭이 생기고 결과부터 보인다
  useEffect(() => {
    if (progressView === "chart") setView("result");
  }, [progressView]);

  // 행 번호: 결과 자리(진행 중엔 그래프, 끝나면 결과·그래프 전환) → 친구 비교 → 표 머리 → (상단바) → 기록.
  // classic처럼 입력줄 바로 아래 그래프, 그 아래 표 (Dec-53, Dec-57)
  // 상단바 모드는 그래프 대신 표 머리 아래 상단바, 끝난 뒤에도 탭 없이 결과만 (progress-view-toggle Dec-17, Dec-20)
  let row = 1;
  const tabsRow = result.over && !barMode ? row++ : null;
  const resultRow = resultShown ? row : null;
  const rows = resultRows({
    givenUp: result.givenUp,
    answer: result.answer,
    daily,
    dailyPending: !daily && (dailyLoading || viewer === "loading"),
    streak,
  });
  if (resultRow !== null) row += rows.count;
  const chartRow = !resultShown && !barMode && viewReady ? row++ : null;
  const headerRow = row++;
  const topBarRow = barMode && viewReady ? row++ : null;
  const historyStart = row;

  // 선택된 셀 = 방금 입력한 단어의 단어 칸. 상단바 모드는 상단바 행 (Dec-69, progress-view-toggle Dec-16, Dec-22)
  const selected = selectedCell(board.history, board.latest, progressView);
  const selectedIndex = selected?.in === "history" ? selected.index : -1;
  const cellAddress =
    selected?.in === "bar" && topBarRow !== null
      ? `B${topBarRow}`
      : selected?.in === "history"
        ? `B${historyStart + selected.index}`
        : "A1";
  const zoom = zoomPercent(gameLogic.submittedWords);

  return (
    <>
      <SessionStallDialog variant="excel" />
      {/* 열 머리 A~D. 선택된 셀의 열(B)을 강조 */}
      <div className="excel-row bg-[#f8f9fa] border-b border-[#d4d4d4] sticky top-0 z-10">
        <div className="excel-col-header border-b border-[#d4d4d4]"></div>
        <div className="excel-col-header border-b border-[#d4d4d4]">A</div>
        <div className={`excel-col-header border-b border-[#d4d4d4] ${selected ? SELECTED_HEADER : ""}`}>B</div>
        <div className="excel-col-header border-b border-[#d4d4d4]">C</div>
        <div className="excel-col-header border-b border-[#d4d4d4] border-r-0">D</div>
      </div>

      {/* 상태 표시줄 확대 비율: 최고 유사도 (Dec-88) */}
      {mounted && document.getElementById("excel-zoom-value") &&
        createPortal(`${zoom}%`, document.getElementById("excel-zoom-value")!)}
      {mounted && document.getElementById("excel-zoom-track") &&
        createPortal(
          <div
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-[3px] h-2.5 bg-white"
            style={{ left: `${zoom}%` }}
          />,
          document.getElementById("excel-zoom-track")!,
        )}

      {/* 상태 표시줄 정보 칸: 끝나면 다음 퀴즈 안내 (Dec-75, Dec-79) */}
      {mounted && result.over && document.getElementById("excel-status-message") &&
        createPortal("새로운 퀴즈는 매일 밤 12시에 열려요", document.getElementById("excel-status-message")!)}

      {tabsRow !== null && <ResultTabs rowNumber={tabsRow} view={view} onChange={setView} />}

      {resultRow !== null && (
        <GameResult
          startRow={resultRow}
          rows={rows}
          givenUp={result.givenUp}
          attempts={result.attempts}
          hints={result.hints}
          elapsed={result.elapsed}
          daily={daily}
          onShareImage={() =>
            shareImage(
              shareImageContent({ gameDate, game: gameLogic, attempts: result.attempts, elapsed: result.elapsed, streak, daily }),
            )
          }
          onShareText={share}
          onFeedbackOpen={() => setFeedbackOpen(true)}
        />
      )}

      <ShareImagePreview src={preview} onClose={closePreview} />
      <ExcelFeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} entry="result" />

      {chartRow !== null && (
        <RankChart
          rowNumber={chartRow}
          latest={board.latest}
          error={requestError}
          words={gameLogic.submittedWords}
          flow={gameLogic.shareFlow}
          end={board.end}
        />
      )}

      {/* 리본 글꼴·크기 칸 자리의 시도 횟수 (Dec-59) */}
      {mounted && document.getElementById("excel-attempts-count") &&
        createPortal(gameLogic.attempts, document.getElementById("excel-attempts-count")!)}

      {mounted && document.getElementById("excel-formula-bar") && createPortal(
        <GameForm
          submitAction={async (word) => {
            const res = await submit(word);
            // 없는 단어: 안내는 방금 입력 행, 입력창은 비움. 실패: 단어를 남기고 안내 (classic과 같게)
            if (res.reason === "unknownWord") return {};
            if (res.reason === "failed") return { error: REQUEST_ERROR_MESSAGES.submit };
            return res;
          }}
          gameCompleted={gameLogic.gameCompleted}
          onInputEdit={clearRequestError}
          cellAddress={cellAddress}
          hintButton={
            <HintButton
              onHintRequest={() => {
                // 누르는 동작 안에서 입력창에 커서: 모바일 키보드가 올라와 바로 이어서 입력한다
                focusGameInput();
                startRequest(gameLogic.requestHint)();
              }}
              disabled={
                gameLogic.hintDisabled ||
                gameLogic.gameCompleted ||
                gameLogic.givenUp ||
                gameLogic.hintPending
              }
            />
          }
          giveUpButton={
            <GiveUpButton
              onGiveUp={startRequest(gameLogic.giveUp)}
              disabled={
                gameLogic.gameCompleted ||
                gameLogic.givenUp ||
                gameLogic.giveUpPending
              }
              onInitialConsonantHint={startRequest(gameLogic.requestInitialConsonantHint)}
              initialConsonantHintUsed={gameLogic.initialConsonantHintUsed}
              fileName={excelFileName(gameDate)}
              onReturnToGame={focusGameInput}
            />
          }
        />,
        document.getElementById("excel-formula-bar")!
      )}

      {/* 표 머리 */}
      <HistoryHeader rowNumber={headerRow} control={historySort} />

      {topBarRow !== null && <TopBar rowNumber={topBarRow} latest={board.latest} selected={selected?.in === "bar"} />}

      <WordTable history={board.history} startIndex={historyStart} selectedIndex={selectedIndex} />

      {/* 시트 느낌용 빈 행: 마지막 행 바로 다음 번호부터 (Dec-13, Dec-72) */}
      {Array.from({ length: SHEET_FILLER_ROWS }, (_, i) => (
        <div key={`f${i}`} className="excel-row bg-white">
          <div className="sheet-cell-header">{historyStart + board.history.length + i}</div>
          <div className="excel-cell h-6 border-b-0"></div>
          <div className="excel-cell h-6 border-b-0"></div>
          <div className="excel-cell h-6 border-b-0"></div>
          <div className="excel-cell h-6 border-b-0"></div>
        </div>
      ))}
    </>
  );
}
