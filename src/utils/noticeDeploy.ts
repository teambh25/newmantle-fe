// 공지 배포 스크립트(scripts/notice)가 Node에서 바로 import하므로 다른 모듈을 import하지 않는다.
// 판정 함수는 통과하면 null, 멈춰야 하면 이유를 돌려준다

export const NOTICE_DATA_PATH = "src/static/notifications.json";

type WithId = { id: string };

/** 공지 데이터 파일 형식. 매번 같은 형식으로 써야 diff에 바뀐 공지만 보인다 */
export function serializeNotices(notices: unknown[]): string {
  return JSON.stringify(notices, null, 2) + "\n";
}

function onlyDataFile(files: string[], what: string): string | null {
  if (files.length === 1 && files[0] === NOTICE_DATA_PATH) return null;
  if (files.length === 0) return `${what}: 바뀐 파일이 없습니다`;
  return `${what}: 공지 데이터 파일 외의 변경이 있습니다 (${files.join(", ")})`;
}

export function checkChangedFiles(files: string[]): string | null {
  return onlyDataFile(files, "커밋 전 검사");
}

export function checkIds(mainNotices: WithId[], nextNotices: WithId[]): string | null {
  const nextIds = nextNotices.map((n) => n.id);
  const missing = mainNotices.filter((n) => !nextIds.includes(n.id)).map((n) => n.id);
  if (missing.length) return `id 검사: main의 공지 id가 빠졌습니다 (${missing.join(", ")})`;

  const duplicated = nextIds.filter((id, i) => nextIds.indexOf(id) !== i);
  if (duplicated.length) return `id 검사: 중복된 id가 있습니다 (${duplicated.join(", ")})`;

  const max = Math.max(0, ...mainNotices.map((n) => Number(n.id)));
  const mainIds = new Set(mainNotices.map((n) => n.id));
  const bad = nextIds.filter((id) => !mainIds.has(id) && !(Number(id) > max));
  if (bad.length) return `id 검사: 새 id가 main의 최댓값(${max})보다 크지 않습니다 (${bad.join(", ")})`;
  return null;
}

export function checkPr(pr: { baseRefName: string; files: string[] }): string | null {
  if (pr.baseRefName !== "main") return `PR 검사: 대상 브랜치가 main이 아닙니다 (${pr.baseRefName})`;
  return onlyDataFile(pr.files, "PR 검사");
}

export function checkMainAfterMerge(r: { commitCount: number; files: string[] }): string | null {
  if (r.commitCount !== 1) return `main 검사: 시작 시점 이후 새 커밋이 ${r.commitCount}개입니다`;
  return onlyDataFile(r.files, "main 검사");
}

export function checkDevMerge(s: { branch: string; mainOnlyFiles: string[]; dataFileDirty: boolean }): string | null {
  if (s.branch !== "dev") return `dev merge 검사: 저장소 루트가 dev가 아닙니다 (${s.branch})`;
  if (s.dataFileDirty) return "dev merge 검사: 공지 데이터 파일에 커밋하지 않은 변경이 있습니다";
  return onlyDataFile(s.mainOnlyFiles, "dev merge 검사");
}
