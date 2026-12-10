# DB 성능 — 간단한 최적화 기록
> 메모리 부족(plan.md 결론)에는 효과가 작지만, 불필요한 요청을 줄이는 간단한 정리를 여기 모은다. 항목은 plan.md 7. Backlog에서 가져온다. 효과는 Disk I/O가 아니라 요청 수로 확인한다

## 닉네임 조회
- 진행: [x] 완료 (2026-11-30), dev 서버 확인 완료. 운영 배포 2026-12-01 00:00 KST, 운영에서 로그인·닉네임 표시 확인
- 배경: 홈을 열 때마다 헤더(`useAuthUser`)와 닉네임 설정 창(`NicknameSetupModal`)이 각자 본인 프로필을 조회했다. 닉네임을 저장한 뒤에는 새로고침으로 다시 조회했다
- 바꾼 것
  - 닉네임 설정 창도 `useAuthUser`를 써서 헤더와 진행 중인 조회 하나를 같이 쓴다. 홈 로드당 조회가 1번이 된다 (Dec-10)
  - `useAuthUser`가 닉네임 상태(있음 / 프로필 없음 / 조회 실패)를 돌려준다. 조회가 실패하면 창을 열지 않고, 프로필이 없으면 여는 동작은 그대로다
  - 닉네임을 저장하면 새로고침하지 않고, 마운트된 `useAuthUser`에 새 닉네임을 알려 헤더에 바로 보인다. 저장 뒤 조회가 0번이 된다 (Dec-11)
- 테스트
  - 로그인했고 프로필이 없는 상태 → 메인 화면을 열고 닉네임을 입력해 저장한다 → 닉네임 설정 창이 닫히고 헤더 닉네임 버튼이 새 닉네임으로 바뀐다 (`src/app/nicknameFetch.test.tsx`)
  - 조회 실패·프로필 없음은 기존 `NicknameSetupModal.test.tsx`가 확인한다
  - 조회 횟수는 기능이 아니라서 테스트하지 않는다
- 직접 확인 (dev 서버)
  - 로그인한 채 홈을 연다 → 네트워크 탭에 `profiles` 닉네임 조회가 1번 찍힌다
  - 프로필이 없는 계정으로 닉네임을 저장한다 → 창이 닫히고 헤더 닉네임이 바뀐다
- 효과 확인: 배포 뒤 `pg_stat_statements`에서 닉네임 조회의 하루 호출 수를 배포 전과 비교한다. 기준: 재부팅(11-28) 뒤 누적 1,407회, 하루 약 620회(`metrics/sql-20261130-pre-deploy.csv`)
- 결과 (배포 뒤 48시간): 하루 617 → 551회(−11%). 같은 기간 로그인 사용자의 홈·통계 방문이 하루 약 82 → 129회(+57%, Amplitude `logged_in`)로 늘어 총량에서는 효과가 가려졌다. 방문 1회당으로는 약 7.5 → 4.3회(−43%)로, 홈 로드당 2번 → 1번에 맞는다. 방문당 4회 남짓은 Amplitude 누락(광고 차단)이나 헤더 컴포넌트가 따로 마운트될 때의 재조회로 보이며 확인하지 않았다. 하루 약 550회·평균 2ms라 추가 조치는 하지 않는다
- 하지 않은 것: `getUser`를 `getSession`으로 바꾸기
- 나중에 바뀐 것 (상단바 작업, 배포 전): 페이지를 옮길 때(새로고침 없이 다시 마운트) 로그인 정보와 닉네임을 다시 받지 않는다. 처음에는 DB 효과가 작아 하지 않았지만, 옮길 때마다 상단바 닉네임이 늦게 뜨는 문제 때문에 넣었다 (docs/tasks/ui/header/decision.md "페이지를 옮길 때 로그인 정보 다시 받지 않기"). 목적은 화면이다. 위 결과에서 방문당 4회 남짓으로 남은 조회 중 다시 마운트될 때의 재조회 몫이 같이 줄 수 있다
- 헷갈리기 쉬운 것: 통계 작업(docs/specs/stats-improvement)의 통계 조회 캐시는 게임 서버 통계 API를 다시 받지 않는 캐시라 닉네임 조회와 관계없다

