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
  - 로그인했고 프로필이 없는 상태 → 메인 화면을 열고 닉네임을 입력해 저장한다 → 닉네임 설정 창이 닫히고 헤더에 새 닉네임이 보인다 (`src/app/nicknameFetch.test.tsx`)
  - 조회 실패·프로필 없음은 기존 `NicknameSetupModal.test.tsx`가 확인한다
  - 조회 횟수는 기능이 아니라서 테스트하지 않는다
- 직접 확인 (dev 서버)
  - 로그인한 채 홈을 연다 → 네트워크 탭에 `profiles` 닉네임 조회가 1번 찍힌다
  - 프로필이 없는 계정으로 닉네임을 저장한다 → 창이 닫히고 헤더 닉네임이 바뀐다
- 효과 확인: 배포 뒤 `pg_stat_statements`에서 닉네임 조회의 하루 호출 수를 배포 전과 비교한다. 기준: 재부팅(11-28) 뒤 누적 1,407회, 하루 약 620회(`metrics/sql-20261130-pre-deploy.csv`)
- 하지 않은 것: 페이지 이동(홈↔통계)마다 다시 조회하지 않게 하는 캐시(효과가 작다), `getUser`를 `getSession`으로 바꾸기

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
- 하지 않은 것: `getClaims()`(HS256이라 효과 없음), matcher 좁히기, 브라우저 `useAuthUser`의 `getUser()` 변경
