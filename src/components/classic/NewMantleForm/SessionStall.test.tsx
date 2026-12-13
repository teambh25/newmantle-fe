// 세션 확인이 멈출 때 묻는 창: 단어 제출에서 열리고, 다시 시도 버튼이 이어진다.
// 다시 시도한 요청이 회원으로 가는지는 src/utils/api.sessionCheck.test.ts, 게스트로 계속은 src/app/tempGuest.test.tsx
import { expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ClassicGameScreen } from "@/test/formHarness";
import { gameServer } from "@/test/fakeGameServer";
import { fakeTimeouts } from "@/test/clock";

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
  fakeTimeouts();
  document.cookie = "sb-test-auth-token=base64-session; path=/";
  auth.getSession.mockImplementation(() => new Promise(() => {}));
  const user = userEvent.setup({ pointerEventsCheck: 0, advanceTimers: vi.advanceTimersByTime });
  render(<ClassicGameScreen />);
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

it("세션이 저장된 회원의 세션 확인이 멈춤 → 단어 제출 → 다시 시도·기록 없이 플레이를 묻고, 다시 시도하면 창이 닫히고 단어가 간다", async () => {
  const { user, options } = await submitWhileStalled();
  // 화면 폭에 따라 버튼 순서가 바뀌어 어떤 선택지가 있는지만 본다
  expect(options.map((b) => b.textContent).sort()).toEqual([
    expect.stringMatching(/기록 없이 플레이/),
    expect.stringMatching(/다시 시도/),
  ]);
  expect(gameServer.count("guess")).toBe(0);

  auth.getSession.mockResolvedValue({ data: { session: { access_token: "member-token" } } });
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: /다시 시도/ }));

  await waitFor(() => expect(gameServer.count("guess")).toBe(1));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});
