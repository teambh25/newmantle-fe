# 개발 모드 (dev mode)
> `npm run dev`로 개발할 때 운영 데이터가 덜 더러워지게 한다. 게스트 요청은 고정 게스트 id 하나로 보내 나중에 서버 로그에서 골라 지울 수 있게 하고, Amplitude와 Sentry는 개발 중에 보내지 않는다

## 1. Context
- 배경
  - 지금 `npm run dev`는 게임 서버·Supabase·Amplitude·Sentry 모두 운영으로 보낸다 (`.env`가 운영 값)
  - 게임 서버는 입력 단어를 로그로 남기고, 나중에 분석에 쓰려 한다. 개발하며 낸 단어가 섞이는 것이 싫다
  - 개발 중에 누른 이벤트가 운영 Amplitude 지표에, 개발 중 오류가 운영 Sentry에 섞인다
  - 운영 데이터와 개발 요청을 나누는 방법으로 서버 Origin 필터, 로컬 백엔드, `/dev` 가짜 서버를 검토했다 (Dec-1)
- 게임 서버 동작 (newmantle-game 코드 확인, 2026-11-27)
  - guess·hint·give-up 응답은 날짜와 단어·순위로만 정해진다. 게스트 상태는 응답 뒤 통계 기록에만 쓰인다. 같은 게스트가 같은 날 여러 번 맞히거나 포기해도 정상 응답한다
  - 게스트 통계는 Redis에만 있고 7일 뒤 사라진다(DB로 옮기지 않음). 그날 처음 끝낸(맞힘·포기) 결과로 고정되고, 끝내기 전에는 다시 플레이해도 시도·힌트가 더해진다
  - `POST /v2/stats/link`는 최근 7일 게스트 기록을 계정으로 옮긴다. 그날 계정 기록이 있으면 게스트 기록은 버린다. 같은 id를 다시 연결해도 오류 없이 끝나고, 연결 뒤 같은 id로 플레이하면 새 게스트처럼 다시 쌓인다
  - 입력 단어 로그: `logs/raw-events/{UTC 날짜}.{pid}.jsonl`, 줄마다 `user_id`(게스트도 여기)와 `user_type`. id로 줄 단위 필터링이 된다. 오늘 파일은 계속 쓰이는 중이라 회전(15:00 UTC) 뒤 파일만 지운다. 수집 작업이 가져간 사본은 따로 지운다
  - 게임 API는 `X-Guest-Id` 값을 그대로 키로 쓰고, 통계 조회·연결은 소문자·하이픈 UUID로 바꿔 찾는다
- 외부 제약
  - 운영 빌드(`next build`)에 개발용 값이 들어가면 안 된다. 특히 고정 게스트 id가 들어가면 모든 사용자가 한 게스트로 섞인다 (Dec-5)
  - 고정 게스트 id는 소문자·하이픈 UUID여야 한다 (위 게임 서버 동작). 코드로 검사하지 않고 `crypto.randomUUID()`로 만든 값을 넣는다 (Dec-13)
  - 게임 서버, Supabase는 개발 중에도 운영을 쓴다 (Dec-1)
  - 서버 코드는 바꾸지 않는다
- 기존 패턴
  - 게스트 id 생성: `ensureGuestId()` (`src/utils/guestId.ts`). 처음 만들 때 Amplitude 사용자 속성 `guest_id`도 보낸다 (`docs/specs/feedback-migration` Dec-8)
  - Amplitude 초기화: `initAmplitude()` (`src/utils/amplitude.ts`). 키가 없으면 초기화하지 않는다
  - Sentry 초기화: `src/instrumentation-client.ts`(브라우저), `sentry.server.config.ts`, `sentry.edge.config.ts` (`src/instrumentation.ts`가 불러옴). 세 파일 내용이 같다
  - 개발 전용 코드: `/dev` 페이지, `*.dev.tsx` (`docs/archive/ui/dev-page/plan.md`)

## 2. Scope
- In
  - `.env.development` 추가. 개발 서버에서만 읽히는 값(고정 게스트 id, 빈 Amplitude 키)을 둔다 (Dec-2)
  - 고정 게스트 id: 설정돼 있으면 `ensureGuestId()`가 무작위 대신 그 값을 쓴다 (Dec-1, Dec-4, Dec-5, Dec-13)
  - Amplitude: `.env.development`에서 키를 빈 값으로 덮어 개발 중에 보내지 않는다 (Dec-14)
  - Sentry 옵션을 공통 파일 하나로 모으고, 운영에서만 보낸다 (Dec-7, Dec-8)
  - 공유 링크 복사 실패를 `ShareError`로 감싸 Sentry에 보낸다 (Dec-11)
  - 개발 환경 안내: 개발할 때 로그인은 테스트 계정으로, 개발 기록 지우는 법 (Dec-9, Dec-10)
