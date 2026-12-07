# Decisions — DB 성능 — Supabase Disk IO budget 경고의 원인을 확정하고 줄인다

> 영향도: foundation(스펙 간) · significant(여러 부분) · local(단일 단위)
> 출처: user-suggested(사람 제안·사람 선택) · ai-suggested(AI 제안·사람 선택) · ai-selected(AI 제안·AI 선택)
> 상태: active · superseded by Dec-N · revoked

---

### Dec-1. 조치 전에 원인과 검증 방법부터 정한다
영향도: significant · 출처: user-suggested

문제 — 다른 대화에서 나온 실행 리스트(닉네임 캐싱, flush 분산, insert batching, RLS 수정)를 바로 시작할 것인가
옵션
  (A) 리스트 순서대로 바로 조치한다
  (B) 측정으로 원인을 확정하고, 해결 판정 기준을 정한 뒤 그 원인만 조치한다
선택 — B
근거 — 코드와 대조하면 리스트 일부의 대상이 맞지 않는다. 프론트·백엔드 어디에도 동작마다 insert하는 코드가 없고(트랜잭션 12만 회의 출처 불명), flush는 이미 1000건씩 묶는다. A는 효과 없는 조치에 시간을 쓰고, 여러 조치가 섞여 무엇이 효과였는지 구분할 수 없다. 2026-11-26 결정
영향 — Phase 0~2, Scope Out, Backlog
상태 — active

### Dec-2. 측정은 대시보드에서 하고, CLI는 재측정 때 쓸지 정한다
영향도: local · 출처: ai-selected

문제 — 기준값 측정을 Supabase CLI로 할 것인가, 대시보드로 할 것인가
옵션
  (A) Supabase CLI(`npx supabase inspect`)를 설치해 Claude가 실행한다
  (B) 대시보드 Reports와 SQL Editor에서 사용자가 실행한다
선택 — B
근거 — 판정에 가장 중요한 Disk IO·Memory·Swap 그래프는 CLI로 볼 수 없어 어차피 대시보드가 필요하다. SQL Editor는 설치와 접속 문자열 없이 바로 된다. A는 운영 DB 비밀번호를 이 환경에 둬야 한다. 조치 전후를 같은 명령으로 비교할 때는 A가 편하므로 재측정 때 다시 정한다
영향 — Phase 0, Phase 2, Prerequisites
상태 — superseded by Dec-4

### Dec-3. 별도 worktree 없이 메인 작업 폴더의 `db-perf` 브랜치에서 한다
영향도: local · 출처: user-suggested

문제 — 이 작업을 어디서 할 것인가
옵션
  (A) 별도 worktree (`~/.herdr/worktrees/newmantle-fe/db-perf`)
  (B) 메인 작업 폴더에서 `feat/amplitude`를 기준으로 `db-perf` 브랜치를 만든다
선택 — B
근거 — 이번 작업은 대부분 대시보드 측정이라 코드 변경이 적고, 별도 worktree는 `npm install`부터 필요했다. 2026-11-26 사용자가 worktree를 지우고 결정
영향 — 작업 위치. `feedback-migration`, `minor` worktree와는 파일이 겹치지 않는다
상태 — active

### Dec-4. Supabase CLI를 지금 연결해 SQL 측정에 쓴다
영향도: local · 출처: user-suggested

문제 — 2차 측정부터 SQL 진단을 CLI로 할 것인가, 계속 SQL Editor로 할 것인가
옵션
  (A) 계속 SQL Editor에서 사용자가 실행하고 결과를 붙여 넣는다
  (B) Supabase CLI를 설치·link해 `supabase inspect db`로 Claude가 실행한다
선택 — B
근거 — 2026-11-27 사용자가 결정. 연결 수, 오래 열린 트랜잭션처럼 반복해서 볼 값이 늘었고, 조치 전후를 같은 명령으로 비교할 수 있다. Swap·디스크 바이트는 CLI로 볼 수 없어 메트릭 엔드포인트(`snap-metrics.sh`)와 대시보드는 계속 쓴다. 실제로는 link 없이 `supabase db query --remote=<ref> --read-only`로 실행한다(v3.4.0에는 `--linked`가 없음)
영향 — Phase 0 2차 측정, Phase 2 재측정. CLI 작업 폴더는 저장소 밖 `~/Desktop/newmantle/supabase-cli`에 둔다(`feedback-migration`의 `supabase/` 폴더와 겹치지 않게). 로그인 토큰은 GNOME keyring에 있고 DB 비밀번호는 저장하지 않는다. 대화·저장소에 남기지 않는다. 쓰기 명령은 쓰지 않는다
상태 — active

