// 화면 레벨: 메인 화면 설정 패널의 공유 링크 줄로 공유 텍스트에 링크를 넣고 제외
// 링크를 뺀 텍스트 내용은 src/utils/shareText.test.ts, 공유 경로는 Share.test.tsx에서 본다. 여기서는 설정 → 공유 연결과 기억만
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Home from "./page";
import RulePage from "./rule/page";
import { ANSWER } from "@/test/fakeGameServer";
import { amplitudeEvents } from "@/test/gameHarness";
import { input, submitWord, findResultDialog } from "@/test/formHarness";
import { asTouchDevice } from "@/test/device";
import { PROGRESS_VIEW_TOOLTIP_DONE_KEY } from "@/utils/progressViewTooltip";

// 메인 화면 헤더·설정 메뉴가 쓰는 Supabase (비로그인)
vi.mock("@/utils/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: null } }),
      signOut: async () => ({ error: null }),
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: () => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: null }) }) }),
    }),
  }),
}));

type User = ReturnType<typeof userEvent.setup>;

const shareGroup = () => screen.queryByRole("radiogroup", { name: "공유 링크" });

beforeEach(() => {
  // 첫 방문 모달·설정 안내 말풍선은 끝난 상태
  localStorage.setItem("newmantle_rule_modal_seen", "1");
  localStorage.setItem(PROGRESS_VIEW_TOOLTIP_DONE_KEY.classic, "1");
});

afterEach(() => {
  Reflect.deleteProperty(navigator, "share");
});

async function renderHome() {
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  const view = render(<Home />);
  await waitFor(() => expect(input()).toBeEnabled());
  return { user, ...view };
}

async function openShareGroup(user: User) {
  await user.click(screen.getByRole("button", { name: "설정" }));
  return within(shareGroup()!);
}

describe("설정 패널 공유 링크", () => {
  it("처음 들어오면 포함 → 제외를 고르고 정답 후 공유하기 → 링크 없는 텍스트가 넘어가고 Result Shared에 링크 포함 여부가 실림", async () => {
    asTouchDevice();
    const { user } = await renderHome();
    const group = await openShareGroup(user);
    expect(group.getByRole("radio", { name: "포함" })).toBeChecked();
    await user.click(group.getByRole("radio", { name: "제외" }));
    await user.click(screen.getByRole("button", { name: "설정" }));

    // user-event의 setup()이 navigator를 건드리므로 화면을 띄운 뒤 바꾼다
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    await submitWord(user, "가까운말", 150);
    await user.type(input(), `${ANSWER.word}{Enter}`);
    const result = await findResultDialog();
    await user.click(within(result).getByRole("button", { name: /텍스트로 공유/ }));

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share.mock.calls[0][0].text).not.toContain("http");
    await waitFor(() => expect(amplitudeEvents("Result Shared")).toEqual([expect.objectContaining({ link_included: false })]));
  });

  it("제외를 고름 → 새로고침 뒤 설정을 열면 제외가 선택돼 있음", async () => {
    const first = await renderHome();
    await first.user.click((await openShareGroup(first.user)).getByRole("radio", { name: "제외" }));
    first.unmount();

    const { user } = await renderHome();
    const group = await openShareGroup(user);
    expect(group.getByRole("radio", { name: "제외" })).toBeChecked();
  });
});
