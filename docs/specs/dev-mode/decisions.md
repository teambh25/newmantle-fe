# Decisions — 개발 모드 (dev mode)

> 영향도: foundation(스펙 간) · significant(여러 부분) · local(단일 단위)
> 출처: user-suggested(사람 제안·사람 선택) · ai-suggested(AI 제안·사람 선택) · ai-selected(AI 제안·AI 선택)
> 상태: active · superseded by Dec-N · revoked

---

### Dec-1. 개발 요청을 운영 데이터와 어떻게 나누나
영향도: significant · 출처: user-suggested

문제 — 개발하며 낸 단어가 서버의 입력 단어 로그(분석용)에 섞인다. 어떻게 막거나 골라낼까?
옵션
  (A) 서버가 `Origin`이 운영 주소일 때만 단어 로그를 남긴다
  (B) 로컬 백엔드를 띄워 개발한다
  (C) `/dev`에 가짜 서버 모드를 만들어 요청을 보내지 않는다
  (D) 게스트 요청은 고정 게스트 id 하나로 보내고, 로그인은 테스트 계정으로 한다. 분석 전에 두 id의 로그를 지운다
선택 — D
근거 — 서버 로그에 요청마다 id가 남아 줄 단위로 골라 지울 수 있고, 프론트만 바꾸면 된다. 게임 응답은 게스트 상태와 상관없어 id 하나로 계속 테스트해도 된다(Context). B는 로컬 DB에 매일 바뀌는 퀴즈 데이터를 넣기 번거롭다. C는 실제 순위·로그인·나머지 API를 흉내 내지 못해 결국 운영에 붙게 된다. A는 막는 효과가 가장 확실하지만 서버 수정이 필요해 D로 부족할 때 다시 본다(Backlog)
영향 — Phase 2, Dec-4, Dec-9
상태 — active

### Dec-2. 개발용 값을 어디에 두나
영향도: significant · 출처: ai-suggested

문제 — 고정 게스트 id와 Amplitude 개발 키를 개발 서버에서만 쓰게 하려면 어디에 둘까?
옵션
  (A) `.env.development` (git 추적)
  (B) `.env.development.local` (git 미추적)
  (C) 코드에서 `NODE_ENV`로 값을 나눔
선택 — A
근거 — Next.js가 `next dev`에서만 읽고 `next build`에서는 읽지 않는다. 두 값 모두 브라우저에 노출되는 공개 값이라 저장소에 둬도 된다. git에 있으면 worktree마다 만들 필요가 없다. B는 worktree마다 복사해야 한다. C는 값이 코드에 박혀 바꾸기 불편하다
영향 — Phase 2, Phase 3
상태 — active

### Dec-3. 개발 중 Amplitude를 어떻게 하나
영향도: local · 출처: ai-suggested

문제 — 개발 중 이벤트가 운영 지표에 섞인다. 끌까, 따로 보낼까?
옵션
  (A) 개발에서 키를 빈 값으로 두어 보내지 않는다
  (B) 개발용 프로젝트를 만들어 그 키로 보낸다
선택 — B
근거 — A는 이벤트가 실제로 나가는지 확인할 수 없다(사용자 지적). B는 운영 데이터를 건드리지 않고 전송을 확인할 수 있다
영향 — Phase 3
상태 — superseded by Dec-14

### Dec-4. 이미 저장된 예전 게스트 id를 어떻게 하나
영향도: local · 출처: ai-selected

문제 — 고정 id를 설정하기 전에 만든 무작위 게스트 id가 브라우저에 남아 있으면 어떻게 할까?
옵션
  (A) 저장된 id를 그대로 쓴다. 고정 id는 새로 만들 때만
  (B) 고정 id가 설정돼 있으면 저장된 예전 id를 고정 id로 바꾼다
선택 — B
근거 — 개발 요청이 모두 고정 id로 가야 로그에서 골라낼 수 있다. A는 예전 무작위 id가 남은 브라우저(지금 쓰는 개발 브라우저 포함)에서 계속 다른 id로 나가고, 저장값을 직접 지우기 전에는 알아채기 어렵다. 저장값이 바뀌면 새로 만든 것과 같으므로 Amplitude `guest_id`도 다시 보낸다
영향 — `src/utils/guestId.ts`
상태 — active

### Dec-5. 운영 빌드에 고정 id가 들어가는 것을 어떻게 막나
영향도: significant · 출처: ai-selected

