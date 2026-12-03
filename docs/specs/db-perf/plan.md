# DB 성능 — Supabase Disk IO budget 경고의 원인을 확정하고 줄인다
> 측정으로 원인을 먼저 확정하고, 그 원인에 맞는 조치만 한 뒤 같은 방식으로 다시 재서 효과를 본다 (Dec-1)

## 결론 (2026-11-30)
- 원인: 메모리 부족으로 인한 thrashing이다. Nano(RAM 411MB)에서 Supabase 기본 서비스들이 잡은 메모리가 RAM의 약 3배(Committed 약 1.2~1.3GB)라, Swap과 파일 재읽기가 디스크 I/O의 거의 전부다. Postgres 쿼리가 직접 일으킨 디스크 읽기는 248일 합계 약 5MB다
- 재시작 효과: VM을 재부팅해도 평일 I/O는 약 20%만 줄었다. 쌓인 메모리는 일부이고, 대부분은 Nano에 비해 큰 기본 사용량이다
- 조치: 업그레이드하지 않고 지켜본다 (Dec-9). 경고 메일은 약 한 달에 한 번이고, balance는 0까지 간 적이 없으며 86%까지 회복했다

## 1. Context
- 배경
  - Disk IO budget 소진 경고 메일 2회: 2026-10-29 13:25, 2026-11-25 11:16 (KST). Memory commitment SEVERE는 메일이 아니라 대시보드에서 따로 본 것이다
  - 프론트와 백엔드(`newmantle-game`)가 같은 Supabase 프로젝트(Postgres + Auth)를 쓴다
- 외부 제약
  - 무료 플랜 Nano: RAM 0.5GB(사용 가능 411MB), Swap 1GB, 기본 처리량 5MB/s·250 IOPS
  - 인스턴스 셸 접속이 안 된다. 프로세스별 메모리를 볼 수 없어 재시작 같은 전후 비교로 간접 판단한다
  - budget 계산 방식은 모른다. 디스크가 12.2MB/s(기본치의 2배)일 때도 balance가 올랐다 (Dec-7)
  - 읽기 전용으로만 측정한다. CLI는 `--read-only`, 작업 폴더는 저장소 밖(`~/Desktop/newmantle/supabase-cli`), 키·토큰·접속 문자열은 대화·저장소·출력에 남기지 않는다 (Dec-4)
  - 재시작·DB 변경은 사용자가 대시보드에서 한다. DB 변경은 `feedback-migration` 적용 시점과 겹치지 않게 한다
  - 백엔드 확인은 옆 패널(newmantle-game의 Claude)에서 한다

## 2. Scope
- In: 원인 확정, 재시작 전후 비교, 판정과 다음 조치 정리, 재시작 중 플레이가 막히지 않게 하는 프론트 수정
- Out
  - 백엔드 코드 수정, `feedback-migration` SQL
  - 원인으로 확인되지 않은 최적화(flush 분산, 인덱스·토큰 정리 등은 Backlog)
  - 업그레이드 실행(기준만 정한다)

## 3. Plan

### Phase 0. 원인 확정과 기준값
- 진행: [x] 완료 (2026-11-27)
- 기준값 (금 10:46→18:13): 디스크 12.2MB/s·493 IOPS, Swap 읽기·쓰기 하루 환산 94·87GB, 파일 재읽기 875GB. 낮 동안 고르게 높다(flush 등 특정 시각 문제 아님)
- 메모리: MemFree 5MB, Swap 사용 약 400MB, Committed_AS 약 1.3GB(한도 1.23GB 초과), oom_kill 0. 몇 시간 동안 변하지 않았다(폭주 프로세스 없음)
- 원인에서 뺀 것

