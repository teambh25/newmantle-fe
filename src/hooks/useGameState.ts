import { useState, useRef, useEffect, useMemo } from "react";
import {
  submitWord as apiSubmitWord,
  SubmittedWord,
  getHint,
  getRecentAnswer,
} from "@/utils/api";
import { useToast } from "@/components/ui/use-toast";
import { logEvent } from "@/utils/amplitude";
import {
  getEndedBy,
  isFirstNormalHint,
  PAGE_VISIT_LOGGED_KEY,
  POST_GAME_SUBMITTED_LOGGED_KEY,
  shouldLogPageVisit,
  shouldLogPostGameSubmission,
  shouldLogWordSubmitted,
  WORD_SUBMITTED_LOGGED_KEY,
} from "@/utils/analytics";
import { triggerConfetti } from "@/utils/confetti";
import { markStatsChanged } from "@/utils/statsCache";
import { getKSTDateString, toLegacyDateString } from "@/utils/date";
import { compareByRank, getNextHintRank, getTopRank, isHintDisabled } from "@/utils/gameRules";

const STORAGE_KEY = "newmantle_game_data";

function findWordIndex(words: SubmittedWord[], word: string): number {
  const target = word.toLowerCase();
  return words.findIndex((w) => w.word.toLowerCase() === target);
}

/** 방금 입력 칸에 보일 단어와, 그 단어를 다시 냈는지 */
export interface LatestEntry {
  word: string;
  repeat: boolean;
}

const isLatestEntry = (v: unknown): v is LatestEntry =>
  typeof v === "object" && v !== null && typeof (v as LatestEntry).word === "string" && typeof (v as LatestEntry).repeat === "boolean";

/** 공유 흐름 한 칸: 새 단어 제출의 순위(순위 밖 -1), 정답 제출, 일반 힌트 순위, 초성 힌트 */
export type ShareFlowEntry = number | "answer" | { hint: number } | "consonant";

export interface GameData {
  submittedWords: SubmittedWord[];
  attempts: number;
  solvedAttempts: number | null;
  gameCompleted: boolean;
  lastPlayedDate: string;
  hintUsed: number;
  givenUp: boolean;
  initialConsonantHintUsed: boolean;
  // 그날 첫 행동(단어 제출·일반 힌트·초성 힌트 성공) 시각, ms. 새로고침해도 유지된다.
  firstActionAt: number | null;
  // 정답을 맞히거나 포기한 시각, ms. null = 끝나기 전이거나 이 필드가 생기기 전에 끝난 게임
  endedAt: number | null;
  // 공유 스파크라인의 재료이자 기록 표 기록순의 순서(gameRules chronological). 정답(포기) 전까지 쌓는다. null = 이 필드가 생기기 전에 시작한 게임이라 흐름을 모름
  shareFlow: ShareFlowEntry[] | null;
  // 방금 입력 칸. 항목이 생기거나 단어를 다시 낼 때마다 쓴다. null = 이 필드가 생기기 전에 시작한 게임이라 목록 맨 앞 항목을 보여 준다
  latest: LatestEntry | null;
}

function createEmptyGameState(): GameData {
  return {
    submittedWords: [],
    attempts: 0,
    solvedAttempts: null,
    gameCompleted: false,
    // 퀴즈 날짜(KST)와 같은 기준으로 저장해야 해외 접속 시에도 올바른 날에 리셋된다.
    lastPlayedDate: getKSTDateString(),
    hintUsed: 0,
    givenUp: false,
    initialConsonantHintUsed: false,
    firstActionAt: null,
    endedAt: null,
    shareFlow: [],
    latest: null,
  };
}

/** 흐름 기록을 모르는 게임(null)이면 쌓지 않는다 */
function appendShareFlow(flow: ShareFlowEntry[] | null, entry: ShareFlowEntry): ShareFlowEntry[] | null {
  return flow ? [...flow, entry] : null;
}