- Out
  - 서버 쪽 Origin 필터, 로컬 백엔드, `/dev` 가짜 서버 모드 (Dec-1)
  - 개발 기록을 서버 로그·수집 사본에서 실제로 지우는 일 (분석 전에 서버 쪽에서)
  - Supabase 개발용 프로젝트
  - 게임 요청 실패(서버 장애)를 Sentry로 보내기
  - Sentry 알림 규칙·Discord 연동 (Sentry 대시보드 설정)
  - `.env`를 git 추적에서 빼는 일 (Backlog)
  - 로그인 후 원래 페이지로 돌아가기 (`docs/todo/login-return.md`)

## 3. Plan

### Phase 1 — 문서
- 범위: plan.md, decisions.md
- 완료 기준: 사용자가 결정(특히 ai-selected)을 확인했다
- 진행상황: [x] 완료 (2026-11-30) — 결정은 작업 중 사용자와 확인하며 Dec-13, Dec-14로 고침

### Phase 2 — 고정 게스트 id
- 범위: `.env.development`에 고정 id, `ensureGuestId()` 변경, 테스트
- 완료 기준: 4. Verification의 로직 테스트가 통과하고, 개발 서버의 게임 요청 `X-Guest-Id`가 고정 id다
- 진행상황: [x] 완료 (2026-11-30) — `.env.development`에 `NEXT_PUBLIC_DEV_GUEST_ID`, `ensureGuestId()` 변경. 테스트 작성, 개발 환경 3개가 실패하는 것 확인(운영 1개는 막는 조건이라 구현 전에도 통과해서, 구현 뒤 조건을 뺀 격리 사본에서 실패 확인). 형식 검사는 뺌 (Dec-13). `npm test`·`tsc`·`npm run lint` 통과. 고정 id 변수를 넣은 운영 빌드의 브라우저 파일에 값·변수 이름이 없는 것 확인. 개발 서버에서 `X-Guest-Id`가 고정 id인 것 직접 확인

### Phase 3 — Amplitude 개발 중 끄기
- 범위: `.env.development`에 빈 `NEXT_PUBLIC_AMPLITUDE_API_KEY`, `docs/rules/amplitude.md` 7장 (Dec-14)
- 완료 기준: 개발 서버에서 Amplitude로 요청이 나가지 않는다
- 진행상황: [x] 완료 (2026-11-30) — `.env.development`에 빈 키, 규칙 문서 반영. 개발 서버에서 이벤트가 생기는 행동을 해도 Amplitude 요청이 없는 것 직접 확인. 코드 변경 없음

### Phase 4 — Sentry 공통 옵션
- 범위: 공통 옵션 파일, 세 초기화 파일이 그 옵션을 쓰게 변경, 운영에서만 전송
- 완료 기준: DSN이 `.env` 한 곳에만 있고, 개발 서버 오류가 Sentry에 가지 않으며, `npm run build`가 통과한다
- 진행상황: [x] 완료 (2026-11-30) — 공통 옵션 파일(`sentry.options.ts`), 세 초기화 파일 변경, `tsc`·`npm run lint`·`npm run build`·`npm test` 통과, 운영 빌드 브라우저 번들에 `enabled: true` 확인 (2026-11-28). DSN을 `.env`의 `NEXT_PUBLIC_SENTRY_DSN`으로 옮기고 브라우저·서버·edge 빌드 결과에 DSN이 들어간 것 확인 (Dec-12). 개발 서버에서 안 보내고 로컬 운영 빌드(`npm run build && npm start`)에서 보내는 것 직접 확인 (2026-11-30). 남은 것: 배포 뒤 확인. 사용자 요청으로 Phase 2보다 먼저 진행

### Phase 4-1 — 공유 실패 Sentry 정리
- 범위: 링크 복사 실패를 `ShareError`로 감싸 보고, 테스트 (Dec-11)
- 완료 기준: 4. Verification의 공유 실패 테스트가 통과한다
- 진행상황: [x] 완료 (2026-11-28) — 테스트 작성·실패 확인(원래 오류가 그대로 보고됨), 구현, `npm test`·`tsc`·`npm run lint` 통과