### Dec-5. 첫 조치로 프로젝트 재시작을 해 본다
영향도: local · 출처: user-suggested

문제 — 메모리 부족에 대한 첫 조치를 무엇으로 할 것인가
옵션
  (A) 바로 Micro(1GB)로 업그레이드한다
  (B) 프로젝트를 재시작하고 전후 메트릭을 비교한다
  (C) Postgres 메모리 설정(shared_buffers 등)을 줄인다
선택 — B
근거 — 2026-11-27 사용자가 결정. 무료이고 금방 끝나며, 결과로 원인이 갈린다. 크게 줄면 8개월 무재시작 동안 쌓인 메모리 증가가 원인이고, 그대로면 서비스 기본 사용량이 Nano에 비해 큰 것이라 A가 필요하다. A는 비용이 들어 B 결과를 보고 정한다. C는 무료 플랜에서 바꿀 수 있는지와 효과가 확인되지 않았다
영향 — Phase 1. 재시작하면 커널 누적 카운터가 0부터 다시 시작하므로 재시작 직전 스냅샷이 필요하다
상태 — active

### Dec-6. 해결 판정 목표를 Nano 기본치 기준으로 잡는다
영향도: local · 출처: ai-selected

문제 — Verification의 목표 수치를 무엇으로 정할 것인가
옵션
  (A) 기준값 대비 비율(예: 디스크·Swap 50% 감소)
  (B) 디스크는 Nano 기본치(5MB/s·250 IOPS) 이하, Swap은 하루 10GB 이하, 쿼리 평균 시간은 기준값의 절반 이하
선택 — B
근거 — budget은 기본치를 넘는 만큼만 줄어든다. 기준값(12.2MB/s·493 IOPS)에서 50% 줄어도 6.1MB/s로 여전히 기본치 위라 budget이 계속 줄 수 있어, A는 통과해도 경고가 다시 올 수 있다. Swap 10GB는 thrashing이 거의 없는 수준으로 잡은 참고값이고 근거가 약하다. 쿼리 최대값은 재시작 후에도 누적될 수 있어 평균만 쓴다. 2026-11-27 18:13 기준값을 보고 정했다
영향 — plan.md Verification 해결 판정, Phase 1·2
상태 — superseded by Dec-7

### Dec-7. 디스크·Swap 목표를 기준값 대비 50% 감소로 바꾼다
영향도: local · 출처: user-suggested

문제 — `nvme1n1`이 기본치(5MB/s)를 넘는데도 balance가 오를 때, 디스크·Swap 목표를 무엇으로 잡을 것인가
옵션
  (A) 기준값 대비 비율: 디스크·Swap 50% 이상 감소, 쿼리 평균 시간 절반 이하
  (B) Dec-6처럼 Nano 기본치(5MB/s·250 IOPS) 이하
선택 — A
근거 — 2026-11-27 사용자 지적. 10:46→18:13 구간의 `nvme1n1`은 12.2MB/s·493 IOPS로 기본치의 2배가 넘었지만, 같은 날 balance는 33%에서 44%로 올랐다. 그러니 `nvme1n1` 처리량을 budget 계산값으로 볼 수 없고, B의 절대 기준에는 근거가 없다. 판정의 중심은 balance 추이와 경고 메일이다. 디스크·Swap 수치는 조치 전후 비교용이라 비율로 본다. 50%는 근거가 약한 임의값이다
영향 — plan.md Verification 해결 판정, 1-1 budget 해석. Dec-6을 대체한다
상태 — active

### Dec-8. 점검 공지는 사용자가 영향을 받는 기능으로 적는다
영향도: local · 출처: user-suggested

문제 — 프로젝트 재시작(Phase 1) 공지에서 점검 대상을 무엇으로 표현할 것인가
옵션
  (A) 내부 구성요소: 서버 점검, DB 점검
  (B) 사용자가 영향을 받는 기능: 로그인·통계 점검