## 중복 인덱스 삭제
- 진행: [x] 완료 (2026-11-30, 사용자가 대시보드에서 `DROP INDEX CONCURRENTLY` 실행)
- 배경: `user_quiz_results`의 `idx_user_quiz_results_user_id`(user_id, 400 kB)는 `uq_user_quiz_date`(user_id, quiz_date)가 같은 역할을 한다. 사용 횟수 1회 대 2,896회였다
- 백엔드 영향 없음
  - 정의는 `db/create_tables.sql`에만 있었고 dev 커밋 `2965724`에서 지웠다. ORM 모델에는 처음부터 없었고, 배포·앱 시작 때 이 SQL을 실행하지 않아 다시 배포할 필요가 없다
  - 조회 `WHERE user_id = ? ORDER BY quiz_date`와 저장 `ON CONFLICT (user_id, quiz_date)` 모두 uq로 처리된다
- 확인: 삭제 뒤 인덱스 목록에 없고, 조회 계획이 `Index Scan using uq_user_quiz_date`로 나온다
- 주의: dev가 main에 머지되기 전 main 버전의 `create_tables.sql`을 운영에 실행하면 인덱스가 다시 생긴다
- 되돌리기: `CREATE INDEX CONCURRENTLY idx_user_quiz_results_user_id ON public.user_quiz_results (user_id);`

## 미들웨어 `getUser`
- 진행: [x] 완료 (2026-11-30), dev 서버 로그인 흐름 확인 완료. 운영 배포 2026-12-01 00:00 KST, 운영에서 로그인·새로고침 뒤 로그인 유지·통계 페이지 이동 확인
- 배경: Supabase 예제를 그대로 쓴 미들웨어가 정적 이미지를 뺀 거의 모든 요청(페이지 HTML, 링크 prefetch·화면 이동 RSC, 폰트, `/auth/callback`)에서 `auth.getUser()`를 불렀다. 로그인 사용자는 요청마다 Auth 서버에 `/user`를 보냈고, 결과는 아무 데도 쓰지 않았다. 게임 API 요청은 브라우저가 게임 서버로 바로 보내 미들웨어와 무관하다
- 바꾼 것: 미들웨어(`src/middleware.ts`, `src/utils/supabase/middleware.ts`)를 없앤다. Next 서버의 Auth 호출이 0이 된다 (Dec-12)
  - 쓰이지 않던 서버 로그아웃 액션 `src/app/auth/actions.ts`도 지운다. 로그아웃은 `useAuthUser`가 브라우저에서 한다
  - 토큰 갱신은 브라우저 Supabase 클라이언트가 한다(자동 갱신, 만료 시 `getSession()`이 먼저 갱신)
  - 권한 검증은 그대로 게임 서버(JWT 로컬 검증)와 RLS가 한다
- 테스트: 지운 코드에 앱 로직이 없어 새 테스트는 없다. 기존 테스트가 통과하는지만 본다
- 직접 확인 (dev 서버)
  - 로그아웃 상태에서 구글 로그인 → 콜백 뒤 홈에서 로그인 상태로 보인다
  - 로그인한 채 홈과 통계를 오간다 → 네트워크 탭에 Next 서버 응답 지연이 없고, 브라우저의 `auth/v1/user`는 홈 로드당 1번이다
  - 로그아웃하면 홈이 게스트 상태로 보인다
  - 액세스 토큰이 만료된 뒤(1시간 넘게 둔 탭) 단어를 제출한다 → 401 없이 결과가 나온다
- 효과 확인: 배포 뒤 `pg_stat_statements`에서 `supabase_auth_admin`의 사용자·`sessions` 조회 하루 호출 수를 배포 전과 비교한다. 기준: 하루 약 2,400·2,900회. 토큰 갱신은 실제 교체 수(`refresh_tokens` 폐기 UPDATE, 하루 약 170회)로 보고, 이 값은 줄지 않아야 정상이다. `refresh_tokens` FOR UPDATE 조회(하루 약 750회)에는 미들웨어가 같은 토큰을 겹쳐 조회한 몫이 섞여 있어 줄어도 된다
- 결과 (배포 뒤 48시간, 12-01 00:00~12-03 00:06): 사용자 조회 하루 2,378 → 1,115회(−53%), `sessions` 조회 2,868 → 1,335회(−53%). 실제 토큰 교체는 168 → 244회로 줄지 않아 갱신은 정상이다. 새 로그인이 40 → 57회로 늘었지만 늘어난 몫은 신규 가입이고, 기존 사용자 로그인은 하루 13·22회로 배포 전 범위(12~21회)와 같아 강제 로그아웃 흔적은 없다. Disk I/O·Swap은 변화 없다
- 하지 않은 것: `getClaims()`(HS256이라 효과 없음), matcher 좁히기, 브라우저 `useAuthUser`의 `getUser()` 변경

