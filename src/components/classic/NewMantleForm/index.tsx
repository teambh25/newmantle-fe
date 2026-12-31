"use client";
import React, { useCallback, useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import WordTable, { VISIBLE_HISTORY_COUNT } from "./WordTable";
import ProgressCard from "./ProgressCard";
import StickyTopBar, { StuckTopBar } from "./StickyTopBar";
import { useVisualViewportTop } from "@/hooks/useVisualViewportTop";
import { useScrolledPast } from "@/hooks/useScrolledPast";
import type { useProgressView } from "@/hooks/useProgressView";
import { GameForm } from "./GameForm";
import { focusGameInput } from "@/utils/gameFocus";
import { ResultDialog, ResultStrip } from "./GameResult";
import FeedbackDialog from "@/components/classic/FeedbackDialog";
import { REQUEST_ERROR_MESSAGES, useGameScreen } from "@/hooks/useGameScreen";
import { useAuthUser } from "@/hooks/useAuthUser";
import { useDailyResult } from "@/hooks/useDailyResult";
import { useShareImage } from "@/hooks/useShareImage";
import { useShareLink } from "@/hooks/useShareLink";
import { useHistoryTableState } from "@/hooks/useHistoryTableState";
import { useHistorySort } from "@/hooks/useHistorySort";
import { useGameDate } from "@/hooks/useGameDate";
import { logEvent } from "@/utils/amplitude";
import { getEndedBy } from "@/utils/analytics";
import { formatGameDate } from "@/utils/date";
import { markResultReturn, takeResultReturn } from "@/utils/resultReturn";
import { shareImageContent } from "@/utils/shareImage";
import { ShareImagePreview } from "@/components/ShareImagePreview";
import HintButton from "../HintButton";
import GiveUpButton from "../GiveUpButton";
import SessionStallDialog from "@/components/SessionStallDialog";

/** 정답·포기 후 결과창을 여는 지연 (ms). 화면을 보며 정한다 */
const RESULT_OPEN_DELAY_MS = 700;

interface NewMantleFormProps {
  /** 첫 입력 유도 말풍선 (docs/archive/ui/input/plan.md 2). 순서는 메인이 정한다 */
  showInputTooltip?: boolean;
  onInputTooltipDone?: () => void;
  /** 결과창 열림 상태를 메인에 알린다 (헤더 말풍선 숨김) */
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
  // 맞힌 순간에 저절로 열린 결과창인지. 다시 열 때는 연출하지 않는다
  const [celebrate, setCelebrate] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  // 정답·포기 순간부터 결과창을 닫을 때까지 입력창 잠금 (요구사항 1)
  const [inputLocked, setInputLocked] = useState(false);
  const resultTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { view, ready: viewReady } = progressView;
  // 모바일에서 붙은 입력창 띠의 아래 끝. 상단바를 그 밑에 붙인다
  const [stripBottom, setStripBottom] = useState(0);
  // 키보드가 열려 보이는 영역이 내려와 있으면 그만큼 더 내려 붙인다. 단, 폼 위끝을 지나 내려왔을 때만:
  // iOS는 제출할 때(포커스 이동·표 줄 추가) 보이는 영역 위치를 잠깐 흔드는데, 내리지 않은 상태에서 그 값을 더하면 폼이 붙은 모양으로 튀었다 돌아온다
  const formTopRef = useRef<HTMLDivElement>(null);
  const scrolledPastForm = useScrolledPast(formTopRef);
  const rawViewportTop = useVisualViewportTop();
  const viewportTop = scrolledPastForm ? rawViewportTop : 0;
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
  const { share, streak } = useShareLink({
    gameDate,
    game: gameLogic,
  });
  const { user, viewer, nicknameStatus } = useAuthUser();
  const { data: daily, loading: dailyLoading, load: loadDaily } = useDailyResult({ gameDate, viewer, userId: user?.id ?? null });
  const { shareImage, preview, closePreview } = useShareImage(gameDate);
  // 결과창은 정답·포기 그 순간에만 자동으로 연다. 꽃가루와 제목의 정답이 먼저 보이게 짧게 늦춘다 (docs/archive/ui/result-box/plan.md 요구사항 1)
  const openResultSoon = ({ solved }: { solved: boolean }) => {
    // 결과창이 열리기 전 틈에 미리 받는다
    loadDaily();
    setCelebrate(solved);
    if (resultTimerRef.current) clearTimeout(resultTimerRef.current);
    setInputLocked(true);
    resultTimerRef.current = setTimeout(() => setResultOpen(true), RESULT_OPEN_DELAY_MS);
  };
  const reopenResult = useCallback(() => {
    loadDaily();
    setResultOpen(true);
  }, [loadDaily]);
  // 임시 집계: 결과창을 스스로 다시 여는 사람이 얼마나 되는지 본다. 배포 후 7일을 모으면 지운다
  const handleReopenClick = () => {
    logEvent("Result Reopened", { quiz_date: gameDate, ended_by: getEndedBy(result) });
    reopenResult();
  };
  // 어떤 방법으로 닫든(X·바깥·ESC) 입력창을 다시 연다
  const handleResultOpenChange = (open: boolean) => {
    setResultOpen(open);
    if (open) return;
    setInputLocked(false);
    setCelebrate(false);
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
    if (!open) reopenResult();
  };

  useEffect(() => {
    if (gameDate) {
      setDisplayDate(formatGameDate(gameDate));
    }
  }, [gameDate]);

  const gameOver = result.over;

  // 결과창에서 로그인하고 돌아왔으면 결과창을 다시 연다. 처음 로그인한 회원은 닉네임 설정 창과 겹치지 않게 정한 뒤에
  useEffect(() => {
    if (!gameDate || !gameOver || viewer === "loading" || viewer === "unknown") return;
    if (viewer === "member" && (nicknameStatus === "loading" || nicknameStatus === "missing")) return;
    if (takeResultReturn(gameDate) && viewer === "member") reopenResult();
  }, [gameDate, gameOver, viewer, nicknameStatus, reopenResult]);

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
            hints={result.hints}
            elapsed={result.elapsed}
            answer={result.answer}
            streak={streak}
            daily={daily}
            dailyLoading={dailyLoading}
            isGuest={viewer === "guest"}
            celebrate={celebrate}
            onLogin={() => markResultReturn(gameDate)}
            onShareImage={() =>
              shareImage(
                shareImageContent({ gameDate, game: gameLogic, attempts: result.attempts, elapsed: result.elapsed, streak, daily }),
              )
            }
            onShareText={share}
            onFeedback={openFeedback}
          />
        )}
        <ShareImagePreview src={preview} onClose={closePreview} />
        <FeedbackDialog open={feedbackOpen} onOpenChange={handleFeedbackOpenChange} entry="result" />
        <SessionStallDialog />

        {/* 폼이 원래 놓인 자리 표시 (폼 자체는 붙어서 움직이므로 따로 둔다) */}
        <div ref={formTopRef} aria-hidden="true" className="h-0 w-full" />
        <GameForm
          submitAction={async (word) => {
            const res = await submit(word);
            if (res.solved) openResultSoon({ solved: true });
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
              <ResultStrip givenUp={result.givenUp} attempts={result.attempts} onReopen={handleReopenClick} />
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
                if (await gameLogic.giveUp()) openResultSoon({ solved: false });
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
                onClick={() => setHistoryCollapsed(!historyCollapsed)}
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
