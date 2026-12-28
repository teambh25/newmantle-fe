// 화면 레벨: 이미지로 공유 → 터치 기기는 공유 시트, 안 되면 이미지를 화면에. PC는 클립보드, 안 되면 파일로 저장
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import * as Sentry from "@sentry/nextjs";
import { amplitudeEvents } from "@/test/gameHarness";
import { ANSWER } from "@/test/fakeGameServer";
import { findResultDialog, input, setup, submitWord } from "@/test/formHarness";
import { asTouchDevice } from "@/test/device";
import { fakeCanvas } from "@/test/canvas";

const stubNavigator = (props: Record<string, unknown>) =>
  Object.entries(props).forEach(([key, value]) => Object.defineProperty(navigator, key, { value, configurable: true }));

let saved: string[];
beforeEach(() => {
  saved = [];
  vi.stubGlobal("ClipboardItem", class { constructor(readonly items: Record<string, Promise<Blob>>) {} });
  URL.createObjectURL = () => "blob:test";
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    saved.push(this.download);
  });
});
afterEach(() => {
  ["share", "canShare", "clipboard"].forEach((key) => Reflect.deleteProperty(navigator, key));
  vi.restoreAllMocks();
});

/** 맞힌 뒤 이미지로 공유. user-event가 navigator.clipboard를 바꾸므로 화면을 띄운 뒤 바꾼다 */
async function shareImage(props: Record<string, unknown>) {
  const { user } = await setup();
  stubNavigator(props);
  await submitWord(user, "가까운말", 150);
  await user.type(input(), `${ANSWER.word}{Enter}`);
  await user.click(within(await findResultDialog()).getByRole("button", { name: /이미지/ }));
}
const sharedEvents = () => amplitudeEvents("Result Shared");

describe("이미지로 공유", () => {
  it("터치 기기, 파일 공유 가능 → 공유 시트에 이미지 하나만 넘어간다. 그림에 정답·설명·입력한 단어가 없다", async () => {
    asTouchDevice();
    const { texts } = fakeCanvas();
    const share = vi.fn().mockResolvedValue(undefined);
    await shareImage({ share, canShare: () => true });

    await waitFor(() => expect(sharedEvents()).toEqual([expect.objectContaining({ format: "image", method: "native_share" })]));
    const data = share.mock.calls[0][0];
    expect(Object.keys(data)).toEqual(["files"]);
    expect(data.files).toHaveLength(1);
    expect(data.files[0].type).toBe("image/png");

    const drawn = texts.join("\n");
    expect(drawn).toContain("newmantle.kr");
    // 곡선 끝의 "정답"은 정답 단어가 아니라 표시라서, 가짜 서버의 정답 단어와 겹치는 그 한 칸만 뺀다
    expect(texts.filter((t) => t === ANSWER.word)).toHaveLength(1);
    for (const secret of [ANSWER.description, ANSWER.tag, "가까운말"]) expect(drawn).not.toContain(secret);
  });

  it("PC → 공유 시트를 부르지 않고 이미지가 클립보드에 복사된다", async () => {
    fakeCanvas();
    const share = vi.fn();
    const write = vi.fn().mockResolvedValue(undefined);
    await shareImage({ share, canShare: () => true, clipboard: { write } });

    await waitFor(() => expect(sharedEvents()).toEqual([expect.objectContaining({ format: "image", method: "image_copy" })]));
    expect(share).not.toHaveBeenCalled();
    expect(Object.keys(write.mock.calls[0][0][0].items)).toEqual(["image/png"]);
    expect(saved).toEqual([]);
  });

  it("터치 기기에서 공유 시트를 취소 → 복사도 저장도 하지 않는다", async () => {
    asTouchDevice();
    fakeCanvas();
    const share = vi.fn().mockRejectedValue(new DOMException("cancel", "AbortError"));
    const write = vi.fn().mockResolvedValue(undefined);
    await shareImage({ share, canShare: () => true, clipboard: { write } });

    await waitFor(() => expect(share).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(write).not.toHaveBeenCalled();
    expect(saved).toEqual([]);
    expect(sharedEvents()).toEqual([]);
  });

  // 카카오톡 인앱 브라우저: 파일 저장이 막혀도 오류가 나지 않아 저장했다고 잘못 알리게 된다
  it.each([
    ["공유 시트가 없음", () => ({})],
    ["공유 시트가 파일을 받지 않음", () => ({ share: vi.fn(), canShare: () => false })],
    ["공유 시트가 실패함", () => ({ share: vi.fn().mockRejectedValue(new DOMException("denied", "NotAllowedError")), canShare: () => true })],
  ])("터치 기기, %s → 이미지가 화면에 뜨고, 복사도 저장도 하지 않는다", async (_, nav) => {
    asTouchDevice();
    fakeCanvas();
    const write = vi.fn().mockResolvedValue(undefined);
    await shareImage({ ...nav(), clipboard: { write } });

    expect((await screen.findByRole("img", { name: /공유 이미지/ })).getAttribute("src")).toMatch(/^data:image\/png/);
    expect(write).not.toHaveBeenCalled();
    expect(saved).toEqual([]);
    expect(sharedEvents()).toEqual([expect.objectContaining({ format: "image", method: "image_view" })]);
  });

  it("PC, 클립보드를 쓸 수 없음 → 이미지가 파일로 저장된다", async () => {
    fakeCanvas();
    await shareImage({ clipboard: undefined });

    await waitFor(() => expect(saved).toEqual([expect.stringMatching(/\.png$/)]));
    expect(sharedEvents()).toEqual([expect.objectContaining({ format: "image", method: "image_save" })]);
  });

  it("이미지 만들기 실패 → 공유로 세지 않고 Sentry에 공유 오류로 남는다", async () => {
    fakeCanvas({ fail: true });
    // 실제 클립보드처럼 이미지가 만들어지지 않으면 실패한다
    const write = vi.fn(async (items: { items: Record<string, Promise<Blob>> }[]) => void (await items[0].items["image/png"]));
    await shareImage({ clipboard: { write } });

    await waitFor(() => expect(vi.mocked(Sentry.captureException).mock.calls).toHaveLength(1));
    const [error, context] = vi.mocked(Sentry.captureException).mock.calls[0];
    expect(error).toMatchObject({ name: "ShareError" });
    expect(context).toMatchObject({ tags: { feature: "share" } });
    expect(sharedEvents()).toEqual([]);
    expect(saved).toEqual([]);
  });
});
