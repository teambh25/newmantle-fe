/** 상단바 아이콘 버튼 모양. 지금 페이지 버튼은 강조 */
const HEADER_ICON_BASE =
  "w-8 h-8 flex items-center justify-center rounded-full transition-all hover:text-brand hover:bg-blue-50 dark:hover:bg-blue-950";

export const headerIconClass = (current: boolean) =>
  `${HEADER_ICON_BASE} ${current ? "text-brand bg-blue-50 dark:bg-blue-950" : "text-gray-400 dark:text-zinc-450"}`;