// 저장된 기록을 읽는다. 저장소 차단·깨진 JSON·형식이 다른 값이면 null.
// 렌더링 중(useState 초기화)에 실행되므로 여기서 예외가 나면 게임 화면이 뜨지 않는다.
function readStoredGame(): Partial<GameData> | null {
  try {
    const storedData = localStorage.getItem(STORAGE_KEY);
    if (!storedData) return null;
    const parsed: unknown = JSON.parse(storedData);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !Array.isArray((parsed as Partial<GameData>).submittedWords)
    ) {
      return null;
    }
    return parsed as Partial<GameData>;
  } catch {
    return null;
  }
}

function getInitialGameState(): GameData {
  if (typeof window === "undefined") {
    return createEmptyGameState();
  }

  const storedData = readStoredGame();
  if (storedData) {
    const today = getKSTDateString();
    // 구버전 기록에 없는 필드는 기본값으로 채운다. 흐름은 처음부터 쌓지 않았으면 알 수 없으므로 null
    const restored = {
      ...createEmptyGameState(),
      ...storedData,
      shareFlow: Array.isArray(storedData.shareFlow) ? storedData.shareFlow : null,
      latest: isLatestEntry(storedData.latest) ? storedData.latest : null,
    };
    if (storedData.lastPlayedDate === today) {
      return restored;
    }
    // 이전 버전은 lastPlayedDate를 로컬 toDateString()으로 저장했다.
    // 배포 당일 진행 중이던 기록이 날아가지 않도록 한 번만 새 형식으로 이어받는다.
    // 이전 버전은 퀴즈 날짜도 로컬 날짜였으므로 저장된 날짜 = 그 기록의 퀴즈 날짜.
    // 기기 로컬 오늘이 아니라 KST 오늘과 비교해야 다른 날짜 퀴즈의 기록을 이어받지 않는다.
    if (storedData.lastPlayedDate === toLegacyDateString(today)) {
      return { ...restored, lastPlayedDate: today };
    }
  }

  return createEmptyGameState();
}

/** 실패한 요청 종류. 안내 문구에 어떤 기능이 실패했는지 적는 데 쓴다 */
export type GameRequestKind = "hint" | "consonantHint" | "giveUp";

interface GameStateOptions {
  /** 힌트·초성 힌트·포기 요청이 실패하면 토스트 대신 부른다 (classic: 입력창 아래 안내, docs/archive/ui/input/plan.md 3) */
  onRequestError?: (kind: GameRequestKind) => void;
}


