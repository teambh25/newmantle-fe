import type { RankTier } from "@/utils/rankTier";

// 순위 단계 색: 순위 밖·300위 밖은 회색, 100위 안부터 파랑.
// 100~299위를 회색으로 두면 300~999위 회색과 구분이 안 돼서 파랑을 100위부터 쓴다 (2026-12-14)
// 가장 옅은 색도 흰 바탕 대비 4.5:1 이상 (gray-500, blue-600부터)
// 다크: 회색은 가까울수록 밝게(zinc-400 → #babac1), 파랑은 가까울수록 진하게(blue-200 → 300 → 400 → 500)

export const TIER_TEXT: Record<RankTier, string> = {
  0: "text-gray-500 dark:text-zinc-400",
  5: "text-gray-600 dark:text-[#babac1]",
  4: "text-blue-600 dark:text-blue-200",
  3: "text-blue-700 dark:text-blue-300",
  2: "text-blue-800 dark:text-blue-400",
  1: "text-blue-900 dark:text-blue-500",
};

/**
 * 기록 표 굵기: 1~19위는 20~49위와 색 차이가 작아서(대비 1.19) 굵기로 구분한다.
 * 카드 제목·상단바는 단계 대신 새 최고일 때만 굵게: 상단바에서 방금 줄과 바로 아래 1~19위 줄이 연달아 굵으면 어색하다
 */
export const tierWeight = (tier: RankTier) => (tier === 1 ? "font-semibold" : "");
export const recordWeight = (isRecord: boolean) => (isRecord ? "font-semibold" : "font-normal");
