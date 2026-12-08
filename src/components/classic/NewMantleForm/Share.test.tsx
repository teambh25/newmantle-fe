// 화면 레벨: 결과창 공유하기 → 터치 기기는 공유 시트, PC는 클립보드로 공유 텍스트 하나, 링크 포함 설정, 예전 대결 링크 안내
// 텍스트 내용(헤드라인·스파크라인 등)은 src/utils/shareText.test.ts에서 본다. 여기서는 전달 경로·연결·이벤트만
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, screen, waitFor, within } from "@testing-library/react";
import { useToast } from "@/components/ui/use-toast";
import { amplitudeEvents, GAME_DATE } from "@/test/gameHarness";
import { ANSWER, gameServer } from "@/test/fakeGameServer";
import { setup, submitWord, input, findResultDialog } from "@/test/formHarness";
import { useTouchDevice } from "@/test/device";

// 회원 흐름만 로그인 세션을 준다. 나머지는 게스트
const auth = vi.hoisted(() => ({ session: null as null | { access_token: string; user: { id: string } } }));
vi.mock("@/utils/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: auth.session } }),
      getUser: async () => ({ data: { user: auth.session?.user ?? null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { nickname: "tester" }, error: null }) }) }) }),
  }),
}));

function stubNavigator(key: "share" | "clipboard", value: unknown) {
  Object.defineProperty(navigator, key, { value, configurable: true });
}

afterEach(() => {
  auth.session = null;
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "clipboard");
});

// user-event의 setup()이 navigator.clipboard를 자기 것으로 바꾸므로, 공유 시트·클립보드는 화면을 띄운 뒤 바꾼다
async function solve(stub: () => void) {
  const view = await setup();
  stub();
  await submitWord(view.user, "가까운말", 150);
  await view.user.type(input(), `${ANSWER.word}{Enter}`);
  const result = await findResultDialog();
  return { ...view, result };
}

const shareButton = (result: HTMLElement) => within(result).getByRole("button", { name: /공유/ });

