// 로그인 세션이 저장돼 있는지: 실제 Supabase 브라우저 클라이언트가 쓰는 쿠키 이름으로 판단한다
import { expect, it } from "vitest";
import { createBrowserClient } from "@supabase/ssr";
import { hasStoredSession } from "./sessionCheck";

it("@supabase/ssr가 세션을 두는 쿠키(나눠 저장한 조각 포함)가 있으면 저장된 세션으로 본다", () => {
  // 라이브러리를 올리다 쿠키 이름이 바뀌면 여기서 실패한다. 그러면 장애 때 회원에게 묻지 못하고 오래 기다리게 된다
  const client = createBrowserClient("https://abcdefgh.supabase.co", "anon-key", { isSingleton: false });
  const cookieName = (client.auth as unknown as { storageKey: string }).storageKey;

  expect(hasStoredSession(`${cookieName}=base64-session`)).toBe(true);
  expect(hasStoredSession(`other=1; ${cookieName}.0=base64-part`)).toBe(true);
  expect(hasStoredSession("other=1")).toBe(false);
  expect(hasStoredSession(`${cookieName}=`)).toBe(false);
});