// 테마·진행 상황 보기는 이벤트 속성이 아니라 사용자 속성으로 본다 (docs/specs/amplitude-migration Dec-29)
export function useGameState(gameDate: string, { onRequestError }: GameStateOptions = {}) {
  const [gameState, setGameState] = useState<GameData>(getInitialGameState);
  const { toast } = useToast();

  const notifyRequestError = (kind: GameRequestKind, fallbackToast: { title: string; description: string }) => {
    if (onRequestError) onRequestError(kind);
    else toast({ ...fallbackToast, variant: "destructive" });
  };

  // 요청 중 잠금 (D-2). ref는 같은 틱 안의 연속 호출을 막고, state는 버튼 비활성에 쓴다.
  // 초성 힌트와 포기는 같은 버튼이므로 하나의 잠금을 공유한다.
  const hintPendingRef = useRef(false);
  const giveUpPendingRef = useRef(false);
  const [hintPending, setHintPending] = useState(false);
  const [giveUpPending, setGiveUpPending] = useState(false);

  useEffect(() => {
    // useGameDate는 ""로 시작해 마운트 후 날짜를 채운다. 빈 값일 때 기록하면 두 번 기록된다.
    // 퀴즈 날짜당 1회. 새로고침·테마 전환(게임 화면 재마운트)에도 다시 보내지 않는다 (docs/rules/amplitude.md 2장)
    if (!shouldLogPageVisit(gameDate, () => localStorage.getItem(PAGE_VISIT_LOGGED_KEY))) return;
    logEvent("Game Page Visited", { quiz_date: gameDate });
    try {
      localStorage.setItem(PAGE_VISIT_LOGGED_KEY, gameDate);
    } catch {
      // 저장하지 못하면 다음 방문에 다시 보낸다 (Dec-10)
    }
  }, [gameDate]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
    } catch {
      // 저장소 차단·용량 초과. 저장만 못 할 뿐 게임은 계속 진행한다.
    }
  }, [gameState]);

  const sortedWords = useMemo(() => {
    if (gameState.submittedWords.length <= 1) return gameState.submittedWords;
    const [firstWord, ...restWords] = gameState.submittedWords;
    const sortedRestWords = restWords.sort(compareByRank);
    return [firstWord, ...sortedRestWords];
  }, [gameState.submittedWords]);

  const hintDisabled = useMemo(
    () => isHintDisabled(getTopRank(gameState.submittedWords)),
    [gameState.submittedWords]
  );

  const correctAttempts = useMemo(() => {
    const correctWord = gameState.submittedWords.find((word) => word.correct);
    return correctWord?.attempt ?? gameState.attempts;
  }, [gameState.submittedWords, gameState.attempts]);

  /**
   * 서버가 판정한 제출(순위·정답·없는 단어)을 그날 1회 기록한다. 오류와 재입력은 여기까지 오지 않는다 (Dec-44)
   * 게임 중이면 `Word Submitted`, 끝난 뒤면 `Post Game Word Submitted`. 둘은 함께 나가지 않는다 (Dec-43, Dec-46)
   */
  const logSubmission = (result: "accepted" | "unknown_word") => {
    const logOnce = (key: string, send: () => void) => {
      send();
      try {
        localStorage.setItem(key, gameDate);
      } catch {
        // 저장하지 못하면 다음 제출에 다시 보낼 수 있다 (Dec-10)
      }
    };
    const readLogged = (key: string) => () => localStorage.getItem(key);

    if (shouldLogWordSubmitted(gameState, gameDate, readLogged(WORD_SUBMITTED_LOGGED_KEY))) {
      logOnce(WORD_SUBMITTED_LOGGED_KEY, () => logEvent("Word Submitted", { quiz_date: gameDate, result }));
    } else if (shouldLogPostGameSubmission(gameState, gameDate, readLogged(POST_GAME_SUBMITTED_LOGGED_KEY))) {
      logOnce(POST_GAME_SUBMITTED_LOGGED_KEY, () =>
        logEvent("Post Game Word Submitted", { quiz_date: gameDate, ended_by: getEndedBy(gameState) })
      );
    }
  };

  /**
   * 제출 결과. 실패면 error(안내 문구)와 함께 reason으로 종류를 알려 준다.
   * duplicate: 이미 제출한 단어, unknownWord: 게임 단어 목록에 없음(404), failed: 그 밖의 실패(서버·네트워크·날짜)
   * solved: 이 제출로 게임이 처음 끝남 (정답). 결과창 자동 표시 기준 (docs/archive/ui/result-box/plan.md 요구사항 1)
   */
  const submitWordAction = async (
    word: string
  ): Promise<{ error?: string; reason?: "duplicate" | "unknownWord" | "failed"; solved?: boolean }> => {
    try {
      // 저장 순서는 옮기지 않는다(저장 순서가 곧 시간 순서). 방금 입력 칸만 이 단어로
      if (findWordIndex(gameState.submittedWords, word) !== -1) {
        setGameState((prev) => {
          const index = findWordIndex(prev.submittedWords, word);
          if (index === -1) return prev;
          return { ...prev, latest: { word: prev.submittedWords[index].word, repeat: true } };
        });
        return { error: "이미 제출한 단어입니다", reason: "duplicate" };
      }

      const newWord = await apiSubmitWord(
        word,
        gameState.attempts + 1,
        gameDate
      );

      const now = Date.now();

      logSubmission("accepted");

      setGameState((prev) => {
        const isCorrect = newWord.correct;
        const alreadyCompleted = prev.gameCompleted || prev.givenUp;
        const newSolvedAttempts = alreadyCompleted
          ? prev.solvedAttempts
          : (isCorrect ? prev.attempts + 1 : null);

        // 흐름에는 끝나기 전 제출만. 이미 낸 단어는 위에서 걸러져 여기 오지 않는다
        const flowEntry: ShareFlowEntry = isCorrect ? "answer" : newWord.rank;

        return {
          ...prev,
          submittedWords: [newWord, ...prev.submittedWords],
          latest: { word: newWord.word, repeat: false },
          shareFlow: alreadyCompleted ? prev.shareFlow : appendShareFlow(prev.shareFlow, flowEntry),
          attempts: prev.attempts + 1,
          gameCompleted: prev.gameCompleted || isCorrect,
          solvedAttempts: newSolvedAttempts,
          firstActionAt: prev.firstActionAt ?? now,
          endedAt: isCorrect && !alreadyCompleted ? now : prev.endedAt,
        };
      });

      // 축하 멘트는 결과창에 있으므로 토스트는 띄우지 않는다 (docs/archive/ui/result-box/plan.md)
      if (newWord.correct) {
        logEvent("Game Completed", {
          quiz_date: gameDate,
          attempts: gameState.attempts + 1,
          // 첫 행동부터 정답까지 실제 경과 시간. 첫 행동이 곧 정답이면 0
          time_to_solve: (now - (gameState.firstActionAt ?? now)) / 1000,
          hint_count: gameState.hintUsed,
          initial_consonant_hint_used: gameState.initialConsonantHintUsed,
        });
        if (!gameState.givenUp) {
          triggerConfetti();
        }
      }

      // 이미 끝난 게임(정답 후·포기 후)의 추가 제출은 solved가 아니다
      const solved = newWord.correct && !gameState.gameCompleted && !gameState.givenUp;
      if (solved) markStatsChanged();
      return solved ? { solved } : {}; // success
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === "Invalid guess request") {
          // 없는 단어도 서버가 판정한 제출이다 (Dec-44)
          logSubmission("unknown_word");
          return { error: "없는 단어입니다", reason: "unknownWord" };
        } else if (error.message === "Invalid date format") {
          return { error: "잘못된 날짜 형식입니다", reason: "failed" };
        }
      }
      return { error: "오류가 발생했습니다", reason: "failed" };
    }
  };

  const requestHint = async () => {
    if (hintDisabled || hintPendingRef.current) return;

    // 힌트는 항상 현재 최고 순위보다 높게 주므로, 받은 힌트 단어도 다음 기준이 된다 (A-7).
    const topRank = getTopRank(gameState.submittedWords);
    const hintRank = getNextHintRank(topRank);

    hintPendingRef.current = true;
    setHintPending(true);
    try {
      const hintResponse = await getHint(gameDate, hintRank);
      const newHintWord: SubmittedWord = {
        word: hintResponse.hint,
        similarity: hintResponse.score,
        rank: hintRank,
        attempt: -1,
        correct: false,
      };

      setGameState((prev) => ({
        ...prev,
        submittedWords: [newHintWord, ...prev.submittedWords],
        latest: { word: newHintWord.word, repeat: false },
        shareFlow: appendShareFlow(prev.shareFlow, { hint: hintRank }),
        hintUsed: prev.hintUsed + 1,
        firstActionAt: prev.firstActionAt ?? Date.now(),
      }));

      // 그날 첫 일반 힌트만 (Dec-4)
      if (isFirstNormalHint(gameState)) {
        logEvent("Hint Requested", {
          quiz_date: gameDate,
          attempts: gameState.attempts,
          requested_rank: hintRank,
          top_rank: topRank,
        });
      }
    } catch (error) {
      console.error("힌트 요청 중 오류 발생:", error);
      notifyRequestError("hint", {
        title: "힌트 요청 실패",
        description: "힌트를 가져오는 중 오류가 발생했습니다. 다시 시도해주세요.",
      });
    } finally {
      hintPendingRef.current = false;
      setHintPending(false);
    }
  };

  const requestInitialConsonantHint = async () => {
    // 하루 1회 (B-5). 포기와 잠금을 공유한다 (D-2).
    if (gameState.initialConsonantHintUsed || giveUpPendingRef.current) return;

    giveUpPendingRef.current = true;
    setGiveUpPending(true);
    try {
      const hintResponse = await getHint(gameDate, 0);
      const newHintWord: SubmittedWord = {
        word: hintResponse.hint,
        similarity: hintResponse.score,
        rank: 0,
        attempt: -1,
        correct: false,
      };

      setGameState((prev) => ({
        ...prev,
        submittedWords: [newHintWord, ...prev.submittedWords],
        latest: { word: newHintWord.word, repeat: false },
        shareFlow: appendShareFlow(prev.shareFlow, "consonant"),
        initialConsonantHintUsed: true,
        firstActionAt: prev.firstActionAt ?? Date.now(),
      }));

      logEvent("Initial Consonant Hint Requested", {
        quiz_date: gameDate,
        attempts: gameState.attempts,
        top_rank: getTopRank(gameState.submittedWords),
      });
    } catch (error) {
      console.error("초성 힌트 요청 중 오류 발생:", error);
      notifyRequestError("consonantHint", {
        title: "초성 힌트 요청 실패",
        description: "초성 힌트를 가져오는 중 오류가 발생했습니다. 다시 시도해주세요.",
      });
    } finally {
      giveUpPendingRef.current = false;
      setGiveUpPending(false);
    }
  };

  /** 포기. 정답을 받아 포기 처리했으면 true (결과창 자동 표시 기준) */
  const giveUp = async (): Promise<boolean> => {
    if (gameState.gameCompleted || gameState.givenUp || giveUpPendingRef.current) {
      return false;
    }

    giveUpPendingRef.current = true;
    setGiveUpPending(true);
    try {
      const answerData = await getRecentAnswer(gameDate);
      const now = Date.now();
      setGameState((prev) => {
        const currentAttempts = prev.attempts;
        return {
          ...prev,
          submittedWords: [
            {
              word: answerData.word,
              similarity: 100,
              rank: 0,
              // 포기는 입력이 아니므로 +1 하지 않는다 (C-4).
              attempt: currentAttempts,
              correct: true,
              answer: answerData,
            },
            ...prev.submittedWords,
          ],
          latest: { word: answerData.word, repeat: false },
          gameCompleted: true,
          givenUp: true,
          solvedAttempts: prev.solvedAttempts ?? currentAttempts,
          endedAt: now,
        };
      });
      markStatsChanged();
      logEvent("Game Given Up", {
        quiz_date: gameDate,
        attempts: gameState.attempts,
        // 첫 행동부터 포기까지. 아무것도 하지 않고 포기하면 0
        time_to_give_up: (now - (gameState.firstActionAt ?? now)) / 1000,
        hint_count: gameState.hintUsed,
        initial_consonant_hint_used: gameState.initialConsonantHintUsed,
      });
      return true;
    } catch (error) {
      console.error("정답 가져오기 실패:", error);
      notifyRequestError("giveUp", {
        title: "정답 가져오기 실패",
        description: "정답을 가져오는 중 오류가 발생했습니다. 다시 시도해주세요.",
      });
      return false;
    } finally {
      giveUpPendingRef.current = false;
      setGiveUpPending(false);
    }
  };

  return {
    submittedWords: gameState.submittedWords,
    attempts: gameState.attempts,
    solvedAttempts: gameState.solvedAttempts,
    correctAttempts,
    gameCompleted: gameState.gameCompleted,
    sortedWords,
    submitWordAction,
    hintDisabled,
    requestHint,
    hintPending,
    hintUsed: gameState.hintUsed,
    givenUp: gameState.givenUp,
    giveUp,
    giveUpPending,
    initialConsonantHintUsed: gameState.initialConsonantHintUsed,
    requestInitialConsonantHint,
    shareFlow: gameState.shareFlow,
    latest: gameState.latest,
    firstActionAt: gameState.firstActionAt,
    endedAt: gameState.endedAt,
  };
}