문제 — 고정 id가 운영에 들어가면 모든 사용자가 한 게스트로 섞인다. `.env.development`만으로 충분할까?
옵션
  (A) `.env.development`에만 둔다 (`next build`는 읽지 않음)
  (B) A에 더해, 코드에서 운영 환경(`NODE_ENV=production`)이면 고정 id를 무시한다
선택 — B
근거 — 실수로 배포 환경 변수에 같은 이름을 넣어도 막힌다. 사고가 나면 되돌리기 어렵고(사용자 통계가 섞임), 막는 비용은 조건 하나다
영향 — `src/utils/guestId.ts`
상태 — active

### Dec-6. 고정 id 형식이 틀리면 어떻게 하나
영향도: local · 출처: ai-selected

문제 — 서버는 통계 조회·연결에서 id를 소문자·하이픈 UUID로 바꿔 찾고, 게임 요청은 그대로 쓴다. 형식이 다른 값이 설정되면?
옵션
  (A) 그대로 쓴다
  (B) 소문자로 바꿔 쓴다
  (C) 쓰지 않고 무작위 id를 만든다 (콘솔 경고)
선택 — C
근거 — A는 게임 기록과 통계 조회·연결이 서로 다른 게스트로 어긋난다. B는 하이픈이 없는 값 등은 못 고친다. C는 형식 검사 하나로 어긋남을 막고, 경고로 설정 실수를 알 수 있다. 개발 요청이 무작위 id로 나가는 것은 경고를 보고 고치면 된다
영향 — `src/utils/guestId.ts`
상태 — superseded by Dec-13

### Dec-7. Sentry 옵션을 어떻게 관리하나
영향도: local · 출처: user-suggested

문제 — 세 초기화 파일(브라우저·서버·edge)이 같은 옵션과 DSN을 따로 갖고 있다. 개발에서 끄려면 세 곳을 다 고쳐야 한다
옵션
  (A) 세 파일에 각각 조건을 넣는다
  (B) 공통 옵션 파일 하나를 두고 세 파일은 그 옵션으로 초기화만 한다
선택 — B
근거 — 실행 환경마다 따로 초기화해야 하는 것은 Sentry 구조라 파일 셋은 남는다. 옵션을 한 곳에 두면 바꿀 때 한 곳만 고친다(사용자 제안)
영향 — Phase 4
상태 — active

### Dec-8. Sentry를 언제 보내나
영향도: local · 출처: ai-selected

문제 — 개발 중 오류를 운영 Sentry에 보내지 않으려면 어떤 조건으로 켤까?
옵션
  (A) `NODE_ENV === "production"`일 때만
  (B) 환경 변수(예: `NEXT_PUBLIC_SENTRY_ENABLED`)로 켜고 끈다
  (C) 개발용 Sentry 프로젝트로 보낸다
선택 — A
근거 — 조건이 단순하고 설정할 값이 없다. 로컬에서 `npm run build && npm start`로 띄우면 보내지만 드물다. B는 값 하나를 더 관리하고 빠뜨리면 운영에서 꺼진다. C는 개발 중 Sentry 전송을 확인할 일이 거의 없어 과하다(Amplitude와 다름)
영향 — Phase 4
상태 — active

### Dec-9. 개발할 때 어느 계정으로 로그인하나
영향도: local · 출처: ai-suggested

문제 — 고정 게스트로 개발하다 로그인하면 게스트 기록이 그 계정으로 옮겨진다. 어느 계정을 쓸까?
옵션
  (A) 본인 계정
  (B) 개발 전용 테스트 계정
선택 — B
근거 — A는 개발 기록이 본인 실제 통계에 들어간다(그날 계정 기록이 없으면 게스트 기록이 옮겨짐). B는 지울 대상이 고정 게스트 id와 테스트 계정 id 둘로 정해진다. 코드로 강제하지 않고 개발 규칙으로 둔다
영향 — Phase 5
상태 — active

### Dec-10. 개발 환경 안내를 어디에 쓰나
영향도: local · 출처: ai-selected

문제 — 고정 게스트 id, 테스트 계정 규칙, 기록 지우는 법을 어디에 적을까?
옵션
  (A) CLAUDE.md의 Environment Variables
  (B) 새 문서(예: `docs/dev-environment.md`)
  (C) 이 plan.md에만
