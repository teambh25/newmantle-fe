// 로직 레벨: 공지 API가 이 컴퓨터의 편집 페이지에서 온 요청만 받는지 판정
// 실제 개발 서버에서는 Next가 x-forwarded-for에 접속한 쪽 주소를 넣으므로, 테스트에서는 그 값을 직접 넣는다
import { beforeEach, describe, expect, it, vi } from "vitest";
import { rejectUnlessLocal } from "./localOnly";

function request(headers: Record<string, string>) {
  return new Request("http://localhost:3000/dev/notices/main", { headers });
}

const LOCAL = { host: "localhost:3000", "x-forwarded-for": "127.0.0.1" };

describe("이 컴퓨터 판별", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
  });

  it("접속 주소 localhost·접속한 쪽 127.0.0.1(또는 ::1), Origin 없음 또는 이 개발 서버 → 통과", () => {
    expect(rejectUnlessLocal(request(LOCAL))).toBeNull();
    expect(rejectUnlessLocal(request({ ...LOCAL, "x-forwarded-for": "::1" }))).toBeNull();
    expect(rejectUnlessLocal(request({ ...LOCAL, origin: "http://localhost:3000" }))).toBeNull();
  });

  it("접속 주소가 내부 IP → 거절", () => {
    expect(rejectUnlessLocal(request({ ...LOCAL, host: "192.168.0.10:3000" }))?.status).toBe(403);
  });

  it("접속 주소는 localhost지만 접속한 쪽이 이 컴퓨터가 아님 → 거절", () => {
    expect(rejectUnlessLocal(request({ ...LOCAL, "x-forwarded-for": "192.168.0.20" }))?.status).toBe(403);
  });

  it("Origin이 다른 사이트 → 거절", () => {
    expect(rejectUnlessLocal(request({ ...LOCAL, origin: "https://example.com" }))?.status).toBe(403);
  });

  it("개발 서버가 아님 → 없는 주소로 응답", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(rejectUnlessLocal(request(LOCAL))?.status).toBe(404);
  });
});
