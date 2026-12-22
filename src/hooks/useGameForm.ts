import { useState, useRef, useEffect, useCallback } from "react";

interface GameFormOptions {
  /** 요청 실패(tone "error")면 입력한 단어를 남겨 엔터만 다시 누르면 되게 하고, 글자를 치기 시작하면 오류를 푼다.
   *  없는 단어(tone "warning")는 비운다 (classic, docs/archive/ui/input/plan.md 3) */
  keepInputOnFailure?: boolean;
}

/** warning: 내 입력이 잘못됨(없는 단어), error: 요청 실패 (docs/archive/ui/input/plan.md 3) */
export type GameFormErrorTone = "warning" | "error";

export function useGameForm(
  submitAction: (word: string) => Promise<{ error?: string; tone?: GameFormErrorTone }>,
  { keepInputOnFailure = false }: GameFormOptions = {}
) {
  const [inputWord, setInputWord] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorTone, setErrorTone] = useState<GameFormErrorTone>("warning");

  const inputRef = useRef<HTMLInputElement>(null);
  const focusTimeoutRef = useRef<number | null>(null);
  const isInitialMount = useRef(true);

  const setFocusWithDebounce = useCallback(() => {
    if (focusTimeoutRef.current !== null) {
      clearTimeout(focusTimeoutRef.current);
    }
    focusTimeoutRef.current = window.setTimeout(() => {
      // 그 사이 사용자가 다른 입력칸(예: 결과 아래 피드백 칸)으로 옮겨 갔으면 뺏지 않는다
      const active = document.activeElement;
      const movedAway =
        active !== null && active !== document.body && active !== inputRef.current;
      if (inputRef.current && !movedAway) {
        inputRef.current.focus({ preventScroll: true });
      }
    }, 50);
  }, []);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    setFocusWithDebounce();
  }, [inputWord, setFocusWithDebounce]);

  useEffect(() => {
    return () => {
      if (focusTimeoutRef.current !== null) {
        clearTimeout(focusTimeoutRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitted = inputWord;
    const trimmedWord = submitted.trim();
    // 응답을 기다리는 중에는 입력칸을 막지 않고(막으면 iOS 키보드가 내려가고, 커서를 옮기면 iOS가 화면을 민다) 다시 내기만 막는다
    if (!trimmedWord || isLoading) return;

    // 바로 비워, 기다리는 동안 다음 단어를 새로 칠 수 있게 한다
    setInputWord("");
    setIsLoading(true);
    setIsError(false);
    setErrorMessage(null);

    const result = await submitAction(trimmedWord);

    let keepInput = false;
    if (result && result.error) {
      if (result.error !== "이미 제출한 단어입니다") {
        setIsError(true);
        setErrorMessage(result.error);
        const tone = result.tone ?? "warning";
        setErrorTone(tone);
        keepInput = keepInputOnFailure && tone === "error";
      }
    }

    // 실패한 단어는 되돌리되, 기다리는 동안 친 다음 단어가 있으면 그것을 둔다
    if (keepInput) setInputWord((current) => current || submitted);
    setIsLoading(false);
  };

  /** 다른 안내(힌트 실패 등)가 대신 뜰 때도 오류를 푼다 */
  const clearError = useCallback(() => {
    setIsError(false);
    setErrorMessage(null);
  }, []);

  /** 입력을 비운다 (excel 수식 입력줄 ✕) */
  const clearInput = useCallback(() => {
    setInputWord("");
    setIsError(false);
    setErrorMessage(null);
  }, []);

  /** Esc → 친 글자를 비운다. 한글 조합 중의 Esc는 조합 취소로 둔다 */
  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Escape" || e.nativeEvent.isComposing || !inputWord) return;
    clearInput();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputWord(e.target.value);
    if (keepInputOnFailure && isError) clearError();
  };

  return {
    inputWord,
    isLoading,
    isError,
    errorMessage,
    errorTone,
    inputRef,
    handleInputChange,
    handleInputKeyDown,
    handleSubmit,
    clearError,
    clearInput,
  };
}
