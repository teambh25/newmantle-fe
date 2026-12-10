// 메인 화면: 로그인 확인이 멈춰 게스트로 계속을 고르면 맨 위에 임시 게스트 띠가 보이고, 멈췄던 단어가 게스트로 간다.
// 장애 중 헤더는 로그인 정보를 못 가져와도 세션 쿠키가 남아 있으면 로그인 버튼을 보이지 않는다
import { beforeEach, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Home from "./page";
import { gameServer } from "@/test/fakeGameServer";
import { fakeTimeouts } from "@/test/clock";
import { PROGRESS_VIEW_TOOLTIP_DONE_KEY } from "@/utils/progressViewTooltip";

// 장애 중이라 세션 확인이 끝나지 않는다. 케이스 안에서 장애가 끝나면 회원 세션을 준다
const auth = vi.hoisted(() => ({ recovered: false, getUser: vi.fn() }));

vi.mock("@/utils/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getSession: () =>
        auth.recovered
          ? Promise.resolve({ data: { session: { access_token: "member-token" } } })
          : new Promise(() => {}),
      // 장애 중 로그인 정보 조회 실패
      getUser: auth.getUser,
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
  }),
}));

const tempGuestNotice = () => screen.queryByRole("status", { name: "임시 게스트" });
const loginAvailableNotice = () => screen.queryByRole("status", { name: "로그인 가능" });

beforeEach(() => {
  auth.recovered = false;
  auth.getUser.mockResolvedValue({ data: { user: null }, error: { name: "AuthRetryableFetchError" } });
});

it("세션 쿠키가 남은 회원, 헤더가 로그인 정보를 못 가져옴 → 로그인 버튼을 보이지 않는다", async () => {
  document.cookie = "sb-test-auth-token=base64-session; path=/";
  localStorage.setItem("newmantle_rule_modal_seen", "1");
  localStorage.setItem(PROGRESS_VIEW_TOOLTIP_DONE_KEY.classic, "1");
  render(<Home />);
  await screen.findByRole("textbox");
  // 헤더가 로그인 정보를 조회하고, 그 응답 처리가 끝날 때까지
  await waitFor(() => expect(auth.getUser).toHaveBeenCalled());
  await act(() => new Promise((r) => setTimeout(r, 0)));

  expect(screen.queryByRole("link", { name: "로그인" })).not.toBeInTheDocument();
});

it("세션 쿠키가 없는 게스트 → 로그인 버튼이 보인다", async () => {
  localStorage.setItem("newmantle_rule_modal_seen", "1");
  localStorage.setItem(PROGRESS_VIEW_TOOLTIP_DONE_KEY.classic, "1");
  render(<Home />);
  // 로그인 확인 전 자리의 버튼이 확인 뒤 버튼으로 바뀌므로, 확인이 끝난 뒤 본다
  await waitFor(() => expect(auth.getUser).toHaveBeenCalled());
  await act(() => new Promise((r) => setTimeout(r, 0)));

  expect(screen.getByRole("link", { name: "로그인" })).toBeInTheDocument();
});

it("세션이 저장된 회원, 로그인 확인이 멈춤 → 단어 제출 후 기록 없이 플레이 → 맨 위에 임시 게스트 띠가 보이고 단어가 게스트로 간다. 로그인이 돌아오면 새로고침 안내 띠로 바뀐다", async () => {
  fakeTimeouts();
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
  expect(loginAvailableNotice()).not.toBeInTheDocument();

  auth.recovered = true;
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  await act(() => vi.advanceTimersByTimeAsync(0)); // 세션 확인 응답 처리

  expect(loginAvailableNotice()).toBeInTheDocument();
  expect(tempGuestNotice()).not.toBeInTheDocument();
  // 새로고침 전까지는 계속 임시 게스트로 보낸다
  await user.type(input, "바다");
  await user.click(screen.getByRole("button", { name: /제출/ }));
  await waitFor(() => expect(gameServer.count("guess")).toBe(2));
  expect(gameServer.requests[1].auth?.token).toBeUndefined();
});
