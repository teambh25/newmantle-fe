# Supabase 사용 현황 요약 (2026-12-04)

> 마이그레이션이나 플랜 변경을 검토할 때 참고할 사용 패턴과 양. 하루 값은 `pg_stat_statements`·테이블 통계(2026-11-28 06:05 UTC 재시작 뒤 약 5.8일)를 하루로 나눈 값이다. 인스턴스 메모리·디스크 문제는 [plan.md](plan.md)에 있다.

## 1. 누가 무엇을 쓰나

| 쓰는 곳 | 경로 | 쓰는 것 |
|---|---|---|
| 프론트 (브라우저) | Supabase JS → Auth(GoTrue), Data API(PostgREST) | Google 로그인, 세션·토큰 갱신, `profiles` 닉네임 조회·등록 |
| 백엔드 (`newmantle-game`) | Postgres 직접 접속(풀러 Supavisor 경유) | 개인 통계용 `user_quiz_results` 조회, `outage_dates` 조회, 하루 1회 flush로 `user_quiz_results` 쓰기 |
| 백엔드 Redis (Supabase 밖) | — | 게임 진행·최근 7일 기록·게스트 기록. DB에는 flush로만 옮긴다 |

- 게임(추측·힌트·포기)은 Redis와 백엔드의 자체 JWT 검증만 써서, Supabase가 멈춰도 동작한다. 멈추는 것은 로그인·닉네임·개인 통계다
- 쓰지 않는 기능: Storage(버킷 0), Realtime(테이블·연결 0), pg_cron(확장 없음)
- 확장: `pg_net`, `pg_stat_statements`, `pgcrypto`, `uuid-ossp`, `supabase_vault`, `plpgsql`(대부분 Supabase 기본)

## 2. 데이터 크기

DB 전체 48MB (PostgreSQL 17.6).

| 테이블 | 행 수 | 크기 | 비고 |
|---|---|---|---|
| `auth.users` | 4,182 | 5MB | Google 4,181, 이메일 1. 최근 7일 로그인 246명, 30일 572명 |
| `auth.refresh_tokens` | 약 1,400 | 17MB | 폐기 토큰 정리 전이라 행 수보다 크다 |
| `auth.sessions` | 약 6,300 | 2.5MB | |
| `public.user_quiz_results` | 24,515 | 5MB | 사용자 4,059명, 2026-04-12부터. 최근 30일 약 3,000행 |
| `public.profiles` | 137 | 0.6MB | 닉네임 |
| `public.outage_dates` | 0 | — | 장애일 목록 |

## 3. 호출량 (하루)

| 역할 | 호출 | 평균 | 무엇 |
|---|---|---|---|
| Auth (`supabase_auth_admin`) | 약 13,500 | 1.4ms | 세션·토큰 조회와 갱신. WAL 하루 약 12MB로 쓰기 1위 |
| 풀러 (`pgbouncer`) | 약 5,500 | 3.8ms | 15초마다 도는 `get_auth` 등 Supavisor 내부 동작, 트래픽과 무관 |
| 프론트 (`authenticated`) | 약 1,600 | 2.5ms | 닉네임 조회 약 530, 닉네임 중복 확인 약 50, 닉네임 등록 약 23 |
| Data API (`authenticator`) | 약 1,100 | 1.0ms | PostgREST 내부(스키마 조회 등) |
| 백엔드 (`postgres`) | 약 700 | 13ms | 개인 통계 조회 약 43(평균 26ms, 최대 0.9초), `outage_dates` 약 43, flush |
| Supabase 관리 (`supabase_admin`) | 약 620 | 4.9ms | 메트릭 수집 등 |

쓰기 패턴:
- Auth: 토큰 갱신마다 `refresh_tokens` INSERT·UPDATE(하루 약 250건), 로그인마다 `users.last_sign_in_at` UPDATE. 새 로그인 세션 하루 약 43, 신규 가입 약 24
- 백엔드 flush: 하루 1회 08:30 UTC(17:30 KST), 날짜별 최대 1,000행씩 7개 날짜, 약 1,000행을 약 11초에
- 프론트: 닉네임 등록 하루 약 23건

## 4. 마이그레이션할 때 볼 점

- 데이터는 작다(48MB, 게임 기록 2.5만 행). 옮기는 양보다 Auth를 어떻게 할지가 크다
- Auth 의존이 가장 크다: Google OAuth 사용자 4,182명, 세션·토큰 갱신이 DB 호출의 대부분이다. 백엔드는 Supabase JWT를 자체 검증하므로 Auth를 바꾸면 백엔드 검증도 같이 바뀐다
- 게임 데이터 쪽 부하는 작다: 읽기는 하루 수백 건, 쓰기는 하루 1회 배치와 닉네임 등록뿐이다
- 인스턴스 자원 문제(Nano에서 메모리 부족)는 쿼리 양이 아니라 Supabase 기본 서비스 구성 때문이다. 옮길 곳을 고를 때는 쿼리 처리량보다 RAM 여유를 본다
