/** 상단바 아이콘 버튼 모양. 지금 페이지 버튼은 강조 (docs/specs/dark-mode Dec-13) */
const HEADER_ICON_BASE =
  "w-8 h-8 flex items-center justify-center rounded-full transition-all hover:text-blue-600 hover:bg-blue-50 dark:hover:text-blue-400 dark:hover:bg-blue-950";

export const headerIconClass = (current: boolean) =>
  `${HEADER_ICON_BASE} ${current ? "text-blue-600 bg-blue-50 dark:text-blue-400 dark:bg-blue-950" : "text-gray-400 dark:text-zinc-400"}`;
