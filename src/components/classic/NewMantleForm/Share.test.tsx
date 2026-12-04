// 화면 레벨: 결과창 공유하기 → 공유 시트 / 클립보드로 공유 텍스트 하나 (docs/specs/share/plan.md 4, Dec-18, Dec-19)
// 텍스트 내용(흐름·요약)은 src/utils/shareText.test.ts에서 본다. 여기서는 전달 경로와 이벤트만
import { afterEach, describe, expect, it, vi } from "vitest";
import { waitFor, within } from "@testing-library/react";
import { amplitudeEvents } from "@/test/gameHarness";
import { ANSWER } from "@/test/fakeGameServer";
import { setup, submitWord, input, findResultDialog } from "@/test/formHarness";

function stubNavigator(key: "share" | "clipboard", value: unknown) {
  Object.defineProperty(navigator, key, { value, configurable: true });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "clipboard");
});

// user-event의 setup()이 navigator.clipboard를 자기 것으로 바꾸므로, 공유 시트·클립보드는 화면을 띄운 뒤 바꾼다
async function solveAndShare(stub: () => void) {
  const { user } = await setup();
  stub();
  await submitWord(user, "가까운말", 150);
  await user.type(input(), `${ANSWER.word}{Enter}`);
  const result = await findResultDialog();
  await user.click(within(result).getByRole("button", { name: /공유/ }));
}

describe("공유하기", () => {
  it("공유 시트가 있음, 정답 후 → 공유하기 → 공유 시트에 텍스트 하나만 넘어가고(링크는 텍스트 안), Result Shared가 native_share로 나감", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    await solveAndShare(() => stubNavigator("share", share));

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const data = share.mock.calls[0][0];
    expect(Object.keys(data)).toEqual(["text"]);
    expect(data.text).toContain(`${window.location.origin}/?`);
    expect(data.text).toContain("utm_content=brag");
    await waitFor(() => expect(amplitudeEvents("Result Shared")).toEqual([expect.objectContaining({ method: "native_share" })]));
  });

  it("공유 시트가 없음 → 공유하기 → 같은 텍스트가 클립보드에 복사되고 Result Shared가 text_copy로 나감", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    await solveAndShare(() => stubNavigator("clipboard", { writeText }));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const text = writeText.mock.calls[0][0] as string;
    expect(text).toContain("utm_content=brag");
    await waitFor(() => expect(amplitudeEvents("Result Shared")).toEqual([expect.objectContaining({ method: "text_copy" })]));
  });

  it("공유 시트가 실패(취소 아님) → 공유하기 → 같은 텍스트가 클립보드에 복사됨", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("blocked", "NotAllowedError"));
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubNavigator("share", share);
    await solveAndShare(() => stubNavigator("clipboard", { writeText }));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toBe(share.mock.calls[0][0].text);
  });
});
