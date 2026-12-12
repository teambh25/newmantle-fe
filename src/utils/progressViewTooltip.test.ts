// 로직: 설정 안내 말풍선을 띄울지
import { describe, expect, it } from "vitest";
import { PROGRESS_VIEW_CONFIG } from "./progressView";
import { PROGRESS_VIEW_TOOLTIP_DONE_KEY, shouldShowProgressViewTooltip } from "./progressViewTooltip";

function storageWith(values: Record<string, string>): Pick<Storage, "getItem"> {
  return { getItem: (key) => values[key] ?? null };
}

const CLASSIC_VIEW = PROGRESS_VIEW_CONFIG.classic.storageKey;
/** 표 머리줄 스위치를 가리키던 예전 말풍선의 "다 봤음" 키 */
const OLD_CLASSIC_DONE = "newmantle-progress-view-tooltip-done";

describe("설정 안내 말풍선을 띄울지", () => {
  it("classic, 아무것도 저장되지 않음 → 띄움", () => {
    expect(shouldShowProgressViewTooltip("classic", storageWith({}))).toBe(true);
  });

  it("classic, classic 보기 방식 저장값이 있음(카드든 상단바든) → 띄움", () => {
    expect(shouldShowProgressViewTooltip("classic", storageWith({ [CLASSIC_VIEW]: "card" }))).toBe(true);
    expect(shouldShowProgressViewTooltip("classic", storageWith({ [CLASSIC_VIEW]: "bar" }))).toBe(true);
  });

  it("classic, 예전(스위치) 말풍선을 다 봤음 → 띄움", () => {
    expect(shouldShowProgressViewTooltip("classic", storageWith({ [OLD_CLASSIC_DONE]: "1" }))).toBe(true);
  });

  it("classic, 새 말풍선을 다 봤음 → 안 띄움", () => {
    expect(
      shouldShowProgressViewTooltip("classic", storageWith({ [PROGRESS_VIEW_TOOLTIP_DONE_KEY.classic]: "1" }))
    ).toBe(false);
  });

  it("excel, classic 새 말풍선을 다 봤음 → 띄움", () => {
    const storage = storageWith({ [PROGRESS_VIEW_TOOLTIP_DONE_KEY.classic]: "1" });
    expect(shouldShowProgressViewTooltip("excel", storage)).toBe(true);
  });

  it("excel, excel 새 말풍선을 다 봤음 → 안 띄움", () => {
    expect(
      shouldShowProgressViewTooltip("excel", storageWith({ [PROGRESS_VIEW_TOOLTIP_DONE_KEY.excel]: "1" }))
    ).toBe(false);
  });

  it("classic, 저장소를 읽을 수 없음 → 안 띄움", () => {
    const broken: Pick<Storage, "getItem"> = {
      getItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(shouldShowProgressViewTooltip("classic", broken)).toBe(false);
  });
});