선택 — A
근거 — 개발할 때 늘 읽히는 곳이고, 이미 환경 변수 항목이 있다(지금은 API 주소 하나뿐). 내용이 몇 줄이라 새 문서는 과하다. C는 작업이 끝나면 찾기 어렵다
영향 — Phase 5
상태 — active

### Dec-11. 공유 링크 복사 실패를 Sentry에 어떻게 보내나
영향도: local · 출처: user-suggested

문제 — 지금은 브라우저 원래 오류(예: `NotAllowedError: Write permission denied`)를 그대로 보내 알림 메일 제목만으로는 어느 기능의 실패인지 알기 어렵다
옵션
  (A) 그대로 둔다 (태그 `feature: share`로 Sentry 화면에서 구분)
  (B) 피드백처럼 이름 붙인 오류(`ShareError`)로 감싸고, 메시지에 무엇이 실패했는지 적고, 원래 오류는 `cause`로 남긴다
선택 — B
근거 — 메일 제목이 `오류 이름: 메시지`라 감싸면 제목만 보고 기능을 안다. 피드백 실패(`FeedbackSendError`, `docs/specs/feedback-migration` Dec-4)와 같은 방식이다. 태그는 그대로 둔다
영향 — `src/hooks/useShareLink.ts`, Phase 4-1
상태 — active

### Dec-12. Sentry DSN을 어디에 두나
영향도: local · 출처: user-suggested

문제 — 공통 옵션 파일(Dec-7)에 DSN을 코드로 둘까, 다른 서비스 주소·키처럼 `.env`에 둘까?
옵션
  (A) `sentry.options.ts`에 코드로 둔다
  (B) `.env`의 `NEXT_PUBLIC_SENTRY_DSN`으로 옮긴다
선택 — B
근거 — API 주소, Supabase, Amplitude, 피드백 주소가 모두 `.env`에 있어 한곳에서 관리하는 편이 낫다(사용자 제안). DSN은 브라우저 번들에 실리는 공개 값이라 `NEXT_PUBLIC_`이어도 된다. 값이 빠지면 Sentry가 오류 없이 꺼지므로, 배포 환경에 변수를 따로 두는 경우 함께 넣어야 한다. A는 값이 빠질 걱정이 없지만 관리 위치가 나뉜다
영향 — `sentry.options.ts`, `.env`, Phase 4
상태 — active

### Dec-13. 고정 id 형식을 코드로 검사하나
영향도: local · 출처: user-suggested

문제 — Dec-6은 게스트 id를 얻을 때마다 고정 id 형식을 검사한다. 이 검사가 필요할까?
옵션
  (A) 검사하지 않는다. 값은 `crypto.randomUUID()`로 만들어 넣는다
  (B) Dec-6대로 검사하고 틀리면 무작위 id를 쓴다
선택 — A
근거 — 값은 처음에 한 번 만들어 `.env.development`에 두고 거의 바꾸지 않아, 매번 검사하는 것은 과하다(사용자 지적). 만드는 방법을 5. Prerequisites와 `.env.development` 주석에 적어 둔다
영향 — `src/utils/guestId.ts`, `.env.development`
상태 — active

### Dec-14. 개발 중 Amplitude를 어떻게 하나 (Dec-3 다시 봄)
영향도: local · 출처: user-suggested

문제 — Dec-3은 개발용 프로젝트로 보내기로 했다. 개발 중 Amplitude로 확인할 것이 실제로 있을까?
옵션
  (A) 개발 중에는 보내지 않는다. `.env.development`에서 키를 빈 값으로 덮는다
  (B) A와 같지만 코드에서 `NODE_ENV`로 막는다 (Sentry Dec-8 방식)
  (C) Dec-3대로 개발용 프로젝트로 보낸다
선택 — A
근거 — 어떤 행동에 어떤 이벤트가 나가는지는 테스트(Amplitude mock)가 검증해서, 개발 중에 실제 전송을 볼 일이 거의 없다(사용자 지적). C는 프로젝트와 키를 하나 더 관리하는 만큼 얻는 것이 없다. `initAmplitude()`가 키가 없으면 초기화하지 않아 A는 코드 변경이 없고, 개발용 값은 `.env.development`에 둔다는 Dec-2와도 맞다. B는 결과가 같은데 코드만 는다. 실제 전송을 봐야 할 때는 로컬 운영 빌드(`npm run build && npm start`)로 본다
영향 — `.env.development`, `docs/rules/amplitude.md`, Phase 3
상태 — active
