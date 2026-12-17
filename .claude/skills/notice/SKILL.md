---
name: notice
description: 공지(src/static/notifications.ts)를 추가·수정해 main에 바로 반영하고 dev에 합친다. main 기준 별도 worktree에서 공지 파일만 고치고, PR 생성 → 검사 → 미리보기 확인 → squash merge → 배포 확인 → dev merge까지 한 번에 한다. "공지 올려줘", "공지 추가", "공지 수정", "점검 공지", "장애 공지", "/notice" 등 공지를 사이트에 반영하려 할 때 사용.
---

# 공지 반영

dev에는 아직 내보내지 않은 작업이 쌓여 있을 수 있으므로, 공지는 **main에서 따로 갈라 공지 파일 하나만** 바꿔 내보낸다. 가장 중요한 것은 main에 공지 외의 변경이 들어가지 않게 하는 것이다. 아래 검사 중 하나라도 어긋나면 그 자리에서 멈추고 사용자에게 알린다. 되돌리기(revert, force push)는 사용자가 시키기 전에는 하지 않는다.

작성 규칙(id, date, type, 말투, 제목, 본문 순서)은 `docs/rules/notices.md`를 따른다. 규칙은 반드시 **main worktree 안의** 파일을 읽는다.

## 1. 준비

사용자의 현재 작업 트리(dev)는 건드리지 않는다. 작업은 scratchpad의 worktree에서 한다.

```bash
REPO=$(git rev-parse --show-toplevel)
git -C "$REPO" fetch origin
MAIN_BEFORE=$(git -C "$REPO" rev-parse origin/main)   # 끝날 때까지 기억
BRANCH=notice/$(TZ=Asia/Seoul date +%Y%m%d-%H%M)
WT=<scratchpad>/notice-wt
git -C "$REPO" worktree add -b "$BRANCH" "$WT" origin/main
ln -s "$REPO/node_modules" "$WT/node_modules"         # /node_modules는 gitignore 대상
```

- main ruleset 확인: `gh api repos/{owner}/{repo}/rulesets --jq '.[] | select(.name=="protect main") | .enforcement'`. 값이 `active`가 아니면 보고 항목에 적는다(진행은 계속한다)

## 2. 작성

- `$WT/docs/rules/notices.md`를 읽고 `$WT/src/static/notifications.ts`를 고친다
- 새 공지의 `id`는 기존 최댓값 + 1이고, `date`는 `TZ=Asia/Seoul date +%F`로 정한다(사용자가 날짜를 정했으면 그 날짜)
- 사용자가 문구를 주면 그대로 쓴다. 규칙에 어긋나는 부분이 있으면 고치지 말고 알려만 준다
- 작성한 `type`, `date`, `title`, `content`를 보여 준다. 수정이면 바뀌기 전과 후를 함께 보여 준다. PR과 미리보기는 사용자에게 공개되지 않으므로 여기서 기다리지 않고 진행한다. 최종 확인은 5단계 미리보기에서 받는다
- 기존 공지를 삭제하는 경우에는 PR을 만들기 전에 따로 확인받는다

## 3. 커밋 전 검사 (모두 `$WT`에서)

1. 바뀐 파일이 공지 파일 하나뿐인지 확인한다. 두 명령의 출력이 모두 `src/static/notifications.ts` 하나여야 한다
   ```bash
   git status --porcelain            # " M src/static/notifications.ts" 한 줄
   git diff --name-only origin/main
   ```
2. id 규칙을 확인한다. 기존 id가 모두 남아 있어야 한다(삭제를 확인받은 경우는 예외). 중복이 없어야 하고, 새 id는 기존 최댓값보다 커야 한다
   ```bash
   diff <(git show origin/main:src/static/notifications.ts | grep -oP 'id: "\K\d+' | sort -n) \
        <(grep -oP 'id: "\K\d+' src/static/notifications.ts | sort -n)
   grep -oP 'id: "\K\d+' src/static/notifications.ts | sort | uniq -d   # 출력 없어야 함
   ```
3. 타입 검사와 공지 테스트를 실행한다
   ```bash
   npx tsc --noEmit
   npx vitest run src/utils/notifications.test.ts src/app/notices
   ```

## 4. 커밋 · PR