선택 — B
근거 — 2026-11-28 사용자 결정. 재시작 중에도 게임(추측·힌트·포기)은 Redis와 로컬 JWT 검증만 써서 동작하고, 멈추는 것은 로그인·닉네임 표시·개인 통계다. "서버 점검"은 게임 전체가 멈춘다고 읽혀 본문과 어긋나고, "DB 점검"은 사용자가 무엇이 안 되는지 알 수 없다. 메인 띠에는 제목만 보이므로 제목에 영향 받는 기능을 적는다
영향 — `src/static/notifications.ts` 점검 공지. 이후 재시작·업그레이드 공지에도 같은 기준을 쓴다
상태 — active

### Dec-9. 업그레이드하지 않고 지켜본다
영향도: significant · 출처: ai-suggested

문제 — 재시작 효과가 약 20%에 그쳤을 때 다음 조치를 무엇으로 할 것인가
옵션
  (A) 지켜본다. balance와 경고 메일 간격을 보고, 업그레이드 기준(Phase 1)에 걸리면 업그레이드한다. 경고 메일이 오면 재시작을 응급조치로 쓴다
  (B) Backlog 정리(중복 인덱스, 오래된 토큰, 닉네임 캐싱 등)를 먼저 한다
  (C) 바로 Micro로 업그레이드한다
선택 — A
근거 — 2026-11-30 사용자가 결정. 경고 메일은 약 한 달에 한 번이고, balance가 0까지 간 적이 없으며 86%까지 회복했다. 메모리 부족은 Supabase가 한 인스턴스에서 띄우는 기본 서비스 때문이라 이쪽에서 줄일 수 없다. 그래서 늘 빠듯한 상태에서 가끔 생기는 I/O 증가 기간이 문제다. B는 메모리 부족에 효과가 작다. C는 확실하지만 비용이 들고, 지금 실제 장애가 없다
영향 — plan.md Phase 2, Phase 1 업그레이드 기준, Backlog
상태 — superseded by Dec-13

### Dec-10. 닉네임 설정 창과 헤더가 조회 결과를 어떻게 같이 쓰나
영향도: local · 출처: ai-suggested

문제 — 헤더와 닉네임 설정 창이 각자 본인 프로필을 조회한다. 어떻게 한 번으로 줄일까
옵션
  (A) 설정 창도 `useAuthUser`를 써서 이미 있는 "진행 중인 조회 공유"에 합류한다
  (B) A에 더해 페이지 수명 동안 모듈 캐시를 둔다
  (C) React Context Provider로 나눠 준다
선택 — A
근거 — 2026-11-30 사용자가 확인. 홈에서 둘은 같은 렌더에 마운트되어 A만으로 1번이 된다. B는 캐시를 비울 시점(로그인·로그아웃·저장)과 테스트 사이 초기화가 필요하고, 효과는 페이지 이동 때뿐이다. C는 여러 화면과 그 테스트에 Provider를 감싸야 한다
영향 — `src/hooks/useAuthUser.ts`, `src/components/NicknameSetupModal.tsx`, optimizations.md 닉네임 조회
상태 — active

### Dec-11. 닉네임 저장 뒤 새 닉네임을 어떻게 반영하나
영향도: local · 출처: ai-suggested

문제 — 지금은 저장 뒤 새로고침으로 다시 조회한다. 유지할까, 값을 바로 넘길까
옵션
  (A) 새로고침을 유지한다
  (B) 저장에 성공하면 마운트된 `useAuthUser`에 새 닉네임을 알리고 새로고침하지 않는다
선택 — B
근거 — 2026-11-30 사용자가 선택. 저장한 값을 이미 알아 다시 조회할 필요가 없고, 게임 화면 전체를 다시 불러오지 않는다. 닉네임을 보여 주는 곳은 모두 `useAuthUser`를 거쳐서, 새로고침의 "어디든 갱신되는" 장점이 지금은 없다. A는 코드가 한 줄이지만 저장마다 재조회와 깜빡임이 생긴다. 계정당 처음 한 번이라 실제 차이는 작다
영향 — `src/hooks/useAuthUser.ts`(`notifyNicknameSaved`), `src/components/NicknameSetupModal.tsx`, optimizations.md 닉네임 조회
상태 — active

### Dec-12. 미들웨어의 `auth.getUser()` 호출을 어떻게 줄이나
영향도: local · 출처: ai-suggested

