// 페이지를 옮겨도(다시 마운트) 받아온 로그인 정보로 바로 보이고, 쓸데없이 다시 로딩하지 않는다
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { notifyNicknameSaved, useAuthUser } from "./useAuthUser";
import { SESSION_WAIT_MS } from "@/utils/sessionCheck";
import { fakeTimeouts } from "@/test/clock";

const USER = { id: "user-1", email: "someone@example.com" };

type AuthListener = (event: string, session: { user: { id: string } } | null) => void;

const supa = vi.hoisted(() => ({
  getUser: vi.fn(),
  profile: vi.fn(),
  signOut: vi.fn(async (_options?: unknown) => ({ error: null })),
  authListeners: new Set<AuthListener>(),
}));

vi.mock("@/utils/supabase/client", () => {
  const client = {
    auth: {
      getUser: supa.getUser,
      signOut: supa.signOut,
      onAuthStateChange: (listener: AuthListener) => {
        supa.authListeners.add(listener);
        return { data: { subscription: { unsubscribe: () => supa.authListeners.delete(listener) } } };
      },
    },
    from: () => ({ select: () => ({ eq: () => ({ single: supa.profile }) }) }),
  };
  return { createClient: () => client };
});

beforeEach(() => {
  // 훅만 그려 DOM 변화가 없으므로 waitFor는 setInterval로 다시 확인한다. setup.ts의 가짜 setInterval을 푼다
  vi.useRealTimers();
  supa.getUser.mockResolvedValue({ data: { user: USER } });
  supa.profile.mockResolvedValue({ data: { nickname: "닉" }, error: null });
});

/** Supabase가 같은 브라우저 다른 탭의 변화를 이 탭에 알린다 */
function authEvent(event: string, userId: string | null) {
  act(() => supa.authListeners.forEach((listener) => listener(event, userId ? { user: { id: userId } } : null)));
}

/** 페이지에 들어가 로그인 정보가 준비될 때까지 기다린 뒤 떠난다 */
async function visitPage() {
  const { result, unmount } = renderHook(() => useAuthUser());
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  const seen = result.current;
  unmount();
  return seen;
}

describe("페이지 이동 때 로그인 정보", () => {
  it("한 번 받아온 상태 → 다른 페이지로 이동 → 로딩 없이 처음부터 닉네임이 있다", async () => {
    await visitPage();

    const { result } = renderHook(() => useAuthUser());

    expect(result.current.isLoading).toBe(false);
    expect(result.current.displayName).toBe("닉");
  });

  it("닉네임 조회가 실패한 상태 → 다른 페이지로 이동 → 다시 불러와 닉네임이 생긴다", async () => {
    supa.profile.mockResolvedValueOnce({ data: null, error: { code: "500" } });
    const first = await visitPage();
    expect(first.nicknameStatus).toBe("unknown");

    const { result } = renderHook(() => useAuthUser());

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.nicknameStatus).toBe("set"));
    expect(result.current.displayName).toBe("닉");
  });

  it("세션 쿠키는 남았는데 로그인 정보를 못 가져온 상태 → 장애가 풀린 뒤 다른 페이지로 이동 → 다시 불러와 닉네임이 생긴다", async () => {
    document.cookie = "sb-test-auth-token=base64-session; path=/";
    supa.getUser.mockResolvedValueOnce({ data: { user: null }, error: { name: "AuthRetryableFetchError" } });
    const first = await visitPage();
    expect(first.signedOutUnknown).toBe(true);

    const { result } = renderHook(() => useAuthUser());

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.displayName).toBe("닉"));
    expect(result.current.signedOutUnknown).toBe(false);
  });

  it("닉네임을 저장한 상태 → 다른 페이지로 이동 → 로딩 없이 처음부터 새 닉네임이 있다", async () => {
    supa.profile.mockResolvedValue({ data: null, error: { code: "PGRST116" } });
    const { result, unmount } = renderHook(() => useAuthUser());
    await waitFor(() => expect(result.current.nicknameStatus).toBe("missing"));
    notifyNicknameSaved("새닉");
    unmount();

    const next = renderHook(() => useAuthUser());

    expect(next.result.current.isLoading).toBe(false);
    expect(next.result.current.displayName).toBe("새닉");
  });
});

it("로그인했고 닉네임 조회가 실패한 상태 → 표시 이름이 없다. 이메일 앞부분으로 대신하지 않는다", async () => {
  supa.profile.mockResolvedValueOnce({ data: null, error: { code: "500" } });

  const seen = await visitPage();

  expect(seen.user).not.toBeNull();
  expect(seen.displayName).toBeNull();
});

it("세션 쿠키가 있고 로그인 정보 조회가 끝나지 않는 상태 → 게임 요청이 세션 확인을 기다리는 시간이 지남 → 로딩이 끝나고 로그인 정보를 못 가져온 장애로 본다. 그 뒤 조회가 끝나면 닉네임이 생긴다", async () => {
  fakeTimeouts();
  document.cookie = "sb-test-auth-token=base64-session; path=/";
  let finish: (value: unknown) => void = () => {};
  supa.getUser.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
  const { result } = renderHook(() => useAuthUser());

  act(() => vi.advanceTimersByTime(SESSION_WAIT_MS - 1));
  expect(result.current.isLoading).toBe(true);
  act(() => vi.advanceTimersByTime(1));
  expect(result.current.isLoading).toBe(false);
  expect(result.current.user).toBeNull();
  expect(result.current.signedOutUnknown).toBe(true);

  finish({ data: { user: USER } });
  await waitFor(() => expect(result.current.displayName).toBe("닉"));
  expect(result.current.signedOutUnknown).toBe(false);
});

describe("다른 탭에서 세션이 바뀔 때 로그인 정보", () => {
  it("로그인 정보를 기억한 상태 → 다른 탭에서 로그아웃함 → 상단바가 로그아웃으로 바뀌고, 다른 페이지로 이동해도 로그아웃이다", async () => {
    await visitPage();
    const { result, unmount } = renderHook(() => useAuthUser());

    supa.getUser.mockResolvedValue({ data: { user: null } });
    authEvent("SIGNED_OUT", null);

    await waitFor(() => expect(result.current.user).toBeNull());
    expect(result.current.signedOutUnknown).toBe(false);
    unmount();
    const next = renderHook(() => useAuthUser());
    expect(next.result.current.isLoading).toBe(false);
    expect(next.result.current.user).toBeNull();
  });

  it("계정 A로 기억한 상태 → 다른 탭에서 계정 B로 로그인한 뒤 이 탭으로 돌아옴 → 상단바가 B의 닉네임으로 바뀐다", async () => {
    await visitPage();
    const { result } = renderHook(() => useAuthUser());

    supa.getUser.mockResolvedValue({ data: { user: { id: "user-2", email: "other@example.com" } } });
    supa.profile.mockResolvedValue({ data: { nickname: "B닉" }, error: null });
    authEvent("SIGNED_IN", "user-2");

    await waitFor(() => expect(result.current.displayName).toBe("B닉"));
  });
});

it("로그인한 상태 → 로그아웃함 → 이 기기 세션만 끝내도록 요청한다", async () => {
  // 로그아웃 뒤 페이지를 새로 불러오는 것은 jsdom에 없어 막는다
  vi.spyOn(window, "location", "get").mockReturnValue({ ...window.location, reload: () => {} });
  const { result } = renderHook(() => useAuthUser());
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  await act(() => result.current.signOut());

  expect(supa.signOut).toHaveBeenCalledWith({ scope: "local" });
});
