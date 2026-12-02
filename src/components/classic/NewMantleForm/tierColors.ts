import type { RankTier } from "@/utils/rankTier";

// 순위 단계 색: 순위 밖 → 진한 회색까지, 100위 안부터 파랑 (docs/tasks/ui/word-list/rank-track.md 3).
// 가장 옅은 색도 흰 바탕 대비 4.5:1 이상 (gray-500부터, 2026-11-15)
// 다크: 가까울수록 밝아진다. 회색 zinc-400 → #babac1 → zinc-300, 파랑 blue-400 → 300 → 200 + 빛번짐 (docs/specs/dark-mode Dec-27)

export const TIER_TEXT: Record<RankTier, string> = {
  0: "text-gray-500 dark:text-zinc-400",
  5: "text-gray-600 dark:text-[#babac1]",
  4: "text-gray-700 dark:text-zinc-300",
  3: "text-blue-500 dark:text-blue-400",
  2: "text-blue-600 dark:text-blue-300",
  1: "text-blue-800 dark:text-blue-200 dark:[text-shadow:0_0_2px_rgba(191,219,254,0.7),0_0_8px_rgba(96,165,250,0.8),0_0_14px_rgba(59,130,246,0.5)]",
};
