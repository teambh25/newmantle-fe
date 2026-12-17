// 로직 레벨: 공지 배포 스크립트가 단계마다 멈출지 판정 (docs/specs/notice-editor)
import { describe, expect, it } from "vitest";
import {
  NOTICE_DATA_PATH,
  checkChangedFiles,
  checkDevMerge,
  checkIds,
  checkMainAfterMerge,
  checkPr,
} from "./noticeDeploy";

const ids = (...list: string[]) => list.map((id) => ({ id }));
const MAIN = ids("1", "2", "3");

describe("커밋 전 검사", () => {
  it("바뀐 파일이 공지 데이터 파일 하나 → 통과", () => {
    expect(checkChangedFiles([NOTICE_DATA_PATH])).toBeNull();
  });

  it("다른 파일이 하나라도 있거나 바뀐 파일이 없음 → 멈춤", () => {
    expect(checkChangedFiles([NOTICE_DATA_PATH, "package.json"])).not.toBeNull();
    expect(checkChangedFiles(["src/static/notifications.ts"])).not.toBeNull();
    expect(checkChangedFiles([])).not.toBeNull();
  });
});

describe("id 검사", () => {
  it("main의 기존 id가 모두 남고 중복이 없으며 새 id가 최댓값보다 큼 → 통과", () => {
    expect(checkIds(MAIN, ids("1", "2", "3", "4"))).toBeNull();
    expect(checkIds(MAIN, ids("1", "2", "3"))).toBeNull();
  });

  it("기존 id가 빠짐, 중복, 새 id가 최댓값 이하 → 각각 멈춤", () => {
    expect(checkIds(MAIN, ids("1", "3", "4"))).not.toBeNull();
    expect(checkIds(MAIN, ids("1", "2", "3", "3"))).not.toBeNull();
    expect(checkIds(ids("1", "3"), ids("1", "3", "2"))).not.toBeNull();
  });

  it("id는 숫자로 비교한다 (최댓값 9 → 새 id 10 통과)", () => {
    expect(checkIds(ids("8", "9"), ids("8", "9", "10"))).toBeNull();
  });
});

describe("PR 검사", () => {
  it("base가 main이고 파일이 공지 데이터 파일 하나 → 통과", () => {
    expect(checkPr({ baseRefName: "main", files: [NOTICE_DATA_PATH] })).toBeNull();
  });

  it("base가 다르거나 파일이 다름 → 멈춤", () => {
    expect(checkPr({ baseRefName: "dev", files: [NOTICE_DATA_PATH] })).not.toBeNull();
    expect(checkPr({ baseRefName: "main", files: [NOTICE_DATA_PATH, "a.ts"] })).not.toBeNull();
  });
});

describe("merge 뒤 main 검사", () => {
  it("시작 시점 main에서 새 커밋 1개, 바뀐 파일이 공지 데이터 파일 하나 → 통과", () => {
    expect(checkMainAfterMerge({ commitCount: 1, files: [NOTICE_DATA_PATH] })).toBeNull();
  });

  it("커밋 2개 이상이거나 다른 파일 → 멈춤", () => {
    expect(checkMainAfterMerge({ commitCount: 2, files: [NOTICE_DATA_PATH] })).not.toBeNull();
    expect(checkMainAfterMerge({ commitCount: 1, files: [NOTICE_DATA_PATH, "a.ts"] })).not.toBeNull();
  });
});

describe("dev merge 검사", () => {
  const OK = { branch: "dev", mainOnlyFiles: [NOTICE_DATA_PATH], dataFileDirty: false };

  it("현재 브랜치 dev, dev에 없는 main 변경이 공지 데이터 파일 하나, 커밋 안 한 변경 없음 → 합침", () => {
    expect(checkDevMerge(OK)).toBeNull();
  });

  it("셋 중 하나라도 어긋남 → 합치지 않음", () => {
    expect(checkDevMerge({ ...OK, branch: "feat/x" })).not.toBeNull();
    expect(checkDevMerge({ ...OK, mainOnlyFiles: [NOTICE_DATA_PATH, "a.ts"] })).not.toBeNull();
    expect(checkDevMerge({ ...OK, dataFileDirty: true })).not.toBeNull();
  });
});
