// 개발 전용: 화면 확인용 가짜 기록 (docs/archive/ui/dev-page/plan.md)
import type { SubmittedWord } from "@/utils/api";

const w = (word: string, rank: number, similarity: number | null, attempt: number): SubmittedWord => ({
  word,
  rank,
  similarity,
  attempt,
  correct: false,
});
const hint = (word: string, rank: number, similarity: number) => w(word, rank, similarity, -1);
const consonant = (): SubmittedWord => w("ㅅㄹ", 0, null, -1);

/** 모든 단계가 한 번씩 나오는 입력 단어 (attempt 순서와 무관하게 정렬됨) */
const spread: SubmittedWord[] = [
  w("책상", 612, 12.04, 1),
  w("바다", -1, 3.21, 2),
  w("사과", 288, 21.5, 3),
  w("구름", 999, 9.87, 4),
  w("의자", 301, 17.3, 5),
  w("기차", -1, 1.02, 6),
  w("우산", 150, 24.11, 7),
  w("하늘", 100, 28.4, 8),
  w("연필", 77, 30.92, 9),
  w("나무", 51, 33.0, 10),
  w("고양이", 50, 33.15, 11),
  w("바람", 45, 34.8, 12),
  w("강아지", 21, 39.6, 13),
  w("햇살", 20, 40.2, 14),
  w("꽃잎", 15, 42.77, 15),
  w("봄비", 3, 55.31, 16),
];
const hints = [hint("들판", 749, 11.2), hint("새싹", 24, 38.9)];

/** 시간 순(먼저 낸 것이 앞) [단어, 순위, 유사도] → 저장 순서(최근 것이 앞), 시도 번호는 차례대로 */
const played = (list: [string, number, number][]): SubmittedWord[] =>
  list.map(([word, rank, sim], i) => w(word, rank, sim, i + 1)).reverse();

export interface Scenario {
  id: string;
  label: string;
  words: SubmittedWord[];
  solved?: boolean;
  givenUp?: boolean;
}

/** words는 저장 순서(최근 것이 앞). 맨 앞이 "방금 입력" 줄 */
export const SCENARIOS: Scenario[] = [
  {
    id: "spread",
    label: "순위 골고루 (방금 입력 = 37위)",
    words: [w("햇볕", 37, 35.6, 17), ...hints, consonant(), ...[...spread].reverse()],
  },
  {
    id: "hint-latest",
    label: "방금 힌트 받음",
    words: [hint("새순", 20, 40.1), w("햇볕", 37, 35.6, 17), hints[0], consonant(), ...[...spread].reverse()],
  },
  {
    id: "consonant-latest",
    label: "방금 초성 받음",
    words: [consonant(), w("햇볕", 37, 35.6, 17), ...hints, ...[...spread].reverse()],
  },
  {
    id: "solved",
    label: "방금 정답",
    words: [{ ...w("소리", 0, 100, 18), correct: true }, w("햇볕", 37, 35.6, 17), ...hints, consonant(), ...[...spread].reverse()],
    solved: true,
  },
  {
    id: "gave-up",
    label: "포기함",
    // 포기하면 정답이 그때까지의 입력 수를 attempt로 맨 앞에 저장됨 (useGameState giveUp)
    words: [{ ...w("소리", 0, 100, 17), correct: true }, w("햇볕", 37, 35.6, 17), ...hints, consonant(), ...[...spread].reverse()],
    givenUp: true,
  },
  {
    id: "seven",
    label: "단어 7개 (더보기 버튼 없이 꽉 참)",
    words: [w("햇볕", 37, 35.6, 7), w("봄비", 3, 55.31, 6), w("바람", 45, 34.8, 5), w("나무", 51, 33.0, 4), w("우산", 150, 24.11, 3), w("의자", 301, 17.3, 2), w("책상", 612, 12.04, 1)],
  },
  {
    id: "top20",
    label: "1–20위 단어 많음 (방금 입력 = 7위)",
    words: played([
      ["책상", 612, 12.04], ["우산", 150, 24.11], ["바람", 45, 34.8], ["햇살", 20, 40.2], ["꽃잎", 15, 42.77],
      ["새벽", 18, 41.3], ["이슬", 12, 44.05], ["안개", 9, 47.6], ["봄비", 3, 55.31], ["소나기", 5, 51.2],
      ["장마", 11, 45.4], ["빗방울", 7, 49.9],
    ]),
  },
  {
    id: "far",
    label: "999–900위 단어 많음 (방금 입력 = 931위)",
    words: played([
      ["바다", -1, 3.21], ["기차", -1, 1.02], ["구름", 999, 9.87], ["연못", 987, 9.95], ["호수", 962, 10.12],
      ["강물", -1, 4.4], ["섬", 944, 10.3], ["파도", 918, 10.51], ["모래", 975, 10.0], ["갯벌", 902, 10.66],
      ["바위", 931, 10.4],
    ]),
  },
  {
    id: "mid",
    label: "100–50위 단어 많음 (방금 입력 = 64위)",
    words: played([
      ["책상", 612, 12.04], ["하늘", 100, 28.4], ["별빛", 96, 28.7], ["달빛", 88, 29.3], ["노을", 81, 29.9],
      ["연필", 77, 30.92], ["저녁", 92, 29.0], ["황혼", 70, 31.4], ["새벽녘", 58, 32.5], ["나무", 51, 33.0],
      ["어둠", 73, 31.1], ["그림자", 64, 31.8],
    ]),
  },
  {
    id: "tiers",
    label: "6단계 한 화면 (방금 입력 = 34위)",
    // 펼치지 않은 표 7줄에 순위 밖 · 301~999 · 101~300 · 51~100 · 21~50 · 1~20이 모두 보이게
    words: played([
      ["기차", -1, 1.02], ["책상", 612, 12.04], ["우산", 150, 24.11], ["나무", 72, 31.3], ["봄비", 3, 55.31],
      ["바람", 34, 35.1],
    ]),
  },
  {
    id: "few",
    label: "단어 3개 (접기 버튼 없음)",
    words: [w("봄비", 3, 55.31, 3), w("우산", 150, 24.11, 2), w("책상", 612, 12.04, 1)],
  },
];