| 후보 | 근거 |
| --- | --- |
| 프론트 닉네임 조회 | 하루 약 451회, 평균 1.8ms, 디스크 읽기 0 |
| 트랜잭션 수 | 하루 약 5.6만, 오래 열린 트랜잭션 없음 |
| 느린 쿼리(통계 조회) | 디스크 읽기 0. 느린 건 메모리 부족의 결과 |
| 연결 수 | 합계 12~15 / 60 |
| 백엔드 flush | 248일 WAL 228MB |
| Auth 토큰 갱신 | 쓰기 1위지만 하루 약 13MB |
| RLS | Advisor 경고 없음. 사용자가 경고 뒤 `profiles` insert 정책을 `(select auth.uid())`로 바꿨지만 하루 약 16회라 영향 없음 |
| Realtime | 테이블·연결 0, 이 인스턴스 밖 |
| 트래픽 증가 | 월별 이용량은 5월·9월이 가장 많고 10·11월은 적다 |

### Phase 1. 프로젝트 재시작 (Dec-5)
- 진행: [x] 완료 (2026-11-30)
- [x] 재시작 전 프론트 수정: 닉네임 조회가 실패하면 닉네임 설정 창을 열지 않는다(열리면 닫을 수 없어 플레이가 막힌다)
- [x] 점검 공지: 2026-11-28(토) 15:00, 약 30분, 로그인·통계 점검으로 표현 (Dec-8)
- [x] 재시작: 2026-11-28 15:02 VM 재부팅 확인(커널 카운터 초기화, Postgres 시작 시각 변경). 재시작 뒤 게임·로그인 정상
- 평일 비교 (금 10:46→18:13 vs 월 10:22→18:10)

| | 재시작 전 | 재시작 후 | 변화 |
|---|---|---|---|
| 디스크 처리량 | 12.2MB/s | 10.0MB/s | −18% |
| IOPS | 493 | 383 | −22% |
| Swap 읽기·쓰기 (하루 환산) | 94·87GB | 73·69GB | −22% |
| 통계 조회 평균 | 27.8ms | 15.2ms | −45% |
| 토큰 폐기 UPDATE 평균 | 14.3ms | 11.4ms | −20% |

- 메모리: 부팅 1분 만에 Swap 240MB·Committed 1,160MB였다. 이틀 뒤 Swap 325MB에서 거의 멈췄다(재시작 전 406MB)
- 판정: 재시작 효과는 약 20%다. 대부분은 Nano에 비해 큰 기본 사용량이다. 월요일·금요일 트래픽 차이는 보정하지 못했다

### Phase 2. 다음 조치
- 진행: [x] 완료 — 지켜보기로 결정 (2026-11-30, Dec-9)
- 메일이 온 이유: 11-23 무렵 약 100%에서 11-27 33%까지 며칠에 걸쳐 줄었다. 평소 빠듯한 상태에서 I/O가 많은 며칠이 겹친 것이다. 그 기간의 계기는 기록이 없어 모른다
- 메일이 오면
  1. `snap-metrics.sh`로 스냅샷을 찍고, 대시보드 Disk IO 그래프에서 balance가 줄기 시작한 시점을 본다
  2. 응급조치로 재시작한다(효과 약 20%)
- 업그레이드 기준. 다음 중 하나라도 생기면 Micro로 올린다(무료 플랜은 Pro 필요, 금액 TODO)
  - balance가 0까지 떨어진다(디스크가 기본치로 묶여 Auth·API 지연이 생길 수 있다)
  - 사용자가 느려짐이나 로그인 실패를 겪는다
  - 경고 메일 간격이 짧아진다
  - balance 최저치가 점점 낮아진다

## 4. Verification

### 측정 방법
- 인스턴스 메트릭: `bash docs/specs/db-perf/snap-metrics.sh`로 `metrics/`(git 제외)에 저장하고, 두 스냅샷의 차이를 하루로 환산한다. 같은 요일 종류(평일·주말), 같은 시간대로 비교한다
  - 주요 값: `pswpin`/`pswpout`(Swap, 페이지 단위), 디스크 읽기·쓰기 바이트와 횟수, `SwapFree`, `Committed_AS`
  - 디스크 이름은 재부팅 때 바뀐다(재부팅 전 `nvme1n1`, 뒤 `nvme0n1`). I/O가 많은 쪽을 본다
- SQL: [`measure.sql`](measure.sql)을 CLI로 읽기 전용 실행한다

