import type { RankTier } from "@/utils/rankTier";

// 순위 단계 색: 순위 밖·300위 밖은 회색, 100위 안부터 파랑.
// 100~299위를 회색으로 두면 300~999위 회색과 구분이 안 돼서 파랑을 100위부터 쓴다 (2026-12-14)
// 가장 옅은 색도 흰 바탕 대비 4.5:1 이상 (gray-500, blue-600부터)
// 다크: 순위 밖부터 1단계까지 밝기가 한 방향으로만 올라가고, 회색 → 회청색 → 파랑 → 하늘빛 파랑으로 색이 짙어진다.
// 중간 단계가 더 밝으면 흐름이 끊겨 보이고, 1단계를 본문 글자만큼 밝히면 눈부셔서 하늘빛 파랑에서 멈춘다.
// 가장 옅은 순위 밖도 카드 바탕 대비 4.5:1 이상

export const TIER_TEXT: Record<RankTier, string> = {
  0: "text-gray-500 dark:text-[#7f8591]",
  5: "text-gray-600 dark:text-[#8b93a1]",
  4: "text-blue-600 dark:text-[#7898c0]",
  3: "text-blue-700 dark:text-[#4d9bff]",
  2: "text-blue-800 dark:text-[#64b0ff]",
  1: "text-blue-900 dark:text-[#7cc4ff]",
};

// 기록 표·상단바 굵기: 1~19위는 20~49위와 색 차이가 작아서(대비 1.19) 굵기로 구분한다.
// 카드 제목은 이걸 쓰지 않고 늘 굵다 (화면에서 가장 눈에 띄는 순위)
export const tierWeight = (tier: RankTier) => (tier === 1 ? "font-semibold" : "");
