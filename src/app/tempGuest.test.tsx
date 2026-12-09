// 메인 화면: 로그인 확인이 멈춰 게스트로 계속을 고르면 맨 위에 임시 게스트 띠가 보이고, 멈췄던 단어가 게스트로 간다
import { expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Home from "./page";
import { gameServer } from "@/test/fakeGameServer";
import { PROGRESS_VIEW_TOOLTIP_DONE_KEY } from "@/utils/progressViewTooltip";

vi.mock("@/utils/supabase/client", () => ({
  createClient: () => ({
    auth: {
      // 장애 중이라 세션 확인이 끝나지 않는다. 헤더는 로그인 전처럼 보인다
      getSession: () => new Promise(() => {}),
      getUser: async () => ({ data: { user: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
  }),
}));

const tempGuestNotice = () => screen.queryByRole("status", { name: "임시 게스트" });

it("세션이 저장된 회원, 로그인 확인이 멈춤 → 단어 제출 후 게스트로 계속 → 맨 위에 임시 게스트 띠가 보이고 단어가 게스트로 간다", async () => {
  vi.useRealTimers();
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"],
    shouldAdvanceTime: true,
  });
  document.cookie = "sb-test-auth-token=base64-session; path=/";
  localStorage.setItem("newmantle_rule_modal_seen", "1");
  localStorage.setItem(PROGRESS_VIEW_TOOLTIP_DONE_KEY.classic, "1");
  const user = userEvent.setup({ pointerEventsCheck: 0, advanceTimers: vi.advanceTimersByTime });
  render(<Home />);
  const input = await screen.findByRole("textbox");
  await waitFor(() => expect(input).toBeEnabled());
  expect(tempGuestNotice()).not.toBeInTheDocument();

  await user.type(input, "사과");
  await user.click(screen.getByRole("button", { name: /제출/ }));
  await act(() => vi.advanceTimersByTimeAsync(5000));
  const dialog = await screen.findByRole("alertdialog");
  await user.click(within(dialog).getByRole("button", { name: /게스트/ }));

  await waitFor(() => expect(gameServer.count("guess")).toBe(1));
  expect(gameServer.requests[0].auth?.guestId).toEqual(expect.any(String));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(tempGuestNotice()).toBeInTheDocument();
});
