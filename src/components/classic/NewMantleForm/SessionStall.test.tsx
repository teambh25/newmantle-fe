// 세션 확인이 멈출 때 묻는 창: 단어 제출에서 열리고, 다시 시도하면 회원으로, 게스트로 계속하면 임시 게스트로 보낸다
import { expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import NewMantleForm from "@/components/classic/NewMantleForm";
import { gameServer } from "@/test/fakeGameServer";

const auth = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@/utils/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getSession: auth.getSession,
      getUser: async () => ({ data: { user: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
  }),
}));

/** 세션이 저장된 회원의 세션 확인이 멈춘 채 단어를 내고, 묻는 창의 선택지(X 제외)를 돌려준다 */
async function submitWhileStalled() {
  vi.useRealTimers();
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"],
    shouldAdvanceTime: true,
  });
  document.cookie = "sb-test-auth-token=base64-session; path=/";
  auth.getSession.mockImplementation(() => new Promise(() => {}));
  const user = userEvent.setup({ pointerEventsCheck: 0, advanceTimers: vi.advanceTimersByTime });
  render(<NewMantleForm />);
  await waitFor(() => expect(screen.getByRole("textbox")).toBeEnabled());

  await user.type(screen.getByRole("textbox"), "사과");
  await user.click(screen.getByRole("button", { name: /제출/ }));
  await act(() => vi.advanceTimersByTimeAsync(5000));

  const dialog = await screen.findByRole("alertdialog");
  const options = within(dialog)
    .getAllByRole("button")
    .filter((b) => !/^close$/i.test(b.textContent?.trim() ?? ""));
  return { user, options };
}

/** 회원 계정에 기록이 남지 않는다는 임시 게스트 표시 */
const tempGuestNotice = () => screen.queryByRole("status", { name: "임시 게스트" });

it("세션이 저장된 회원의 세션 확인이 멈춤 → 단어 제출 → 다시 시도·게스트로 계속을 묻고, 다시 시도하면 회원으로 보낸다", async () => {
  const { user, options } = await submitWhileStalled();
  expect(options.map((b) => b.textContent)).toEqual([
    expect.stringMatching(/다시 시도/),
    expect.stringMatching(/게스트/),
  ]);
  expect(gameServer.count("guess")).toBe(0);

  auth.getSession.mockResolvedValue({ data: { session: { access_token: "member-token" } } });
  await user.click(options[0]);

  await waitFor(() => expect(gameServer.count("guess")).toBe(1));
  expect(gameServer.requests[0].auth).toEqual({ token: "member-token" });
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(tempGuestNotice()).not.toBeInTheDocument();
});

it("묻는 창에서 게스트로 계속 → 임시 게스트 표시가 보이고 멈췄던 단어가 게스트로 간다", async () => {
  const { user, options } = await submitWhileStalled();
  expect(tempGuestNotice()).not.toBeInTheDocument();

  await user.click(options[1]);

  await waitFor(() => expect(gameServer.count("guess")).toBe(1));
  expect(gameServer.requests[0].auth?.guestId).toEqual(expect.any(String));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(tempGuestNotice()).toBeInTheDocument();
});
