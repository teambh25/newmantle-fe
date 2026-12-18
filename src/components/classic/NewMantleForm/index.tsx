"use client";
import React, { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import WordTable, { VISIBLE_HISTORY_COUNT } from "./WordTable";
import ProgressCard from "./ProgressCard";
import StickyTopBar, { StuckTopBar } from "./StickyTopBar";
import { useVisualViewportTop } from "@/hooks/useVisualViewportTop";
import type { useProgressView } from "@/hooks/useProgressView";
import { GameForm } from "./GameForm";
import { focusGameInput } from "@/utils/gameFocus";
import { ResultDialog, ResultStrip } from "./GameResult";
import FeedbackDialog from "@/components/classic/FeedbackDialog";
import { REQUEST_ERROR_MESSAGES, useGameScreen } from "@/hooks/useGameScreen";
import { useShareLink } from "@/hooks/useShareLink";
import { useHistoryTableState } from "@/hooks/useHistoryTableState";
import { useHistorySort } from "@/hooks/useHistorySort";
import { logEvent } from "@/utils/amplitude";
import { useGameDate } from "@/hooks/useGameDate";
import { formatGameDate } from "@/utils/date";
import HintButton from "../HintButton";
import GiveUpButton from "../GiveUpButton";
import SessionStallDialog from "@/components/SessionStallDialog";

/** 정답·포기 후 결과창을 여는 지연 (ms). 화면을 보며 정한다 */
const RESULT_OPEN_DELAY_MS = 700;

interface NewMantleFormProps {
  /** 첫 입력 유도 말풍선 (docs/archive/ui/input/plan.md 2). 순서는 메인이 정한다 */
  showInputTooltip?: boolean;
  onInputTooltipDone?: () => void;
  /** 결과창 열림 상태를 메인에 알린다 (헤더 로그인 강조, docs/archive/ui/result-box/plan.md 요구사항 8) */
  onResultOpenChange?: (open: boolean) => void;
  /** 방금 입력 자리 모양(진행 상황 카드 / 상단바). 설정 패널에서 고르므로 메인이 갖고 있다 */
  progressView: Pick<ReturnType<typeof useProgressView<"classic">>, "view" | "ready">;
}

export default function NewMantleForm({
  showInputTooltip = false,
  onInputTooltipDone,
  onResultOpenChange,
  progressView,
}: NewMantleFormProps) {
  const gameDate = useGameDate();
  const [displayDate, setDisplayDate] = useState("");
  // 기록 표는 처음에 펼쳐 두고, 펼치거나 접은 상태는 다음에 열 때도 이어진다
  const { collapsed: historyCollapsed, setCollapsed: setHistoryCollapsed } = useHistoryTableState();
  const { sort: historySort, setSort: setHistorySort } = useHistorySort();
  const sortControl = { sort: historySort, onSort: setHistorySort };
  const [resultOpen, setResultOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  // 정답·포기 순간부터 결과창을 닫을 때까지 입력창 잠금 (요구사항 1)
  const [inputLocked, setInputLocked] = useState(false);
  const resultTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { view, ready: viewReady } = progressView;
  // 모바일에서 붙은 입력창 띠의 아래 끝. 상단바를 그 밑에 붙인다
  const [stripBottom, setStripBottom] = useState(0);
  // 키보드가 열려 보이는 영역이 내려와 있으면 그만큼 더 내려 붙인다
  const viewportTop = useVisualViewportTop();
  const stuckBottom = stripBottom + viewportTop;
  // 게임 상태·게임판·임시 줄·결과 정보·실패 안내는 excel과 같이 쓰는 훅에서. classic만의 것은 결과창 모달 흐름
  const {
    game: gameLogic,
    board,
    result,
    submit,
    startRequest,
    requestError,
    clearRequestError,
  } = useGameScreen(gameDate, "classic", view, historySort);
  const { share } = useShareLink({
    gameDate,
    game: gameLogic,
  });
  // 결과창은 정답·포기 그 순간에만 자동으로 연다. 꽃가루와 제목의 정답이 먼저 보이게 짧게 늦춘다 (docs/archive/ui/result-box/plan.md 요구사항 1)
  const openResultSoon = () => {
    if (resultTimerRef.current) clearTimeout(resultTimerRef.current);
    setInputLocked(true);
    resultTimerRef.current = setTimeout(() => setResultOpen(true), RESULT_OPEN_DELAY_MS);
  };
  // 어떤 방법으로 닫든(계속 플레이·X·바깥·ESC) 입력창을 다시 연다
  const handleResultOpenChange = (open: boolean) => {
    setResultOpen(open);
    if (!open) setInputLocked(false);
  };
  useEffect(() => () => {
    if (resultTimerRef.current) clearTimeout(resultTimerRef.current);
  }, []);
  useEffect(() => {
    onResultOpenChange?.(resultOpen);
  }, [resultOpen, onResultOpenChange]);

  // 피드백은 결과창을 닫고 연다 (모달을 겹치지 않는다, 요구사항 3)
  const openFeedback = () => {
    handleResultOpenChange(false);
    setFeedbackOpen(true);
  };
  // 이 피드백 창은 결과창에서만 열린다. 닫으면(보냈든 안 보냈든) 결과창으로 돌아간다 (docs/archive/ui/feedback/decision.md Dec-18)
  const handleFeedbackOpenChange = (open: boolean) => {
    setFeedbackOpen(open);
    if (!open) setResultOpen(true);
  };

  useEffect(() => {
    if (gameDate) {
      setDisplayDate(formatGameDate(gameDate));
    }
  }, [gameDate]);

  const gameOver = result.over;

  return (
    // PC는 게임 영역(결과 상자·단어 목록)을 480px로 가운데에, 입력창은 그보다 조금 좁은 420px. 모바일은 화면 폭 그대로 (docs/archive/ui/input/plan.md 1)
    <div className="w-full max-w-2xl sm:max-w-[480px] sm:mx-auto">
      <div className="flex flex-col items-center mx-0">
        {gameOver && (
          <ResultDialog
            open={resultOpen}
            onOpenChange={handleResultOpenChange}
            givenUp={result.givenUp}
            attempts={result.attempts}
            answer={result.answer}
            onShare={share}
            onFeedback={openFeedback}
          />
        )}
        <FeedbackDialog open={feedbackOpen} onOpenChange={handleFeedbackOpenChange} entry="result" />
        <SessionStallDialog />

        <GameForm
          submitAction={async (word) => {
            const res = await submit(word);
            if (res.solved) openResultSoon();
            // 없는 단어·제출 실패는 목록 맨 위 임시 줄로(훅). 입력창은 없는 단어면 비우고 placeholder 안내, 실패면 단어를 남기고 빨간 배경 (docs/archive/ui/input/plan.md 3)
            // 없는 단어: 안내는 카드 배너, 입력창은 비움 (오류로 돌려주지 않음, progress-card/plan.md 3)
            if (res.reason === "unknownWord") return {};
            if (res.reason === "failed") return { error: REQUEST_ERROR_MESSAGES.submit, tone: "error" };
            return res;
          }}
          gameCompleted={gameLogic.gameCompleted}
          displayDate={displayDate}
          reveal={board.reveal}
          showInputTooltip={showInputTooltip}
          onInputTooltipDone={onInputTooltipDone}
          requestError={requestError}
          attempts={gameLogic.attempts}
          onInputEdit={clearRequestError}
          inputLocked={inputLocked}
          onStuckBottomChange={setStripBottom}
          viewportTop={viewportTop}
          statusBar={
            gameOver ? (
              <ResultStrip givenUp={result.givenUp} attempts={result.attempts} onReopen={() => setResultOpen(true)} />
            ) : null
          }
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
              onGiveUp={startRequest(async () => {
                if (await gameLogic.giveUp()) openResultSoon();
              })}
              disabled={
                gameLogic.gameCompleted ||
                gameLogic.givenUp ||
                gameLogic.giveUpPending
              }
              onInitialConsonantHint={startRequest(gameLogic.requestInitialConsonantHint)}
              initialConsonantHintUsed={gameLogic.initialConsonantHintUsed}
              onReturnToGame={focusGameInput}
            />
          }
        />

        {/* 표 자리를 미리 잡지 않는다: 푸터는 화면 맨 아래에 있다가 목록이 거기까지 자라면 밀려 내려간다 (docs/archive/ui/word-list/plan.md 5) */}
        {/* 최소 높이는 카드 높이로 두 모양 같게: 전환해도 아래가 출렁이지 않는다 (progress-view-toggle Dec-6).
            저장값을 읽기 전에는 방금 입력 자리를 그리지 않는다 (Dec-5) */}
        {/* 기록 판: 다크에서만 게이지(또는 상단바)와 표를 한 카드로 묶어 입력 영역·푸터와 나눈다. 라이트는 선 없이 흰 바탕 그대로 */}
        <div className="w-full min-h-[130px] rounded-xl dark:border dark:border-zinc-800 dark:bg-card dark:px-3 dark:pt-3 dark:pb-1.5">
          {/* 방금 입력 칸 = 진행 상황 카드. 시작할 때도 바로 보여 준다 (docs/archive/ui/progress-card/plan.md) */}
          {viewReady && view === "card" && (
            <ProgressCard
              latest={board.latest}
              best={board.best}
              end={board.end}
              error={requestError}
              words={gameLogic.submittedWords}
              flow={gameLogic.shareFlow}
            />
          )}
          {/* 상단바: 요청 실패도 board.latest로 온다 (Dec-8). 모바일에서는 붙은 입력창 밑에 같이 붙는다 */}
          {viewReady && view === "bar" && <StickyTopBar latest={board.latest} top={stuckBottom} sortControl={sortControl} />}
          {/* 카드 모드: 표 머리줄이 붙은 입력창 밑에 닿으면 상단바를 그 자리에 겹쳐 띄운다(모바일) */}
          {viewReady && view === "card" && board.history.length > 0 && <StuckTopBar latest={board.latest} top={stuckBottom} sortControl={sortControl} />}
          {viewReady && (
            <WordTable
              history={board.history}
              sortControl={sortControl}
              showAll={!historyCollapsed}
              underTopBar={view === "bar"}
            />
          )}
          {board.history.length > VISIBLE_HISTORY_COUNT && (
            <div className="text-center mt-4">
              <Button
                onClick={() => {
                  const next = !historyCollapsed;
                  setHistoryCollapsed(next);
                  // 배포 후 일주일만 보낸다: 한 판 안에서 접었다 펴는지 본다
                  logEvent("History Table Toggled", {
                    quiz_date: gameDate,
                    state: next ? "collapsed" : "expanded",
                    attempts: gameLogic.attempts,
                    // 접었을 때 줄 수를 정하려고: attempts는 힌트 단어를 세지 않아 표 길이와 다를 수 있다
                    history_rows: board.history.length,
                  });
                }}
                variant="outline"
              >
                {historyCollapsed ? "더보기" : "접기"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
