// 화면 레벨: 공지 편집 페이지 (docs/specs/notice-editor)
// 개발 서버의 공지 API(main 목록 불러오기, 배포)는 외부 경계라 이 파일에서 fetch를 가짜로 바꾼다
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Notification } from "@/static/notifications";
import NoticeEditor from "./NoticeEditor";

const MAIN_NOTICES: Notification[] = [
  { id: "1", title: "첫 공지", content: "본문 1", date: "2026-11-01", type: "update" },
  { id: "2", title: "둘째 공지", content: "본문 2", date: "2026-11-10", type: "etc" },
];

const PR_URL = "https://github.com/teambh25/newmantle-fe/pull/99";

let deployLines: object[];
let deployRequests: { notices: Notification[] }[];

beforeEach(() => {
  deployRequests = [];
  deployLines = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/dev/notices/main")) {
        return Response.json({ result: "load", sha: "abc1234", notices: MAIN_NOTICES });
      }
      if (url.endsWith("/dev/notices/deploy")) {
        deployRequests.push(JSON.parse(String(init?.body)));
        return new Response(deployLines.map((l) => JSON.stringify(l) + "\n").join(""));
      }
      throw new Error(`unexpected fetch ${url}`);
    })
  );
});

async function writeNewNotice() {
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(<NoticeEditor />);
  await user.type(await screen.findByRole("textbox", { name: "제목" }), "새 기능 안내");
  await user.type(screen.getByRole("textbox", { name: "본문" }), "새 기능을 추가했어요.");
  return user;
}

describe("공지 편집 페이지", () => {
  it("main 공지 목록을 불러온 상태 → 새 공지 제목·본문 입력 → 미리보기 목록 맨 위와 메인 띠에 입력한 내용이 보인다", async () => {
    await writeNewNotice();

    const feed = screen.getByRole("region", { name: "공지 목록 미리보기" });
    expect(within(feed).getAllByRole("heading", { level: 2 })[0]).toHaveTextContent("새 기능 안내");
    const banners = screen.getByRole("region", { name: "메인 띠 미리보기" });
    expect(within(banners).getAllByText("새 기능 안내").length).toBeGreaterThan(0);
  });

  it("새 공지를 쓴 상태 → 배포 버튼 → 확인 창이 열리고, 취소하면 배포 요청을 보내지 않는다", async () => {
    const user = await writeNewNotice();

    await user.click(screen.getByRole("button", { name: "배포" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "취소" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(deployRequests).toHaveLength(0);
  });

  it("확인 창에서 배포 확인 → 배포 요청을 한 번 보내고, 성공하면 PR 링크가 보인다", async () => {
    deployLines = [
      { step: "준비", status: "start" },
      { step: "준비", status: "done" },
      { step: "PR 생성", status: "done", message: PR_URL },
      { result: "success", prUrl: PR_URL, mainSha: "def5678" },
    ];
    const user = await writeNewNotice();

    await user.click(screen.getByRole("button", { name: "배포" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "배포" }));

    expect(await screen.findByRole("link", { name: PR_URL })).toHaveAttribute("href", PR_URL);
    expect(deployRequests).toHaveLength(1);
    expect(deployRequests[0].notices.map((n) => n.id)).toEqual(["1", "2", "3"]);
  });

  it("배포가 중간에 멈춤 → 멈춘 단계와 이유가 보인다", async () => {
    deployLines = [
      { step: "준비", status: "done" },
      { step: "커밋 전 검사", status: "fail", message: "공지 데이터 파일 외의 변경" },
      { result: "fail", message: "공지 데이터 파일 외의 변경" },
    ];
    const user = await writeNewNotice();

    await user.click(screen.getByRole("button", { name: "배포" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "배포" }));

    const failed = await screen.findByRole("alert");
    expect(failed).toHaveTextContent("커밋 전 검사");
    expect(failed).toHaveTextContent("공지 데이터 파일 외의 변경");
  });
});
