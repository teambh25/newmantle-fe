/** 상단바 아이콘 버튼 모양. 마우스를 올리면 회색 원, 지금 페이지는 원 없이 파란 아이콘만: 파랑은 지금 페이지 표시에만 상시로 쓴다 */
const HEADER_ICON_BASE =
  "w-8 h-8 flex items-center justify-center rounded-full transition-all hover:text-brand hover:bg-gray-100 dark:hover:bg-zinc-800";

export const headerIconClass = (current: boolean) =>
  `${HEADER_ICON_BASE} ${current ? "text-brand" : "text-gray-400 dark:text-zinc-450"}`;
