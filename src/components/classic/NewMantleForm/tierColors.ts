import type { RankTier } from "@/utils/rankTier";

// 순위 단계 색: 순위 밖 → 진한 회색까지, 100위 안부터 파랑.
// 가장 옅은 색도 흰 바탕 대비 4.5:1 이상 (gray-500부터, 2026-11-15). 파랑도 4.5:1 이상이 되게 600부터 (2026-12-13)
// 1~20위는 blue-700과 색 차이가 작아서 굵기로 한 번 더 구분한다
// 다크: 회색은 가까울수록 밝게(zinc-400 → #babac1 → zinc-300), 파랑은 가까울수록 진하게(blue-300 → 400 → 500) (docs/specs/dark-mode Dec-30, Dec-32)

export const TIER_TEXT: Record<RankTier, string> = {
  0: "text-gray-500 dark:text-zinc-400",
  5: "text-gray-600 dark:text-[#babac1]",
  4: "text-gray-700 dark:text-zinc-300",
  3: "text-blue-600 dark:text-blue-300",
  2: "text-blue-700 dark:text-blue-400",
  1: "text-blue-800 font-semibold dark:text-blue-500",
};
