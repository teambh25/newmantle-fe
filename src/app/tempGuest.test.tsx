// 메인 화면: 로그인 확인이 멈춰 게스트로 계속을 고르면 맨 위에 임시 게스트 띠가 보이고, 멈췄던 단어가 게스트로 간다.
// 장애 중 헤더는 로그인 정보를 못 가져와도 세션 쿠키가 남아 있으면 로그인 버튼을 보이지 않는다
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
      // 장애 중 로그인 정보 조회 실패
      getUser: async () => ({ data: { user: null }, error: { name: "AuthRetryableFetchError" } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
  }),
}));

const tempGuestNotice = () => screen.queryByRole("status", { name: "임시 게스트" });

it("세션 쿠키가 남은 회원, 헤더가 로그인 정보를 못 가져옴 → 로그인 버튼을 보이지 않는다", async () => {
  document.cookie = "sb-test-auth-token=base64-session; path=/";
  localStorage.setItem("newmantle_rule_modal_seen", "1");
  localStorage.setItem(PROGRESS_VIEW_TOOLTIP_DONE_KEY.classic, "1");
  render(<Home />);
  await screen.findByRole("textbox");
  // 헤더가 로그인 정보 조회를 마칠 틈
  await act(() => new Promise((r) => setTimeout(r, 50)));

  expect(screen.queryByRole("link", { name: "로그인" })).not.toBeInTheDocument();
});

it("세션 쿠키가 없는 게스트 → 로그인 버튼이 보인다", async () => {
  localStorage.setItem("newmantle_rule_modal_seen", "1");
  localStorage.setItem(PROGRESS_VIEW_TOOLTIP_DONE_KEY.classic, "1");
  render(<Home />);

  expect(await screen.findByRole("link", { name: "로그인" })).toBeInTheDocument();
});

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
  await user.click(within(dialog).getByRole("button", { name: /기록 없이 플레이/ }));

  await waitFor(() => expect(gameServer.count("guess")).toBe(1));
  expect(gameServer.requests[0].auth?.guestId).toEqual(expect.any(String));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(tempGuestNotice()).toBeInTheDocument();
});
