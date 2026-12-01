import type { RankTier } from "@/utils/rankTier";

// 순위 단계 색: 순위 밖 → 진한 회색까지, 100위 안부터 파랑 (docs/tasks/ui/word-list/rank-track.md 3).
// 가장 옅은 색도 흰 바탕 대비 4.5:1 이상 (gray-500부터, 2026-11-15)
// 다크: 어두운 바탕에서는 밝을수록 강하다. gray-300부터 (docs/specs/dark-mode Dec-7, Dec-20)

export const TIER_TEXT: Record<RankTier, string> = {
  0: "text-gray-500 dark:text-gray-300",
  5: "text-gray-600 dark:text-gray-200",
  4: "text-gray-700 dark:text-gray-100",
  3: "text-blue-500 dark:text-blue-400",
  2: "text-blue-600 dark:text-blue-300",
  1: "text-blue-800 dark:text-blue-200",
};
