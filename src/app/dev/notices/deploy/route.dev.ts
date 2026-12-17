// 개발 전용: 공지 배포. scripts/notice/deploy.mjs의 진행 줄(JSON)을 그대로 흘려 보낸다
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { rejectUnlessLocal } from "../localOnly";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rejected = rejectUnlessLocal(request);
  if (rejected) return rejected;
  // JSON이 아닌 요청은 브라우저가 사전 확인 없이 보낼 수 있어서 받지 않는다
  if (request.headers.get("content-type") !== "application/json") return new Response(null, { status: 415 });

  const input = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "newmantle-notice-input-")), "input.json");
  fs.writeFileSync(input, JSON.stringify(await request.json()));

  const child = spawn(process.execPath, ["--no-warnings", "scripts/notice/deploy.mjs", "deploy", "--input", input], {
    cwd: process.cwd(),
    // 오류 출력은 개발 서버 터미널로 보낸다. 읽지 않는 pipe로 두면 버퍼가 찼을 때 스크립트가 멈춘다
    stdio: ["ignore", "pipe", "inherit"],
  });

  // 페이지를 닫으면 스트림은 끊기지만 스크립트 출력은 계속 읽어 버린다
  let pageOpen = true;
  const stream = new ReadableStream({
    start(controller) {
      child.stdout.on("data", (chunk) => {
        if (pageOpen) controller.enqueue(chunk);
      });
      child.on("close", () => {
        fs.rmSync(path.dirname(input), { recursive: true, force: true });
        if (pageOpen) controller.close();
      });
    },
    cancel() {
      pageOpen = false;
    },
  });
  // 페이지를 닫아도 배포는 끝까지 간다 (중간에 끊으면 PR만 남는 등 어정쩡한 상태가 된다)
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8" } });
}