## JWT 만료 시간
- 진행: [-] 바꾸지 않음 — 1시간 유지 (2026-12-04, 사용자 결정)
- 배경: Auth가 DB 호출의 약 59%, WAL 쓰기의 약 89%라 토큰 갱신을 줄이려고 access token 만료(기본 1시간)를 1일로 늘리는 것을 검토했다. 이 설정은 access token만 바꾸고, refresh token은 시간 만료 없이 쓸 때마다 교체되는 그대로다
- 바꾸지 않는 이유
  - 사용 패턴이 하루 한 번 들어와 5~6분 플레이하는 것이라, 1시간에서도 방문당 갱신은 들어올 때 1번뿐이다(최근 7일 367명이 1,469번, 한 사람당 주 약 4번). 1일이면 방문당 약 0.5번이 되어 하루 약 100~150번(Auth 쿼리 약 700~1,000번, Auth 호출의 5~8%) 줄 뿐이고, 없애려면 2일 이상이 필요하다
  - Disk I/O에는 효과가 없다. 미들웨어 정리로 Auth 조회를 53% 줄였을 때도 Disk I/O·Swap은 그대로였다
  - Supabase가 느릴 때 게임이 덜 끊기는 이점도 없다. 홈을 열 때마다 `useAuthUser`의 `getUser()`가 Auth를 부르므로, 이 이점은 `getSession()` 전환과 함께해야 생긴다
  - access token은 폐기할 수 없어, 로그아웃 전에 새어 나간 토큰이 만료까지 통한다(게임 서버·PostgREST는 서명과 만료만 본다). 이 구간이 1시간에서 1일로 늘어난다
- 다시 볼 때: 사용 패턴이 길어지거나(오래 켜 두는 사용자가 많아짐), Supabase 불안정에 대비해 `getSession()` 전환을 할 때 같이 검토한다

## flush 같은 값 UPDATE 생략
- 진행: [x] 운영 배포 2026-12-07 16:54 KST 무렵(백엔드 DB 연결이 새로 생긴 시각. 서버만 재시작했고 Postgres 누적값은 이어진다), 백엔드 dev 커밋 `d20bec3`
- 배경: 하루 1회 flush가 최근 7일 기록을 날짜마다 upsert해서, 값이 그대로인 행도 매일 UPDATE했다. D-3~D-7은 대부분 바뀌지 않아 WAL·dead tuple만 남겼다
- 바꾼 것 (백엔드): `status`·`guess_count`·`hint_count` 중 하나라도 다를 때만 UPDATE한다. 로그에 실제로 쓴 행 수(`written`)를 남긴다. API 응답 형식은 그대로라 Airflow는 바꾸지 않는다
- 배포 직전: `pg_stat_user_tables`의 `user_quiz_results` `n_tup_upd`를 기록한다. 2026-12-07 16:37 KST에 기록했다(`metrics/sql-20261207-pre-server-deploy-*.csv`)
- 배포 뒤 첫 flush (정확성)
  - Airflow DAG 7개 날짜가 모두 성공하고, `flushed_count`가 이전과 비슷하다
  - 운영 `logs/app.log`의 `written`: D-1·D-2는 어느 정도 나오고 D-3~D-7은 0 근처(게스트 연동이 있으면 조금). `written`이 `flushed`보다 크면 이상이다
  - 어제 플레이한 계정 하나의 `user_quiz_results` 행이 Redis 어제 기록과 같다
- 효과 확인 (며칠 뒤, 읽기 전용)
  - `pg_stat_statements`에 WHERE가 붙은 새 항목이 따로 잡힌다(초기화 불필요). 예전 항목과 1회당 `rows`·`wal_bytes`·`shared_blks_dirtied`를 비교한다. `rows`·`wal_bytes`는 크게 줄어야 한다. 같은 값이어도 행 잠금이 기록되므로 `shared_blks_dirtied`는 덜 줄 수 있다
  - `n_tup_upd`의 하루 증가량이 `written` 합계 수준으로 줄었다
  - Disk IO 그래프로는 판단하지 않는다. Postgres I/O가 인스턴스 I/O의 0.01% 미만이라 변화가 보이지 않는다
