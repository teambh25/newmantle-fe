import { describe, expect, it } from "vitest";
import { createBrowserClient } from "@supabase/ssr";
import { hasAuthCookie } from "./authHint";

describe("이 브라우저에 로그인 세션이 저장돼 있는지", () => {
  it("@supabase/ssr가 세션을 두는 쿠키(나눠 저장한 조각 포함)에 값이 있으면 저장된 세션으로 본다", () => {
    // 라이브러리를 올리다 쿠키 이름이 바뀌면 여기서 실패한다. 그러면 상단바 자리를 잘못 잡고, 장애 때 회원에게 묻지 못하고 오래 기다리게 된다
    const client = createBrowserClient("https://abcdefgh.supabase.co", "anon-key", { isSingleton: false });
    const cookieName = (client.auth as unknown as { storageKey: string }).storageKey;

    expect(hasAuthCookie(`a=1; ${cookieName}=base64-session; b=2`)).toBe(true);
    expect(hasAuthCookie(`other=1; ${cookieName}.0=base64-part; ${cookieName}.1=yy`)).toBe(true);
  });

  it("세션 쿠키가 없거나 값이 비었거나 로그인 중간 단계 쿠키만 있으면 저장된 세션이 없다", () => {
    expect(hasAuthCookie("")).toBe(false);
    expect(hasAuthCookie("other=1")).toBe(false);
    expect(hasAuthCookie("sb-abcd-auth-token=")).toBe(false);
    expect(hasAuthCookie("sb-abcd-auth-token=; other=1")).toBe(false);
    expect(hasAuthCookie("a=1; sb-abcd-auth-token-code-verifier=zz")).toBe(false);
  });
});