문제 — 미들웨어가 정적 이미지를 뺀 거의 모든 요청(페이지 HTML, 링크 prefetch·화면 이동 RSC, `public/fonts` 폰트, `/auth/callback`)에서 `getUser()`를 부른다. 로그인 사용자는 요청마다 Auth(GoTrue)에 `/user`를 보낸다. 결과는 쓰지 않고 만료 토큰 갱신만 의미가 있다
옵션
  (A) matcher를 좁힌다(폰트 제외, prefetch는 헤더로 거른다)
  (B) `getClaims()`로 바꾼다
  (C) `getSession()`으로 바꾼다
  (D) 미들웨어를 없앤다
선택 — D
근거 — 2026-11-30 사용자가 선택. Next 서버에서 로그인 정보를 쓰는 곳이 없다. 화면은 모두 클라이언트 컴포넌트이고, `/auth/callback`은 기존 세션 없이 code를 세션으로 바꾸기만 한다. 권한 검증은 게임 서버(HS256 JWT 로컬 검증)와 RLS가 하고, 토큰 갱신은 브라우저 Supabase 클라이언트가 한다. 그래서 없애도 잃는 검증이 없고 Auth 호출이 0이 된다. A는 페이지 요청마다 1번이 남는다. B는 프로젝트 서명 키가 HS256이라 내부에서 `getUser()`로 돌아가 효과가 없고, 비대칭 키로 바꾸려면 게임 서버 검증도 고쳐야 한다. C는 검증 없는 값을 서버에 남겨 나중에 권한 판단에 잘못 쓰일 수 있다
영향 — `src/middleware.ts`, `src/utils/supabase/middleware.ts` 삭제, optimizations.md 미들웨어 `getUser`. 나중에 서버 컴포넌트에서 사용자 정보가 필요해지면 미들웨어를 다시 두고 B를 쓴다(비대칭 키 전환 포함)
상태 — active

### Dec-13. 원인을 Supabase 기본 서비스의 메모리 부족으로 두고, 실제 영향이 생길 때 업그레이드나 마이그레이션을 정한다
영향도: significant · 출처: user-suggested

문제 — 세 번째 경고(12-02) 뒤 경고 간격이 27일에서 7일로 짧아져 Dec-9의 업그레이드 기준에 걸렸다. 원인은 끝까지 좁히지 못했고, 앞으로 DB를 더 쓰는 기능(캘린더 범위 확대, 연속일 수 조회)을 넣을 계획이다
옵션
  (A) 지금 Micro로 업그레이드한다
  (B) Supabase를 떠나 다른 DB·Auth로 옮긴다
  (C) 원인을 Supabase 기본 서비스의 메모리 부족으로 두고, 새 기능은 지금 수준의 쿼리로 넣는다. 기준을 경고 메일이 아니라 실제 영향으로 바꾸고, 걸리면 업그레이드나 마이그레이션을 그때 정한다
선택 — C
근거 — 2026-12-04 사용자가 결정. 우리 쿼리가 일으키는 I/O는 인스턴스 I/O의 0.01% 미만이고, Auth 조회를 53% 줄여도 Disk I/O가 그대로였다. 흔한 다른 원인(flush·checkpoint, WAL 아카이빙, idle 트랜잭션, replication slot, prepared transaction, autovacuum, Swap 잔류, 트래픽)도 모두 아니었다. 프로그램별 메모리는 볼 수 없어 원인은 제외로 남은 결론이고, balance가 특정 날 떨어지는 이유도 모른다. 그래도 우리 코드로 풀 문제가 아니라는 점은 확실하다. budget을 다 써도 디스크가 기본치로 묶여 느려지는 것이고, 게임(추측·힌트·포기)은 Redis와 자체 JWT 검증으로 돌아가 멈추는 것은 로그인·닉네임·개인 통계뿐이다. A는 확실하지만 지금 실제 영향이 없다. B는 Auth(Google 사용자 4,182명)까지 옮겨야 해 이 문제에 비해 크다(사용 현황은 usage-summary.md)
영향 — plan.md 결론·Phase 2(업그레이드·마이그레이션 기준, 새 기능을 넣을 때). 경고 메일은 기록만 한다. 메모리를 새로 쓰는 변경은 배포 전후 스냅샷을 비교한다
상태 — active