describe("공유하기", () => {
  it("게스트, 터치 기기, 공유 시트가 있음, 정답 후 → 공유하기 → 공유 시트에 텍스트 하나만 넘어가고(링크는 텍스트 안), 연속 일수가 없고, Result Shared가 native_share로 나감", async () => {
    useTouchDevice();
    const share = vi.fn().mockResolvedValue(undefined);
    const { user, result } = await solve(() => stubNavigator("share", share));
    await user.click(shareButton(result));

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const data = share.mock.calls[0][0];
    expect(Object.keys(data)).toEqual(["text"]);
    expect(data.text).toContain(`${window.location.origin}/?`);
    expect(data.text).not.toMatch(/일 연속/);
    expect(gameServer.count("streak")).toBe(0);
    await waitFor(() =>
      expect(amplitudeEvents("Result Shared")).toEqual([expect.objectContaining({ method: "native_share", link_included: true })])
    );
  });

  it("PC, 공유 시트가 있음, 정답 후 → 공유하기 → 공유 시트를 부르지 않고 같은 텍스트가 클립보드에 복사되고 Result Shared가 text_copy로 나감", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    const { user, result } = await solve(() => {
      stubNavigator("share", share);
      stubNavigator("clipboard", { writeText });
    });
    await user.click(shareButton(result));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(share).not.toHaveBeenCalled();
    expect(writeText.mock.calls[0][0]).toContain("utm_content=brag");
    await waitFor(() =>
      expect(amplitudeEvents("Result Shared")).toEqual([expect.objectContaining({ method: "text_copy", link_included: true })])
    );
  });

  it("로그인 회원, 정답 후 연속 일수를 받음 → 공유하기 → 넘어간 텍스트에 연속 일수가 들어감", async () => {
    auth.session = { access_token: "test-token", user: { id: "user-1" } };
    gameServer.setStreak(12);
    useTouchDevice();
    const share = vi.fn().mockResolvedValue(undefined);
    const { user, result } = await solve(() => stubNavigator("share", share));
    expect(gameServer.count("streak")).toBe(1);
    await user.click(shareButton(result));

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share.mock.calls[0][0].text).toMatch(/12일 연속/);
  });

  it("터치 기기, 공유 시트가 없음 → 공유하기 → 같은 텍스트가 클립보드에 복사되고 Result Shared가 text_copy로 나감", async () => {
    useTouchDevice();
    const writeText = vi.fn().mockResolvedValue(undefined);
    const { user, result } = await solve(() => stubNavigator("clipboard", { writeText }));
    await user.click(shareButton(result));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain("utm_content=brag");
    await waitFor(() => expect(amplitudeEvents("Result Shared")).toEqual([expect.objectContaining({ method: "text_copy" })]));
  });

  it("터치 기기, 공유 시트가 실패(취소 아님) → 공유하기 → 같은 텍스트가 클립보드에 복사됨", async () => {
    useTouchDevice();
    const share = vi.fn().mockRejectedValue(new DOMException("blocked", "NotAllowedError"));
    const writeText = vi.fn().mockResolvedValue(undefined);
    const { user, result } = await solve(() => {
      stubNavigator("share", share);
      stubNavigator("clipboard", { writeText });
    });
    await user.click(shareButton(result));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toBe(share.mock.calls[0][0].text);
  });

  it("링크 포함 설정이 꺼져 있음 → 공유하기 → 링크 없는 텍스트가 넘어가고 Result Shared에 링크 포함 여부가 실림", async () => {
    // 설정창 개편 전이라 끄는 화면이 없다. 설정창이 생기면 그 화면에서 끄는 흐름으로 바꾼다
    localStorage.setItem("newmantle_share_include_link", "0");
    useTouchDevice();
    const share = vi.fn().mockResolvedValue(undefined);
    const { user, result } = await solve(() => stubNavigator("share", share));
    await user.click(shareButton(result));

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share.mock.calls[0][0].text).not.toContain("http");
    await waitFor(() => expect(amplitudeEvents("Result Shared")).toEqual([expect.objectContaining({ link_included: false })]));
  });
});

describe("예전 대결 링크", () => {
  const openToasts = () => {
    const h = renderHook(() => useToast());
    const open = h.result.current.toasts.filter((t) => t.open !== false);
    h.unmount();
    return open;
  };
  const dismissToasts = () => {
    const h = renderHook(() => useToast());
    act(() => h.result.current.dismiss());
    h.unmount();
  };

  // 배포 뒤 며칠이 지나 예전 링크가 더 들어오지 않으면 안내 코드와 함께 지운다
  it.each([
    ["오늘 날짜", () => GAME_DATE],
    ["다른 날짜", () => "2026-11-01"],
  ])("예전 대결 링크로 진입(%s) → 친구 기록 조회 요청이 없고, 안내가 뜨고, 주소에서 예전 파라미터만 지워지고 utm은 남음", async (_, date) => {
    dismissToasts();
    window.history.replaceState(
      null,
      "",
      `/?utm_source=newmantle&utm_medium=share&utm_campaign=game_completion&shared_attempts=10&game_date=${date()}&sharer_type=guest&sharer_id=00000000-0000-4000-8000-000000000009`
    );
    await setup();

    await waitFor(() => expect(window.location.search).toBe("?utm_source=newmantle&utm_medium=share&utm_campaign=game_completion"));
    expect(gameServer.count("sharer-stats")).toBe(0);
    expect(openToasts()).toHaveLength(1);
  });

  it("공유 링크(utm만)로 진입 → 안내가 없음", async () => {
    dismissToasts();
    window.history.replaceState(null, "", "/?utm_source=newmantle&utm_medium=share&utm_content=brag");
    await setup();

    expect(openToasts()).toHaveLength(0);
  });
});
