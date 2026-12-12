// 설정 안내 말풍선: 설정에서 보기 방식과 테마를 바꿀 수 있다고 알린다
import type { ProgressViewTheme } from "@/utils/progressView";

/**
 * 테마별 "다 봤음" 저장 키.
 * 표 머리줄 스위치를 가리키던 예전 말풍선(newmantle-progress-view-tooltip-done 등)을 끝낸 사람도
 * 자리가 바뀐 걸 알아야 해서 키를 새로 둔다
 */
export const PROGRESS_VIEW_TOOLTIP_DONE_KEY: Record<ProgressViewTheme, string> = {
  classic: "newmantle-settings-tooltip-done",
  excel: "newmantle-excel-settings-tooltip-done",
};

/**
 * 이 테마에서 말풍선을 띄울지. 보기 방식 저장값과 상관없이 이 테마에서 끝낸 적이 없으면 띄운다.
 * 저장소를 못 읽으면 끝낸 걸 기억할 수 없어 매번 뜨므로 띄우지 않는다
 */
export function shouldShowProgressViewTooltip(
  theme: ProgressViewTheme,
  storage: Pick<Storage, "getItem">
): boolean {
  try {
    return storage.getItem(PROGRESS_VIEW_TOOLTIP_DONE_KEY[theme]) === null;
  } catch {
    return false;
  }
}
