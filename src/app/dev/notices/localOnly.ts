// 공지 API는 git·gh로 main에 배포하므로 이 컴퓨터의 편집 페이지에서 온 요청만 받는다.
// - 같은 네트워크의 다른 기기: 접속 주소(Host)와 접속한 쪽 주소가 이 컴퓨터가 아니면 거절
// - 다른 사이트가 브라우저로 보내는 요청: Origin이 이 개발 서버가 아니면 거절
// 헤더를 일부러 꾸며 보내는 요청까지 막지는 못한다
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const LOOPBACK_ADDRESSES = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

export function rejectUnlessLocal(request: Request): Response | null {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });

  const host = request.headers.get("host") ?? "";
  const hostname = host.replace(/:\d+$/, "");
  const forwardedFor = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const origin = request.headers.get("origin");

  const local =
    LOOPBACK_HOSTS.has(hostname) &&
    LOOPBACK_ADDRESSES.has(forwardedFor) &&
    (origin === null || origin === `http://${host}`);
  return local ? null : new Response("이 컴퓨터에서만 쓸 수 있습니다", { status: 403 });
}
