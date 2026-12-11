import React, { useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { useGameForm } from "@/hooks/useGameForm";

/** 게임 입력창. 첫 방문 모달이 닫힌 뒤 포커스를 옮길 때 쓴다 */
import { GAME_INPUT_ID, focusHistoryTable, tabDirection } from "./focusTargets";
import { KeyboardTip } from "./KeyboardTip";

export { GAME_INPUT_ID };


interface GameFormProps {
  submitAction: (word: string) => Promise<{ error?: string }>;
  gameCompleted: boolean;
  displayDate?: string;
  /** 날짜 제목 둘째 줄에 타일로 보여줄 정답 정보: 진행 중엔 초성, 끝나면 정답. 없으면 "오늘의 정답은?" (docs/archive/ui/word-list/plan.md 4) */
  reveal?: string | null;
  hintButton?: React.ReactNode;
  giveUpButton?: React.ReactNode;
  /** 입력창 아래 첫 입력 유도 말풍선. 첫 단어를 제출하면 onInputTooltipDone으로 닫는다 */
  showInputTooltip?: boolean;
  onInputTooltipDone?: () => void;
  /** 힌트·초성 힌트·포기 실패 안내 (카드 배너에 뜸). 여기서는 뜨면 제출 실패 표시를 푸는 데만 쓴다 */
  requestError?: string | null;
  /** 입력창 글자를 고칠 때. 요청 실패 안내를 닫는 데 쓴다 */
  onInputEdit?: () => void;
  /** 날짜 제목과 입력창 사이 한 줄 (게임 완료 표시, docs/archive/ui/result-box/plan.md 요구사항 4) */
  statusBar?: React.ReactNode;
  /** 입력 잠금: 정답·포기 뒤 결과창을 닫을 때까지 (docs/archive/ui/result-box/plan.md 요구사항 1) */
  inputLocked?: boolean;
}

export const GameForm: React.FC<GameFormProps> = ({
  submitAction,
  gameCompleted,
  displayDate,
  reveal,
  hintButton,
  giveUpButton,
  showInputTooltip = false,
  onInputTooltipDone,
  requestError = null,
  onInputEdit,
  statusBar,
  inputLocked = false,
}) => {
  const {
    inputWord,
    isLoading,
    isError,
    errorMessage,
    errorTone,
    inputRef,
    dummyInputRef,
    handleInputChange,
    handleSubmit,
    clearError,
  } = useGameForm(
    (word) => {
      // 빈 입력이 아닌 제출일 때만 불린다. 결과(오류 포함)와 무관하게 첫 제출이면 말풍선을 닫는다
      if (showInputTooltip) onInputTooltipDone?.();
      return submitAction(word);
    },
    { keepInputOnFailure: true }
  );

  const buttonsRef = useRef<HTMLDivElement>(null);
  const enabledButtons = () =>
    Array.from(buttonsRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);

  // 안내는 한 번에 하나. 힌트·포기 실패가 뜨면 없는 단어·제출 실패 표시는 푼다 (docs/archive/ui/input/plan.md 3)
  useEffect(() => {
    if (requestError) clearError();
  }, [requestError, clearError]);

  // 안내(없는 단어·요청 실패)는 진행 상황 카드 배너가 맡는다 (docs/archive/ui/progress-card/plan.md 3). 입력창 쪽은:
  // 제출 실패: 단어를 남겨 엔터만 다시 누르면 되게 하고, 빨간 테두리 + 옅은 빨간 배경으로 막힌 느낌만
  const submitFailure = !requestError && isError && errorTone === "error";
  // 테두리는 입력칸과 버튼을 함께 감싼 상자에 그린다. 라이트는 누를 곳이 보이게 한 단계 진하게 + 옅은 그림자
  const boxStyle = submitFailure
    ? "border-red-500 bg-red-50 dark:bg-red-950/40"
    : "border-slate-300 bg-background shadow-[0_1px_3px_rgba(0,0,0,0.06)] dark:border-input dark:shadow-none";
  // 포커스 테두리는 글자 칸에만 (버튼까지 감싸면 버튼에 포커스가 간 것처럼 헷갈린다). 기록 표·버튼 Tab 포커스와 같은 1px 검정(다크는 밝은 회색).
  // 바깥쪽(offset 0)에 그려 상자 테두리 위에 겹친다. 제출 실패 때는 빨간 테두리를 가리지 않게 끈다
  const inputFocus = submitFailure
    ? "focus-visible:outline-none"
    : "focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-gray-900 dark:focus-visible:outline-zinc-100";

  return (
    <form onSubmit={handleSubmit} className="w-full mb-6 relative" autoComplete="off">
      {/* 날짜 제목. 타일이 생기거나 날짜를 불러오기 전에도 높이가 그대로이도록 줄마다 높이 고정 */}
      <h2 className="mt-4 sm:mt-6 mb-3 text-center">
        <span className="block h-5 sm:h-6 text-sm sm:text-base leading-5 sm:leading-6 font-medium text-gray-500 dark:text-zinc-300 tracking-wide">{displayDate}</span>
        <span className="mt-0.5 flex h-8 sm:h-9 items-center justify-center gap-1.5 text-xl sm:text-2xl font-bold text-gray-900 dark:text-zinc-200">
          {reveal ? (
            <>
              오늘의 정답
              {/* 스크린 리더는 타일을 한 글자씩이 아니라 한 단어로 읽게 */}
              <span className="sr-only">{reveal}</span>
              <span className="flex gap-1" aria-hidden="true">
                {Array.from(reveal).map((ch, i) => (
                  <span
                    key={i}
                    // 초성·정답 모두 파랑. 맞힘·포기 구분은 결과창 색이 한다
                    className="inline-flex h-7 min-w-7 sm:h-8 sm:min-w-8 px-1 items-center justify-center rounded text-lg sm:text-xl leading-none bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300"
                  >
                    {ch}
                  </span>
                ))}
              </span>
            </>
          ) : (
            "오늘의 정답은?"
          )}
        </span>
      </h2>
      {statusBar}
      <input
        type="text"
        ref={dummyInputRef}
        style={{ position: "absolute", width: 0, height: 0, opacity: 0 }}
        aria-hidden="true"
        // 코드로만 커서를 옮긴다. Tab으로 오면 커서가 사라진 것처럼 보인다
        tabIndex={-1}
      />
      {/* 제출은 엔터(모바일은 키보드 "보내기"). 입력칸 오른쪽에 힌트·포기 버튼, 둘을 한 상자로 감싼다. 가운데 정렬.
          위 제목과 아래 진행 상황 카드 사이에서 폭이 차츰 넓어지게: 모바일 300px, PC 360px */}
      <div className={`relative mx-auto flex max-w-[300px] items-center rounded-md border sm:max-w-[360px] ${boxStyle}`}>
        <KeyboardTip />
        <Input
          type="text"
          value={inputWord}
          onChange={(e) => {
            handleInputChange(e);
            onInputEdit?.();
          }}
          placeholder="단어 입력 후 엔터"
          className={`peer h-[38px] min-w-0 flex-1 rounded-r-none border-0 bg-transparent placeholder:text-gray-400 dark:placeholder:text-zinc-400 ${inputFocus}`}
          disabled={isLoading || inputLocked}
          ref={inputRef}
          id={GAME_INPUT_ID}
          // Tab은 기록 표로(기록이 없으면 원래대로 다음 버튼), Shift+Tab은 켜진 버튼 중 첫째(힌트)로
          onKeyDown={(e) => {
            const dir = tabDirection(e);
            if (dir === "next" && focusHistoryTable()) e.preventDefault();
            if (dir === "prev") {
              const first = enabledButtons()[0];
              if (first) {
                e.preventDefault();
                first.focus();
              }
            }
          }}
          enterKeyHint="send"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
        />
        {/* 입력 글씨와 버튼 묶음 사이는 구분선, 힌트와 포기 사이는 조금 띄움 (잘못 누르지 않게) */}
        {/* 버튼에서 Shift+Tab은 힌트 → 포기 → 입력창 (자주 쓰는 힌트를 먼저, 포기는 한 번 더 눌러야) */}
        <div
          ref={buttonsRef}
          // 글자 칸 포커스 테두리가 구분선 자리를 지나가므로, 그동안 구분선은 숨긴다 (구분선이 테두리를 가린다)
          className="flex shrink-0 items-center gap-1.5 pr-[3px] peer-focus-visible:[&>[data-divider]]:invisible"
          onKeyDown={(e) => {
            if (tabDirection(e) !== "prev") return;
            const buttons = enabledButtons();
            // 포기 확인 창(포털)의 키도 React에선 여기로 올라온다: 버튼 자신에서 누른 것만
            const at = buttons.indexOf(e.target as HTMLButtonElement);
            if (at === -1) return;
            const next = buttons[at + 1];
            e.preventDefault();
            (next ?? inputRef.current)?.focus();
          }}
        >
          <div data-divider className="w-px h-5 bg-gray-200 dark:bg-zinc-700 -mr-0.5" aria-hidden="true" />
          {hintButton}
          {giveUpButton}
        </div>
        {/* 화면에 안 보이는 제출 버튼: 폼에 글자 입력칸이 둘(위 숨은 입력칸 포함)이라, 제출 버튼이 없으면 엔터로 제출되지 않는다 */}
        <button type="submit" className="hidden" tabIndex={-1} disabled={isLoading || inputLocked} aria-label="제출" />
        {/* 첫 입력 유도 말풍선: 누르면 입력창으로 포커스, 첫 단어를 제출하면 닫힘 (docs/archive/ui/input/plan.md 2) */}
        {showInputTooltip && (
          <button
            type="button"
            aria-label="입력 안내"
            onClick={() => inputRef.current?.focus()}
            className="absolute top-full left-3 mt-2 bg-white dark:bg-card text-gray-700 dark:text-zinc-200 text-xs rounded-md px-2 py-1.5 whitespace-nowrap leading-tight shadow-md border border-gray-200 dark:border-zinc-700/50 z-10"
          >
            아무 단어나 입력해보세요 ✍️
            <span className="absolute -top-1 left-4 w-2 h-2 bg-white dark:bg-card border-l border-t border-gray-200 dark:border-zinc-700/50 rotate-45" />
          </button>
        )}
      </div>
    </form>
  );
};
