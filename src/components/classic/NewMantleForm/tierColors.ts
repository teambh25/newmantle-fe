import type { RankTier } from "@/utils/rankTier";

// 순위 단계 색: 순위 밖·300위 밖은 회색, 100위 안부터 파랑.
// 100~299위를 회색으로 두면 300~999위 회색과 구분이 안 돼서 파랑을 100위부터 쓴다 (2026-12-14)
// 가장 옅은 색도 흰 바탕 대비 4.5:1 이상 (gray-500, blue-600부터)
// 다크: 300위 밖 회색은 어둡게 물러나고, 위로 갈수록 파랑의 채도가 올라가 20위 안만 쨍한 파랑이 된다.
// 1단계를 더 밝히면 눈부셔서 밝기 대신 진한 파랑 + 굵기로 띄운다.
// 순위 밖은 뒤로 물러나게 카드 바탕 대비 4.5:1보다 낮춘다(3.2:1)

export const TIER_TEXT: Record<RankTier, string> = {
  0: "text-gray-500 dark:text-[#686d78]",
  5: "text-gray-600 dark:text-[#7d838f]",
  4: "text-blue-600 dark:text-[#899db7]",
  3: "text-blue-700 dark:text-[#83aadd]",
  2: "text-blue-800 dark:text-blue-400",
  1: "text-blue-900 dark:text-blue-500",
};

// 게이지 채움: 최고 순위 단계의 글자색과 같은 색 한 가지. 바 색이 위쪽 순위 글자와 맞물리고, 가까워질수록 진해진다
export const TIER_FILL: Record<RankTier, string> = {
  0: "bg-gray-500 dark:bg-[#686d78]",
  5: "bg-gray-600 dark:bg-[#7d838f]",
  4: "bg-blue-600 dark:bg-[#899db7]",
  3: "bg-blue-700 dark:bg-[#83aadd]",
  2: "bg-blue-800 dark:bg-blue-400",
  1: "bg-blue-900 dark:bg-blue-500",
};

// 기록 표·상단바 굵기: 1~19위는 20~49위와 색 차이가 작아서(대비 1.19) 굵기로 구분한다.
// 카드 제목은 이걸 쓰지 않고 늘 굵다 (화면에서 가장 눈에 띄는 순위)
export const tierWeight = (tier: RankTier) => (tier === 1 ? "font-semibold" : "");