### 해결 판정
- 7일 동안 경고 메일이 없고, balance가 하루 단위로 줄지 않는다(대시보드 Infrastructure)
- 디스크·Swap이 기준값보다 50% 이상 줄었다: 6.1MB/s·247 IOPS, Swap 47·44GB 이하 (Dec-7)
- 쿼리 평균 실행 시간이 기준값의 절반 이하다: 통계 조회 27.8ms, 토큰 폐기 14.3ms, 토큰 INSERT 11.0ms (Dec-7)
- 결과: 재시작으로는 맞추지 못했다(Phase 1 표)

### 코드 테스트
재시작(DB 중단) 중에도 로그인 사용자가 플레이할 수 있게 한다. 닉네임 조회 실패를 "닉네임 없음"으로 보지 않는다
- 로그인했고 프로필(닉네임)이 없는 상태 → 메인 화면을 연다 → 닉네임 설정 창이 열린다
- 로그인했고 닉네임 조회가 실패하는 상태(DB 중단 등) → 메인 화면을 연다 → 조회가 끝난 뒤에도 닉네임 설정 창이 열리지 않는다

## 5. Prerequisites
- Supabase 대시보드 권한 (Infrastructure, Observability, 프로젝트 재시작)
- Supabase CLI 로그인(토큰은 GNOME keyring)
- service_role 키 파일 `~/.newmantle-service-role`(권한 600)과 `.env`의 `NEXT_PUBLIC_SUPABASE_URL` (`snap-metrics.sh`가 읽는다)

## 6. Glossary
- Disk IO budget: 기본 처리량 이상으로 디스크를 쓸 수 있는 버스트 한도. 0이 되면 기본 처리량으로 묶인다
- Swap / thrashing: RAM이 모자라 메모리를 디스크로 밀어내고(pswpout) 다시 읽는(pswpin) 것 / 그게 계속 반복되는 상태
- 파일 재읽기: 메모리에서 밀려난 실행 파일·데이터를 다시 디스크에서 읽는 양(디스크 읽기 − Swap 읽기)
- Committed_AS: 프로세스들이 잡아 둔 메모리 총량
- 메트릭 엔드포인트: Supabase가 커널·서비스 지표를 Prometheus 형식으로 내주는 주소(`/customer/v1/privileged/metrics`). 누적 카운터라 차이로 본다

## 7. Backlog
메모리 부족에는 효과가 작다. 간단한 것은 정리 작업으로 하고 [optimizations.md](optimizations.md)에 기록한다
- [x] 백엔드: `user_quiz_results`의 중복 인덱스 `idx_user_quiz_results_user_id` 삭제 (2026-11-30, [optimizations.md](optimizations.md) 중복 인덱스 삭제)
- `auth.refresh_tokens`: 41,339행 중 30일 넘은 폐기 토큰 31,175개 삭제 검토(`VACUUM FULL`은 테이블을 잠근다)
- `auth.sessions`: 90일 넘게 안 쓴 세션 3,476개 처리 방침(지우면 해당 사용자 로그아웃)
- [-] 백엔드: `pgbouncer.get_auth` 하루 약 5,300회 — 조치 없음 (2026-11-30). 밤에도 정확히 15초마다 1회(분당 4회)로 트래픽과 무관하다. Supavisor 내부 주기 동작으로 보이며 1회 약 3ms다. 백엔드는 앱 시작 때 만든 연결 풀을 재사용하고(session 모드, 워커 2 × 3+2), 미들웨어가 부르던 Auth는 풀러를 거치지 않는다
- [x] 프론트: 미들웨어(`src/utils/supabase/middleware.ts`)가 모든 요청에서 `auth.getUser()`를 부르는 것 줄이기 (2026-11-30, [optimizations.md](optimizations.md) 미들웨어 `getUser`)
- [x] 프론트: 홈 로드마다 닉네임 조회 2번 → 1번 (2026-11-30, [optimizations.md](optimizations.md) 닉네임 조회)
- 백엔드 flush 분산: 원인이 아니라고 판정되어 하지 않음
