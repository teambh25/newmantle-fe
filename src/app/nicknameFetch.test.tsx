// 화면 레벨: 닉네임 저장 뒤 헤더 반영, 닉네임 조회 실패 때 헤더
// 문구는 검증하지 않는다. 요소는 역할과 접근 가능한 이름으로 찾는다.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTimeouts } from "@/test/clock";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Home from "./page";

const USER = { id: "user-1", email: "someone@example.com" };
const NEW_NICKNAME = "새닉";

// 응답 형태는 postgrest-js 기준. 프로필이 없으면 .single()이 406 + PGRST116을 준다
const NO_ROWS = {
  data: null,
  error: { code: "PGRST116", details: "The result contains 0 rows", hint: null, message: "JSON object requested, multiple (or no) rows returned" },
  status: 406,
};

// profiles 테이블: id → nickname
const db = vi.hoisted(() => ({
  profiles: new Map<string, string>(),
  // 본인 프로필 조회가 실패한다(DB 중단·네트워크)
  down: false,
}));

// 메인 화면이 쓰는 메서드: getUser·getSession·signOut·onAuthStateChange(헤더·게임 요청),
// profiles 조회(본인·닉네임 중복 확인), profiles insert(닉네임 저장)
vi.mock("@/utils/supabase/client", () => {
  const client = {
    auth: {
      getUser: async () => ({ data: { user: USER } }),
      getSession: async () => ({ data: { session: { access_token: "test-token", user: USER } } }),
      signOut: async () => ({ error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: () => ({
      select: () => ({
        eq: (column: string, value: string) => ({
          single: async () => {
            if (column === "id") {
              if (db.down) return { data: null, error: { code: "57P01", message: "terminating connection" }, status: 503 };
              const nickname = db.profiles.get(value);
              return nickname ? { data: { nickname }, error: null, status: 200 } : NO_ROWS;
            }
            const taken = Array.from(db.profiles.values()).includes(value);
            return taken ? { data: { nickname: value }, error: null, status: 200 } : NO_ROWS;
          },
        }),
      }),
      insert: async ({ id, nickname }: { id: string; nickname: string }) => {
        db.profiles.set(id, nickname);
        return { error: null };
      },
    }),
  };
  return { createClient: () => client };
});

beforeEach(() => {
  db.profiles.clear();
  db.down = false;
  // 첫 방문 안내 모달은 이미 본 상태로 둔다
  localStorage.setItem("newmantle_rule_modal_seen", "1");
});

describe("닉네임 저장", () => {
  it("로그인했고 프로필이 없는 상태 → 메인 화면을 열고 닉네임을 입력해 저장한다 → 닉네임 설정 창이 닫히고 헤더 닉네임 버튼이 새 닉네임으로 바뀐다", async () => {
    // 닉네임 중복 확인은 입력 뒤 0.5초 지나 나간다
    fakeTimeouts();
    const user = userEvent.setup({ pointerEventsCheck: 0, advanceTimers: vi.advanceTimersByTime });

    render(<Home />);

    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByRole("textbox"), NEW_NICKNAME);
    await act(() => vi.advanceTimersByTimeAsync(500));
    const save = within(dialog).getByRole("button", { name: "시작하기" });
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByRole("button", { name: new RegExp(NEW_NICKNAME) })).toBeInTheDocument();
  });
});

it("로그인했고 닉네임 조회가 실패한 상태 → 메인을 엶 → 닉네임 버튼에 ?가 있고, 누르면 메뉴에 로그아웃이 있다", async () => {
  db.down = true;
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(<Home />);

  const button = await screen.findByRole("button", { name: /메뉴/ });
  expect(button).toHaveTextContent(/^\?$/);
  await user.click(button);

  expect(screen.getByRole("button", { name: /로그아웃/ })).toBeInTheDocument();
});
