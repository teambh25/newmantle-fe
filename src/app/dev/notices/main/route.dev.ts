// 개발 전용: main의 공지 목록과 커밋 (scripts/notice/deploy.mjs load)
import { execFile } from "node:child_process";
import { rejectUnlessLocal } from "../localOnly";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const rejected = rejectUnlessLocal(request);
  if (rejected) return rejected;

  const stdout = await new Promise<string>((resolve) => {
    execFile(
      process.execPath,
      ["--no-warnings", "scripts/notice/deploy.mjs", "load"],
      { cwd: process.cwd(), maxBuffer: 10 * 1024 * 1024 },
      (_error, out) => resolve(out)
    );
  });
  const last = stdout.trim().split("\n").pop();
  return new Response(last || JSON.stringify({ result: "fail", message: "공지 목록을 불러오지 못했습니다" }), {
    headers: { "Content-Type": "application/json" },
  });
}