```bash
git add src/static/notifications.ts     # 이 파일만. git add -A / . 금지
git commit -m "chore: 공지 추가 - <제목>"   # 수정이면 "공지 수정", 끝에 Co-Authored-By 줄
git push -u origin "$BRANCH"
gh pr create --base main --head "$BRANCH" --title "chore: 공지 추가 - <제목>" --body "<공지 요약>"
```

PR을 검사한다. 기준은 base가 `main`이고 파일이 1개(`src/static/notifications.ts`)인 것이다. 커밋은 5단계에서 수정하면 여러 개가 될 수 있지만, squash merge라 main에는 하나로 들어간다.

```bash
gh pr view <N> --json baseRefName,files,commits,headRefOid \
  --jq '{base: .baseRefName, files: [.files[].path], commits: (.commits|length), head: .headRefOid}'
```

## 5. 미리보기 확인 (merge 전 필수)

Vercel이 PR 브랜치의 Preview 배포를 만든다. 로그인 없이 열린다.

```bash
HEAD=$(git -C "$WT" rev-parse HEAD)
gh api "repos/{owner}/{repo}/deployments?sha=$HEAD&environment=Preview" --jq '.[0].id'
gh api "repos/{owner}/{repo}/deployments/<id>/statuses" --jq '.[0] | {state, environment_url}'   # success 될 때까지 30초 간격, 최대 10분
```

- 사용자에게 `<environment_url>/notices`와 `<environment_url>/`(메인 맨 위 띠)를 알려 주고, **OK를 받은 뒤에만 merge한다**
  - 미리보기 주소는 도메인이 달라 읽음 기록이 없으므로, 최신 공지라면 띠가 보인다
  - 날짜가 지난 기록용 공지처럼 최신이 아닌 공지는 띠에 나오지 않는다
- 수정 요청이 오면 `$WT`에서 고치고 3단계 검사를 다시 한 뒤 커밋하고 push한다. 새 HEAD의 미리보기로 다시 확인받는다
- 취소하면 PR을 닫고(`gh pr close <N> --delete-branch`) worktree를 지운다

## 6. merge 와 main 검사

worktree를 먼저 지운 다음 `$REPO`에서 merge한다. worktree에 브랜치가 체크아웃돼 있으면 `--delete-branch`가 실패하기 때문이다.

```bash
git -C "$REPO" worktree remove --force "$WT"
cd "$REPO"
gh pr merge <N> --squash --delete-branch --match-head-commit <head>
git fetch origin
git rev-list --count "$MAIN_BEFORE"..origin/main      # 1이어야 함
git diff --name-only "$MAIN_BEFORE" origin/main      # src/static/notifications.ts 하나여야 함
```

- 개수가 1이 아니거나 다른 파일이 섞여 있으면 그 사이에 main이 따로 바뀐 것이다. 멈추고 사용자에게 어떤 커밋과 파일이 들어갔는지 보고한다

## 7. 배포 확인

main에 push되면 Vercel이 Production 배포를 만들고 GitHub deployment로 상태를 알린다.

```bash
SHA=$(git rev-parse origin/main)
gh api "repos/{owner}/{repo}/deployments?sha=$SHA&environment=Production" --jq '.[0].id'
gh api "repos/{owner}/{repo}/deployments/<id>/statuses" --jq '.[0].state'   # success 될 때까지 30초 간격, 최대 10분
curl -s https://newmantle.kr/notices | grep -c "<제목>"                       # 1 이상
```

10분이 지나도 `success`가 아니면 상태를 그대로 보고한다.

## 8. dev에 합치기

`$REPO`에서 한다. 현재 브랜치가 `dev`가 아니거나 `src/static/notifications.ts`에 커밋하지 않은 변경이 있으면 merge하지 않고 보고한다.

```bash
git diff --name-only dev...origin/main     # dev에 없는 main 변경: src/static/notifications.ts 하나여야 함
git merge --no-edit origin/main
```

- 충돌이 나면 `git merge --abort` 후 보고한다
- dev는 push하지 않는다. 사용자가 요청할 때만 push한다

## 보고

변경 사항 / 검토 필요 항목 / 검증 및 후속 작업 세 부분으로 보고한다. 다음을 포함한다.
- PR 링크, main 커밋
- 각 검사 결과 (파일 1개, id, tsc, 테스트, main 커밋 수, 배포 상태, 사이트 반영)
- dev merge 여부와 dev push가 필요한지
- ruleset이 꺼져 있었다면 그 사실