### Phase 5 — 개발 환경 안내
- 범위: CLAUDE.md Environment Variables에 개발용 값과 개발 규칙 (Dec-10)
- 완료 기준: 고정 게스트 id·개발 중 Amplitude 끔·테스트 계정 규칙·기록 지우기가 적혀 있다
- 진행상황: [x] 완료 (2026-11-30) — CLAUDE.md Environment Variables에 `.env`·`.env.development` 관계, 새 Development Mode 절에 고정 게스트 id·Amplitude·Sentry 끔·테스트 계정 로그인·개발 기록 지우기

## 4. Verification
- 테스트 방식은 CLAUDE.md의 Testing 규칙을 따른다. 고정 게스트 id 테스트는 `src/utils/guestId.test.ts`에 더한다
- 환경 변수와 실행 환경은 `vi.stubEnv`로 바꾼다
- Amplitude 설정과 Sentry 옵션은 앱 로직이 없어 코드로 테스트하지 않고 아래 직접 확인으로 본다

### 로직 테스트 (고정 게스트 id)
- 개발 환경에 고정 게스트 id가 설정돼 있고 저장된 게스트 id가 없는 상태 → 게스트 id를 얻음 → 고정 id를 돌려주고 저장한다
- 개발 환경에 고정 게스트 id가 설정돼 있고 다른 게스트 id가 저장된 상태 → 게스트 id를 얻음 → 고정 id를 돌려주고 저장값도 고정 id로 바뀐다
- 개발 환경에 고정 게스트 id가 설정돼 있고 다른 게스트 id가 저장된 상태 → 게스트 id를 얻음 → Amplitude 사용자 속성을 한 번 보낸다
- 운영 환경에 고정 게스트 id가 설정돼 있고 저장된 게스트 id가 없는 상태 → 게스트 id를 얻음 → 고정 id가 아닌 새 id를 만든다
- 고정 게스트 id가 없을 때의 기존 동작(새로 만들기, 저장값 그대로, Amplitude 한 번)은 기존 테스트 그대로 둔다

### 로직 테스트 (공유 실패 보고)
- 네이티브 공유가 없고 링크 복사가 실패하는 상태 → 공유 → Sentry에 공유 태그로 한 번 보고되고, 보고된 오류는 공유 실패 이름이 붙어 있으며 원래 오류를 담고 있다

### 직접 확인 (localhost:3000)
상태: 통과(날짜) / 대기

| 확인할 것 | 상태 |
| --- | --- |
| 기록을 지우고 게임 요청을 보내면 `X-Guest-Id`가 `.env.development`의 고정 id다 | 통과(2026-11-30) |
| 개발 서버에서 이벤트가 생기는 행동(정답, 힌트 등)을 해도 Amplitude로 요청이 나가지 않는다 | 통과(2026-11-30) |
| 개발 서버에서 일부러 낸 오류가 Sentry에 들어오지 않는다 | 통과(2026-11-30) |
| 운영 빌드에서 낸 오류가 Sentry에 들어온다 (`.env`의 DSN을 읽음) | 로컬 운영 빌드 통과(2026-11-30), 배포 뒤 대기 |
| 배포 뒤 운영의 게스트 id가 사용자마다 다르다 (고정 id가 아니다) | 대기 |

## 5. Prerequisites
- 테스트용 Google 계정으로 뉴맨틀 가입 (사용자)
- 고정 게스트 id 값: `crypto.randomUUID()`로 만든 소문자·하이픈 UUID

## 6. Glossary
- 고정 게스트 id: 개발 서버에서만 쓰는 정해진 `newmantle_guest_id`. 서버 로그에서 개발 요청을 골라내는 표시다
- `.env.development`: Next.js가 `next dev`에서만 읽는 환경 변수 파일. 같은 이름의 값은 `.env`보다 우선한다. `next build`에서는 읽지 않는다
- 게스트 연결: 로그인할 때 게스트 기록을 계정으로 옮기는 것 (`POST /v2/stats/link`, `useGuestLink`)

## 7. Backlog
- `/dev` 가짜 서버 모드: 서버 없이 게임 요청에 브라우저에서 응답 (`src/test/fakeGameServer.ts` 재사용 검토)
- 서버 Origin 필터: 고정 id로 부족하면 `Origin`이 운영 주소일 때만 단어 로그를 남기기
- `.env`가 `.gitignore`에 있는데도 git에 추적되고 있다. 추적을 끊고 `.env.example`을 둘지 정하기
- 게스트 연결 API가 소유권을 확인하지 않는다 (남의 게스트 id로 그 기록을 가져갈 수 있음). 서버 쪽 검토
