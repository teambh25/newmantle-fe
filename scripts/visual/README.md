# 화면 비교 (before/after) + 명도 대비 검사

어떤 변경 전후 화면을 찍어 픽셀 비교하고, **바뀐 화면만** 리포트에 펼쳐 보여준다. 같은 실행에서 after 화면의 글씨 명도 대비를 axe로 검사한다.

```bash
npm run visual                          # 마지막 커밋(HEAD) → 지금 작업 트리 (커밋 안 한 변경 확인)
npm run visual -- --base main           # main → 지금 작업 트리 (브랜치 전체 변경 확인)
npm run visual -- --base abc123 --head def456   # 두 커밋 비교
npm run visual -- --only main-settings,stats    # id에 이 글자가 들어간 화면만 찍기
```

리포트: `.visual/index.html` (브라우저로 연다). 요약은 `.visual/results.json`.

## 리포트 보는 법

- **바뀐 화면**: before / after / 차이(빨간 점) 세 장. after 이미지를 누르고 있으면 before로 바뀐다. 이미지를 누르면 원본 크기
- **명도 대비 기준 미달**: after에서 axe가 기준(일반 글씨 4.5:1, 큰 글씨 3:1)에 못 미친다고 판정한 글씨. before에도 같은 글씨·색으로 있었으면 "원래 있던", 아니면 "새로 생김"
- **자동으로 판정하지 못한 글씨**: 반투명 배경, 겹친 요소 위 글씨 등. 필요하면 눈으로 본다
- **안 바뀐 화면**: 이름만 접어 둔다. 여기 있는 화면은 볼 필요 없다
- 화면별로 "조작 실패"가 보이면 그 쪽에 버튼이 없어서 조작 없이 찍은 것이다 (예: before에 없는 메뉴)

## 어떻게 찍나

- before·after 소스를 각각 `~/.cache/newmantle-visual/builds/`에 풀어 `next build` 후 `next start`로 띄운다 (포트 4611·4612). 같은 소스는 빌드를 재사용하고, 마지막 실행의 before·after 두 개만 남긴다. 빌드 뒤 `.next/cache`는 지운다(두 개 합쳐 약 0.2G). 첫 실행은 빌드 때문에 3분쯤, 이후는 바뀐 쪽만 다시 빌드한다
- 작업 트리의 `.next`나 사용자 dev 서버(3000)는 건드리지 않는다
- **실제 서버로는 아무것도 보내지 않는다.** `.env`를 복사하지 않고, 게임 API·Supabase·피드백 주소를 가짜 서버(`fakeServer.mjs`, 포트 4610)로 넣어 빌드한다. Amplitude·Sentry 키는 비운다. 브라우저에서도 127.0.0.1 밖 요청은 막는다 (막은 주소는 리포트 맨 아래)
- 같은 실행에서 before·after는 같은 저장값(localStorage), 같은 시각(오늘 15:00 KST), 같은 화면 크기(390×844, 2배)로 찍는다. 화면이 멈출 때까지 다시 찍어 애니메이션으로 인한 가짜 차이를 막는다
- 라이트는 "다크를 고른 적 없는" 상태(저장값 없음), 다크는 다크 저장값을 넣은 상태다
- 로그인 화면은 가짜 Supabase 세션 쿠키로 만든다 (닉네임 있음 / 없음)

## 화면 추가

`screens.mjs`의 `SCREENS`에 항목을 추가한다.

- `storage`: localStorage 값. `RETURNING`(안내를 다 본 재방문자)에 덧붙이는 것이 기본
- 게임 기록은 개발 페이지와 같은 `src/app/dev/fixtures.ts`의 시나리오를 쓴다. 시나리오를 추가하면 `main-<id>` 화면이 자동으로 생긴다
- `action(page)`: 창 열기 등 조작. Playwright `page`로 역할·이름으로 찾는다
- `login`: `"named"` / `"unnamed"`
- 가짜 서버 응답(순위, 통계 달력 등)은 `fakeServer.mjs`

## 한계

- axe는 글씨만 검사한다. 아이콘·테두리·그래프 색 대비, 색끼리 구분되는지, 느낌은 사람이 본다
- 실제 휴대폰, 깜빡임·애니메이션 체감은 찍지 않는다
- before 쪽도 지금 `node_modules`로 빌드한다. 의존성 버전이 크게 다른 커밋과 비교하면 빌드가 실패할 수 있다
- 필요: 시스템 Chrome(`/usr/bin/google-chrome`, 다르면 `VISUAL_CHROME`), Node 22.18+ (`fixtures.ts`를 그대로 불러온다)
