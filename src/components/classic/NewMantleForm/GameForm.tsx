import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { useGameForm } from "@/hooks/useGameForm";
import { useIsMobileWidth } from "@/hooks/useMediaQuery";

/** 게임 입력창. 첫 방문 모달이 닫힌 뒤 포커스를 옮길 때 쓴다 */
import { GAME_INPUT_ID, useEscapeToGameInput, onGameButtonsTab, onGameInputKeyDown } from "@/utils/gameFocus";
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
  /** 지금까지 제출 횟수 (힌트·다시 내기는 안 셈). 안내 문구에 다음 번호로 */
  attempts?: number;
  /** 모바일에서 입력창이 붙었을 때 화면 위에서 붙은 띠 아래 끝까지의 높이(px). 그 밑에 상단바를 붙이는 데 쓴다 */
  onStuckBottomChange?: (px: number) => void;
  /** 키보드가 열려 보이는 영역이 페이지 화면 위에서 내려온 만큼(px). 붙는 자리를 그만큼 내린다 */
  viewportTop?: number;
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
  attempts = 0,
  onStuckBottomChange,
  viewportTop = 0,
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
    handleInputKeyDown,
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

  useEscapeToGameInput();

  // 모바일은 표를 보려고 내려도 입력창이 화면 맨 위에 붙어 따라온다(sticky). 폼 전체를 붙이되 입력창 위(제목·결과 줄)만큼
  // 위로 올려 붙여서 입력창 줄만 보이게 한다(위 12px는 여백으로 남긴다). 결과 줄이 생기고 사라지면 높이가 바뀌어 다시 잰다
  const formRef = useRef<HTMLFormElement>(null);
  const inputRowRef = useRef<HTMLDivElement>(null);
  const [stickTop, setStickTop] = useState(0);
  const mobile = useIsMobileWidth();
  useLayoutEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const measure = () => {
      const top = Math.max(0, (inputRowRef.current?.offsetTop ?? 0) - 12);
      setStickTop(top);
      onStuckBottomChange?.(Math.max(0, form.offsetHeight - top));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(form);
    return () => observer.disconnect();
  }, [onStuckBottomChange]);

  // 안내는 한 번에 하나. 힌트·포기 실패가 뜨면 없는 단어·제출 실패 표시는 푼다 (docs/archive/ui/input/plan.md 3)
  useEffect(() => {
    if (requestError) clearError();
  }, [requestError, clearError]);

  // 안내(없는 단어·요청 실패)는 진행 상황 카드 배너가 맡는다. 입력창 쪽은:
  // 제출 실패: 단어를 남겨 엔터만 다시 누르면 되게 하고, 빨간 테두리만(포커스 테두리와 같은 1.5px). 바탕까지 빨가면 배너 안내와 겹쳐 경고가 두 겹이다
  const submitFailure = !requestError && isError && errorTone === "error";
  // 라이트 테두리는 누를 곳이 보이게 한 단계 진하게 + 옅은 그림자. 포커스는 기록 표·버튼의 Tab 포커스와 같은 검정(다크는 밝은 회색)
  // 포커스 굵기 1.5px = 1px 테두리 + 바깥 0.5px 링. 크롬은 소수 px 테두리·outline을 1px로 내려 그려서 링(그림자)으로 보탠다
  const inputStyle = submitFailure
    ? "border-red-500 ring-[0.5px] ring-red-500 placeholder:text-gray-400 dark:placeholder:text-zinc-450"
    : "border-slate-300 shadow-[0_1px_3px_rgba(0,0,0,0.06)] dark:border-input dark:shadow-none focus-visible:border-gray-900 dark:focus-visible:border-zinc-250 focus-visible:ring-[0.5px] focus-visible:ring-gray-900 dark:focus-visible:ring-zinc-250 placeholder:text-gray-400 dark:placeholder:text-zinc-450";

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className={`w-full relative ${mobile ? "sticky z-20 mb-3 pb-3 bg-background" : "mb-6"}`}
      style={mobile ? { top: viewportTop - stickTop } : undefined}
      autoComplete="off"
    >
      {/* 날짜 제목. 타일이 생기거나 날짜를 불러오기 전에도 높이가 그대로이도록 줄마다 높이 고정 */}
      <h2 className="mt-4 sm:mt-6 mb-3 text-center">
        <span className="block h-5 sm:h-6 text-sm sm:text-base leading-5 sm:leading-6 font-medium text-gray-500 dark:text-zinc-400 tracking-wide">{displayDate}</span>
        <span className="mt-0.5 flex h-8 sm:h-9 items-center justify-center gap-1.5 text-xl sm:text-2xl font-bold text-gray-900 dark:text-zinc-250">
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
      {/* 제출은 엔터(모바일은 키보드 "보내기"). 입력창 안 오른쪽에 힌트·포기 버튼. 가운데 정렬.
          위 제목과 아래 진행 상황 카드 사이에서 폭이 차츰 넓어지게: 모바일 300px, PC 360px */}
      <div ref={inputRowRef} className="relative mx-auto flex max-w-[300px] items-center sm:max-w-[360px]">
        {/* 제출 중 커서를 잠깐 맡는 숨은 입력칸. 진짜 입력창과 같은 자리·크기·글자 크기로 겹친다:
            iOS는 커서가 간 칸을 보이려고 화면을 옮기는데, 이미 보이는 자리면 옮기지 않는다 */}
        <input
          type="text"
          ref={dummyInputRef}
          className="pointer-events-none absolute inset-0 h-full w-full text-base opacity-0"
          aria-hidden="true"
          // 코드로만 커서를 옮긴다. Tab으로 오면 커서가 사라진 것처럼 보인다
          tabIndex={-1}
        />
        <KeyboardTip />
        <Input
          type="text"
          value={inputWord}
          onChange={(e) => {
            handleInputChange(e);
            onInputEdit?.();
          }}
          // 처음엔 제출 방법, 한 번 낸 뒤엔 다음이 몇 번째인지. 힌트·다시 내기에도 늘 보이고 연한 회색이라 덜 띈다
          placeholder={attempts > 0 ? `${attempts + 1}번째 단어` : "단어 입력 후 엔터"}
          className={`w-full pr-[128px] sm:pr-[152px] dark:bg-card ${inputStyle}`}
          disabled={isLoading || inputLocked}
          ref={inputRef}
          id={GAME_INPUT_ID}
          onKeyDown={(e) => {
            handleInputKeyDown(e);
            onGameInputKeyDown(e, buttonsRef.current);
          }}
          enterKeyHint="send"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
        />
        {/* 입력 글씨와 버튼 묶음 사이는 구분선, 힌트와 포기 사이는 조금 띄움 (잘못 누르지 않게) */}
        <div
          ref={buttonsRef}
          className="absolute right-1 flex items-center gap-1.5"
          onKeyDown={onGameButtonsTab}
        >
          <div className="w-px h-5 bg-gray-200 dark:bg-zinc-700 -mr-0.5" aria-hidden="true" />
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
            className="absolute top-full left-3 mt-2 bg-white dark:bg-zinc-700 text-gray-700 dark:text-zinc-250 text-xs rounded-md px-2 py-1.5 whitespace-nowrap leading-tight shadow-md border border-gray-200 dark:border-zinc-700 z-10"
          >
            아무 단어나 입력해보세요 ✍️
            <span className="absolute -top-1 left-4 w-2 h-2 bg-white dark:bg-zinc-700 border-l border-t border-gray-200 dark:border-zinc-700 rotate-45" />
          </button>
        )}
      </div>
    </form>
  );
};
