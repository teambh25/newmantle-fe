import { describe, expect, it } from "vitest";
import { hasAuthCookie } from "./authHint";

describe("로그인 쿠키로 로그인 여부 미리 짐작", () => {
  it("Supabase 로그인 쿠키가 있으면 로그인한 것으로 본다", () => {
    expect(hasAuthCookie("a=1; sb-abcd-auth-token=base64-xyz; b=2")).toBe(true);
  });

  it("로그인 쿠키가 여러 조각으로 나뉘어 있어도 로그인한 것으로 본다", () => {
    expect(hasAuthCookie("sb-abcd-auth-token.0=xx; sb-abcd-auth-token.1=yy")).toBe(true);
  });

  it("로그인 쿠키가 없으면 로그아웃으로 본다", () => {
    expect(hasAuthCookie("")).toBe(false);
    expect(hasAuthCookie("a=1; sb-abcd-auth-token-code-verifier=zz")).toBe(false);
  });
});