- 결과 (배포 뒤 첫 flush, 2026-12-07 17:30 KST): 배포 전은 Postgres 시작(11-28) 뒤 flush 9회 평균이다. upsert 문은 배치 크기마다 따로 잡혀(예전 45종, 새 7종) 합산했다

  | flush 1회당 | 배포 전 | 배포 뒤 |
  |---|---|---|
  | upsert calls | 7 | 7 |
  | rows | 974 | 139 (−86%) |
  | `n_tup_upd` | 약 834 | 6 |
  | `n_tup_ins` | 약 140 | 133 |
  | `wal_bytes` | 1.02MB | 0.70MB (−31%) |
  | `shared_blks_dirtied` | 323 | 299 (−7%) |
  | 실행 시간 합계 | 약 800ms | 667ms |

  - 같은 값 UPDATE가 거의 없어졌다. 새 행(ins)은 평소와 같다. `wal_bytes`·`dirtied`가 rows만큼 줄지 않는 것은 INSERT 몫이 그대로이고 바뀌지 않은 행에도 잠금이 기록되기 때문으로, 예상과 같다
  - flush 1회만 본 값이다. 며칠 뒤 같은 방식으로 다시 재서 평균을 본다
  - 정확성 확인(Airflow 성공, `written`, 계정 하나의 행 비교)은 백엔드 쪽에서 한다. 여기서는 하지 않았다

## `outage_dates` 캐시
- 진행: [x] 운영 배포 2026-12-07 16:54 KST 무렵, 백엔드 dev 커밋 `8f6af6e`
- 배경: `/v2/stats` 요청마다 `outage_dates`를 DB에서 읽었다(하루 약 40회, 평균 2.7ms)
- 바꾼 것 (백엔드): Redis에 6시간 캐시한다
- 효과 확인: `pg_stat_statements`의 `SELECT outage_dates.date FROM outage_dates ...` calls가 `/v2/stats` 전체 기록 SELECT calls보다 훨씬 적게 는다
- 결과 (16:37 → 18:34 KST): `/v2/stats` 전체 기록 SELECT +5회 동안 `outage_dates` SELECT +1회(배포 뒤 첫 캐시 채움으로 보인다). 같은 때 `outage_dates`가 0행에서 2행이 되었다. 표본이 작아 며칠 뒤 다시 본다
- 다음 측정: FE가 결과 페이지에서 `GET /v2/stats/streak`를 부르기 시작한 뒤, `user_quiz_results` SELECT calls 증가량을 본다(백엔드 추정: 요청의 약 5%가 최근 7일 밖까지 이어져 DB를 읽는다). 서버 배포 뒤 기준은 18:34 KST 기록(`metrics/sql-20261207-1834-post-server-deploy-*.csv`)이다

## 백엔드 DB 풀 크기
- 진행: [ ] 검토 중 (2026-12-04)
- 배경: 운영 백엔드는 워커마다 `DB_POOL_SIZE=5`, `DB_MAX_OVERFLOW=5`이고 워커가 2개라 연결 상한이 20개다. 풀은 반납된 연결을 워커마다 pool_size개까지 열어 두므로, 요청이 몰린 뒤 최대 10개가 계속 남을 수 있다. 풀러가 session 모드라 백엔드 연결 하나가 Postgres 연결 하나를 잡고, 쉬는 연결도 하나에 몇 MB를 쓴다(일반적인 값, 이 인스턴스에서 재지 않음). 메모리가 이미 RAM보다 많이 잡힌 인스턴스라 늘어난 만큼 파일 재읽기가 는다
- 실제 사용: 2026-12-04 DB에 열린 백엔드 연결은 2개(쉬는 상태)다. DB를 쓰는 것은 개인 통계 조회(하루 약 43회)와 하루 1회 flush뿐이고 둘 다 연결을 하나씩 순서대로 쓴다. 게임 API는 DB를 쓰지 않는다
- 제안: `DB_POOL_SIZE=2`, `DB_MAX_OVERFLOW=2`(상한 8, 계속 남는 연결 최대 4). 지금 영향은 없고 비용 없는 예방책이다
- 바꾸면 확인: 재시작 뒤 DB의 백엔드 연결 수가 2~4개 안이고, 통계 조회·flush에 풀 대기 시간 초과(`pool_timeout` 10초) 오류가 없다
- 백엔드 할 일 문서: `newmantle-game`의 `docs/todo/db-pool-settings.md`
