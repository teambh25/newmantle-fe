# Decisions — 피드백 전송 이전 (Make.com → Apps Script)

> 영향도: foundation(스펙 간) · significant(여러 부분) · local(단일 단위)
> 출처: user-suggested(사람 제안·사람 선택) · ai-suggested(AI 제안·사람 선택) · ai-selected(AI 제안·AI 선택)
> 상태: active · superseded by Dec-N · revoked
>
> Supabase 방식으로 작업하던 때의 결정 기록은 커밋 ee0da94의 이 파일에 있다. 중요한 고려 사항은 `docs/todo/feedback-supabase.md`

---

### Dec-1. 피드백을 어디에 저장하나
영향도: foundation · 출처: user-suggested

문제 — Make.com 크레딧이 떨어져 피드백이 시트에 적히지 않는다. 어디에, 어떤 경로로 저장하나?
옵션
  (A) Google 시트 유지, Make.com만 Apps Script 웹앱으로 교체
  (B) Supabase `feedback` 테이블 (이 브랜치에서 구현까지 함)
  (C) Make.com 유지, 사용량 줄이기 (스케줄 간격 늘리기, immediate 모드)
  (D) 게임 백엔드에 엔드포인트 추가
선택 — A
근거 — 피드백을 어떻게 쓸지(유사도 평가 데이터)가 아직 구체적이지 않아, 용도가 정해진 뒤 맞는 스키마로 테이블을 만드는 편이 낫다. 시트는 컬럼을 자유롭게 늘릴 수 있고 하루 10건 미만이라 손으로 다루기 쉽다. B는 Supabase가 메모리 부족으로 최적화 중이라 알림용 `pg_net` 상주 워커와 이후 분석 쿼리가 부담이 될 수 있다. 주소 공개·스팸은 B로도 풀리지 않는다. C는 사용량 한도가 그대로 남는다. D는 백엔드 작업이 든다. B의 구현과 고려 사항은 `docs/todo/feedback-supabase.md`로 옮기고 이 브랜치의 Supabase 코드는 지운다
영향 — 전체. Phase 2, Phase 3, Backlog
상태 — active

### Dec-2. 브라우저에서 Apps Script로 어떤 형식으로 보내나
영향도: local · 출처: ai-suggested

문제 — Apps Script 웹앱은 CORS 사전 확인을 처리하지 못한다. 어떻게 보내고, 결과를 어떻게 알까?
옵션
  (A) 지금처럼 `application/json` (사전 확인이 나가 막힌다)
  (B) `mode: "no-cors"` (요청은 가지만 응답을 읽을 수 없다)
  (C) `Content-Type: text/plain`으로 JSON 문자열을 보내고, Apps Script가 성공 표시(`{ ok: true }`)를 돌려준다
선택 — C
근거 — `text/plain`은 사전 확인 없이 나간다. 가장 흔한 실패(스크립트 오류, 권한 만료, 탭 이름 변경)는 네트워크 오류가 아니라 응답으로 오므로, 응답을 읽어야 실패를 Sentry로 보낼 수 있다(Dec-4). B는 이런 실패가 모두 성공처럼 보인다. Apps Script는 첫 POST에서 `doPost`를 실행하고 결과는 리다이렉트된 주소에서 받는다. 응답을 읽을 수 있는지는 배포 뒤 확인한다 (Verification)
영향 — `src/hooks/useFeedback.ts`, Apps Script `doPost`, Dec-4
상태 — active

### Dec-3. 화면이 Apps Script 응답을 기다리나
영향도: significant · 출처: ai-suggested

문제 — Apps Script는 첫 호출이 1~3초 걸리기도 한다. 응답을 기다렸다가 감사 상태로 바꿀까, 바로 바꿀까?
옵션
  (A) 기다린다. 실패하면 알림을 띄우고 입력을 남겨 다시 보내게 한다 (기존 규칙, 제한 시간을 늘림)
  (B) 기다리지 않는다. 누르면 바로 감사 상태로 바꾸고, 요청은 `keepalive`로 뒤에서 보낸다
선택 — B
근거 — 한 건씩 우연히 실패할 확률은 낮다. 걱정할 실패는 설정 문제로 모두 실패하는 경우인데, A의 실패 알림은 사용자에게만 보이고 우리에게는 오지 않는다. 사용자가 다른 경로로 알려 줄 일도 거의 없다. A가 얻는 것은 그 사용자가 그 자리에서 다시 보낼 수 있다는 것뿐이고, 누락 감지는 어느 쪽이든 Sentry가 한다(Dec-4). B는 느린 첫 호출을 사용자가 기다리지 않는다. `keepalive`는 보내자마자 탭을 닫아도 요청이 끝까지 가게 한다. 이 결정은 `docs/archive/ui/feedback`의 실패 시 입력 유지·재시도 규칙을 뒤집는다 (기존 문서는 범위 밖이라 고치지 않음)
영향 — `src/hooks/useFeedback.ts`, `src/app/feedback.test.tsx`(실패 재시도 테스트 삭제), Dec-4, Dec-16
상태 — active (오프라인일 때의 예외는 Dec-20)

### Dec-4. 전송 실패를 어떻게 알아채나
영향도: significant · 출처: user-suggested

문제 — 화면이 실패를 보여 주지 않으면(Dec-3) 피드백이 사라져도 모른다. 어떻게 알까?
옵션
  (A) Sentry 자동 수집에 맡긴다
  (B) 뒤에서 응답을 확인해, 성공 표시가 없거나 네트워크 오류·제한 시간 초과면 `Sentry.captureException`으로 직접 보낸다
  (C) Amplitude 수와 시트 행 수를 맞춰 보는 것만 한다
선택 — B (C는 Backlog)
근거 — Sentry는 잡히지 않은 오류만 자동으로 보낸다. 실패를 `catch`하면 아무것도 가지 않아 A로는 안 잡힌다. 보고에는 `feature: "feedback"` 태그를 달고 본문은 넣지 않는다(Amplitude와 같은 규칙). 원래 오류(`TypeError: Failed to fetch` 등)만으로는 피드백 실패인지 알아보기 어려워(사용자 지적), `FeedbackSendError`로 감싸 메시지에 실패 이유를 적고 원래 오류는 `cause`로 남긴다. 응답이 오지 않는 경우도 잡도록 제한 시간을 두고 넘으면 보고한다. 제한 시간은 10초다. 실제 웹앱 응답이 2~5초 걸려(2026-11-27 측정) 게임 요청의 3초로는 정상 요청도 실패로 잡힌다. 화면은 기다리지 않으니 길어도 사용자에게 영향이 없다(ai-selected). 페이지가 닫힌 뒤에는 응답 확인 코드가 실행되지 않아 그 경우의 실패는 보고되지 않는다(감수). 설정 문제로 모두 실패하면 하루 몇 건 중 하나는 잡혀 알 수 있다
영향 — `src/hooks/useFeedback.ts`, Dec-15
상태 — active (제한 시간 부분만 superseded by Dec-19)

### Dec-5. Apps Script 내부 오류를 어떻게 알리나
영향도: local · 출처: ai-suggested

문제 — 시트 쓰기 실패처럼 Apps Script 안에서 난 오류는 어떻게 알까?
옵션
  (A) 성공 표시 없이 응답하는 것만으로 둔다 (프론트가 Sentry로 보고)
  (B) `doPost`에서 `try/catch`로 잡아 디스코드에 오류 메시지를 보내고, 성공 표시 없이 응답한다
선택 — B
근거 — 프론트 보고는 페이지가 닫히거나 광고 차단기가 Sentry를 막으면 빠진다. 스크립트 쪽에서도 알리면 두 곳에서 감시된다. 오류 메시지에도 본문은 넣지 않는다. 형식이 틀린 요청(Dec-11)은 알리지 않는다. 누구나 보낼 수 있는 주소라 알림이 스팸 통로가 되기 때문이다
영향 — Apps Script `doPost`, Dec-6
상태 — active

### Dec-6. 새 피드백 디스코드 알림을 어떻게 보내나
영향도: local · 출처: ai-suggested

문제 — 새 피드백 알림을 어디서 보내고, 무엇을 담나?
옵션
  (A) Apps Script가 시트에 쓴 뒤 `UrlFetchApp`으로 디스코드 웹훅에 보낸다
  (B) 프론트에서 디스코드 웹훅으로 직접 보낸다
선택 — A
근거 — B는 웹훅 URL(토큰 포함)이 브라우저에 노출돼 누구나 메시지를 보내거나 웹훅을 지울 수 있다. A는 URL을 스크립트 속성에 두어 저장소와 클라이언트에 남지 않고, 시트에 쓴 행만 알린다. 메시지 머리줄에는 퀴즈 날짜와 게임 상태를, 그 아래에 본문을 담는다(사용자 제안. Supabase 방식 때는 날짜와 본문만이었다). 게임 상태는 바로 읽히게 한글 이름(진행 중, 정답, 포기)으로 쓴다. 본문 속 멘션이 울리지 않게 `allowed_mentions: { parse: [] }`를 넣고, 디스코드 길이 제한에 맞게 자른다. 실제 배포 확인에서 `allowed_mentions`만으로는 `@everyone`이 멘션으로 왔다(2026-11-27, 사용자 확인). 그래서 `@` 뒤에 폭 없는 공백을 넣어 멘션 문법 자체도 깨뜨렸고, 그 뒤로는 멘션되지 않았다. 알림이 실패해도 행 쓰기는 성공으로 본다
영향 — Apps Script, Dec-5
상태 — active

### Dec-7. 시트 행에 무엇을 남기나
영향도: significant · 출처: user-suggested

문제 — 피드백 한 건에 대해 시트 행과 Amplitude에 각각 무엇을 남기나?
옵션
  (A) 지금처럼 본문과 시간만
  (B) 본문, `quiz_date`, `game_status`, `user_type`, `subject_id`, 받은 시각. `theme`, `entry`는 Amplitude에만
선택 — B
근거 — 유사도 관련 피드백의 맥락(어떤 단어를 말하는지)은 퀴즈 날짜와 사용자 식별자로 서버 로그와 맞춰야 알 수 있다. 맥락 자체는 저장하지 않는다. `theme`, `entry`는 Amplitude가 추적한다. 두 곳을 잇는 값(`quiz_date`, 사용자 식별자)만 둘 다 둔다. 받은 시각은 클라이언트 시각을 믿지 않고 Apps Script가 적는다. 처리 완료 여부는 사람이 시트에서 직접 채우는 컬럼으로 따로 둔다 (Dec-12). 시트 헤더는 보기 좋게 시간 → 유저 정보 → 상태 → 피드백 순으로, 영문으로 둔다: `received_at`, `user_type`, `subject_id`, `quiz_date`, `game_status`, `feedback`, 처리 완료 컬럼 (순서·표기는 사용자 제안) 게스트 UUID는 다른 정보와 연결되면 개인정보라 처리방침 메모에 반영한다 (Phase 5). Supabase 방식 때 정한 내용을 이어받았다
영향 — `src/utils/feedback.ts`, Apps Script, plan.md Context 표
상태 — active

### Dec-8. 게스트 ID가 없을 때 피드백에서 만든다
영향도: local · 출처: ai-suggested

문제 — 게임 요청을 한 번도 하지 않아 게스트 ID가 없는 사람이 피드백을 보내면? 처음 만들 때 Amplitude `guest_id`는 어디서 보내나?
옵션
  (A) 만들지 않고 `subject_id`를 비워 둔다
  (B) `ensureGuestId()`로 게임 요청과 같은 방식으로 만들고, 처음 만들 때 그 함수 안에서 `guest_id`를 보낸다
  (C) 페이지에 들어오자마자 모든 방문자에게 만든다
선택 — B
근거 — 게스트 ID는 트래킹이 필요한 행동을 했을 때만 발급하고, 피드백 전송도 그 행동으로 본다. 만드는 곳에서 보내야 생성 경로가 늘어도 `guest_id`가 빠지지 않는다. `ensureGuestId()`는 ID 문자열만 돌려준다. A는 그 피드백을 서버 로그와 맞춰 볼 수 없다. C는 로그인 연동, 도전장 링크, 개인정보 수집 범위까지 바뀌어 범위를 넘는다. Supabase 방식 때 정하고 구현한 것을 이어받았다
영향 — `src/utils/guestId.ts`, `src/utils/api.ts`, `src/utils/feedback.ts`, Phase 1
상태 — active

### Dec-9. 퀴즈 날짜와 하루 1회 저장값의 날짜
영향도: local · 출처: user-suggested

문제 — 행의 `quiz_date`와 하루 1회 판정 저장값은 각각 어느 날짜인가?
옵션
  (A) 둘 다 보내는 시점의 KST 날짜 (기존)
  (B) `quiz_date`는 열려 있는 게임 화면의 퀴즈 날짜(없으면 KST 오늘), 하루 1회 저장값은 보내는 시점의 KST 날짜
선택 — B
근거 — 화면을 연 채 자정이 지나면 사용자는 어제 퀴즈를 보고 있고 서버 로그도 어제 날짜로 남는다. Amplitude `Feedback Submitted`와 같은 값이 된다. `game_status`도 같은 날짜의 게임 기록으로 읽는다. 하루 1회 제한은 바꾸지 않는 기존 규칙이라, 저장값까지 바꾸면 자정 뒤 어제 화면에서 보낸 사람이 같은 날 다시 보낼 수 있다. Supabase 방식 때 정한 내용을 이어받았다
영향 — `src/hooks/useFeedback.ts`, `src/utils/feedback.ts`, `src/app/feedback.test.tsx`(자정 케이스)
상태 — active

### Dec-10. `useFeedback`의 `theme` 인자를 지운다
영향도: local · 출처: user-suggested

문제 — 행에 `theme`가 없으면(Dec-7) `useFeedback({ entry, theme })`의 `theme`를 아무도 쓰지 않는다. 정리할까?
옵션
  (A) 인자와 호출처 3곳을 정리
  (B) Backlog로 넘김
선택 — A
근거 — 쓰지 않는 인자는 테마별로 다르게 동작한다는 오해를 준다. 호출처 3곳에서 한 줄씩이라 작다. 이미 구현했다
영향 — `src/hooks/useFeedback.ts`, classic·excel `SurveyForm`, excel `FeedbackRow`
상태 — active

### Dec-11. 클라이언트가 보낸 값을 검증하나
영향도: local · 출처: ai-suggested

문제 — `user_type`, `subject_id`, `game_status`는 클라이언트 값이다. Apps Script에서 검증할까?
옵션
  (A) 검증하지 않고 클라이언트 값임을 알고 쓴다. 본문 길이와 필드 존재만 확인한다
  (B) 로그인 사용자는 Supabase JWT를 함께 보내 Apps Script에서 검증한다
선택 — A
근거 — 게스트 ID와 `game_status`는 어느 방식으로도 검증되지 않는다. 회원 ID 검증은 B로 가능하지만 JWT 검증 코드가 Apps Script에 들어가고, 피드백에는 그 정도 엄밀함이 필요 없다. 정확한 기록은 서버 로그·통계로 확인한다. 본문이 비었거나 500자를 넘으면 행을 쓰지 않는다(화면 제한과 같은 값). 나머지 값은 형식만 확인한다(날짜 `YYYY-MM-DD`, 허용 값, UUID). 형식이 틀리면 성공 표시 없이 응답한다. 시트 헤더 메모에 클라이언트 값임을 남긴다
영향 — Apps Script, Verification
상태 — active

### Dec-12. Apps Script는 어느 시트에 쓰나
영향도: local · 출처: ai-suggested

문제 — 컬럼이 바뀌니(`quiz_date`, 사용자 식별자, `game_status` 등) 새로 쓸 곳이 필요하다. Make.com이 쓰는 곳과 어떻게 나누나?
옵션
  (A) 기존 탭에 컬럼을 추가해 이어 쓴다
  (B) 같은 스프레드시트 파일에 새 탭을 만든다
  (C) 새 스프레드시트 파일을 만들고 Apps Script를 그 파일에 붙인다. 기존 파일은 보관용으로 둔다
선택 — C
근거 — 전환 기간(Dec-14)에는 Make.com과 Apps Script가 동시에 써서, 한 곳에 쓰면 컬럼 구성이 다른 행이 섞인다. 기존 행에는 퀴즈 날짜와 식별자가 없어 성격도 다르다. 예전에 새 탭을 만들었더니 Make.com이 새 탭에 썼다(사용자 관찰). 그래서 B는 Make.com이 탭을 고르는 방식(이름·위치)을 확인해야 하고, 탭 순서를 바꾸면 다시 섞일 수 있다. C는 Make.com이 기존 파일만 알아 서로 엮이지 않는다. 대신 팀원에게 새 파일을 공유한다. Apps Script는 탭을 이름으로 찾고 헤더 이름에 맞춰 값을 넣는다. 그래서 처리 완료처럼 사람이 채우는 컬럼을 추가하거나 순서를 바꿔도 깨지지 않는다. 처리 완료 컬럼(`done`)이 있으면 새 행마다 빈 체크박스를 넣는다. 체크박스를 아래로 미리 깔면 빈 칸이 아니게 되어 새 행이 그 아래에 붙기 때문이다. 기존 행은 옮기지 않는다
영향 — Apps Script, Phase 2, Phase 4
상태 — active

### Dec-13. Apps Script 코드를 어디서 관리하나
영향도: local · 출처: ai-suggested

문제 — Apps Script 코드를 편집기에만 둘까, 저장소에도 둘까?
옵션
  (A) Apps Script 편집기에만 둔다
  (B) 저장소에 파일로 두고, 배포는 편집기에 붙여 넣어 한다
  (C) `clasp`로 저장소와 동기화
선택 — B
근거 — 전송 형식, 검증, 알림, 오류 처리가 모두 이 코드에 있어 프론트와 같이 리뷰할 수 있어야 한다. C는 이번 작업에 비해 도구가 늘어난다. 디스코드 웹훅 URL은 코드에 넣지 않고 스크립트 속성에서 읽는다. 위치는 `apps-script/feedback/Code.gs`이고, 배포 방법은 파일 머리 주석에 둔다
영향 — Phase 2
상태 — superseded by Dec-23

### Dec-14. 어떤 순서로 전환하나
영향도: local · 출처: ai-suggested

문제 — Make.com 웹훅을 언제 끄나?
옵션
  (A) 프론트 배포와 동시에 끈다
  (B) Apps Script 준비·확인 → 프론트 배포 → 웹훅 큐가 비고 배포 뒤 1~2주가 지나면 시나리오 종료·웹훅 삭제
선택 — B
근거 — 배포 뒤에도 이전 번들을 띄운 탭은 한동안 Make.com으로 보낸다. 크레딧 초과로 실행되지 않은 요청이 큐에 남아 있을 수 있어, 큐가 남은 채 웹훅을 지우면 쌓인 요청이 사라진다. 그 사이 Make.com이 쓴 행은 기존 파일에 둔다 (Dec-12). Supabase 방식 때 정한 내용을 이어받았다
영향 — Phase 4
상태 — active

### Dec-15. 테스트에서 Apps Script와 Sentry를 어떻게 흉내 내나
영향도: local · 출처: ai-suggested

문제 — 전송 흐름 화면 테스트에서 Apps Script와 Sentry를 무엇으로 대신하나?
옵션
  (A) `useFeedback`이나 전송 함수를 `vi.mock`
  (B) Apps Script는 fetch를 가로채는 fake(성공 / 성공 표시 없음 / 네트워크 오류 / 무응답), Sentry는 SDK를 mock해 `captureException` 호출을 본다
선택 — B
근거 — CLAUDE.md는 hook mock을 금지하고 외부 경계만 mock하게 한다. Apps Script는 HTTP 경계, Sentry는 Amplitude처럼 외부 SDK다. 요청 형식(`text/plain`, 행 내용)과 보고 여부·태그·본문 미포함을 바로 확인할 수 있다. Supabase insert stub(`src/test/fakeFeedbackTable.ts`)은 지운다
영향 — `src/app/feedback.test.tsx`, `src/test/`, Verification
상태 — active

### Dec-16. `Feedback Submitted`를 언제 보내나
영향도: local · 출처: ai-suggested

문제 — 지금은 저장에 성공한 뒤 보낸다. 응답을 기다리지 않게 되면(Dec-3) 언제 보내나?
옵션
  (A) 보내기를 누를 때 보낸다
  (B) 뒤에서 응답을 확인해 성공일 때만 보낸다
선택 — A
근거 — Amplitude에서 중요한 것은 실제로 저장됐는지보다 사용자가 피드백을 보내려 했다는 행동이다(사용자 판단). 화면에서도 누르는 순간이 보낸 순간이다. A면 이 이벤트 수와 시트 행 수의 차이가 곧 누락이라 누락 감지에 쓸 수 있다(Backlog). B는 페이지가 닫히면 이벤트가 빠져 그 비교가 흐려진다. 이벤트 이름과 속성은 바꾸지 않는다
영향 — `src/hooks/useFeedback.ts`, Backlog
상태 — active

### Dec-17. 수식처럼 보이는 본문을 어떻게 적나
영향도: local · 출처: ai-selected

문제 — 시트는 `=`, `+`, `-`, `@`로 시작하는 값을 수식으로 읽는다. 누구나 보낼 수 있는 본문을 그대로 적어도 되나?
옵션
  (A) 그대로 적는다
  (B) 그런 본문 앞에 `'`를 붙여 글자 그대로 적는다
선택 — B
근거 — A면 본문이 수식으로 실행된다. 시트 안 다른 값을 참조하거나, 시트를 내려받아 다른 프로그램에서 열 때 문제가 될 수 있다. `'`는 시트에 보이지 않고 값을 글자로 고정한다. 디스코드 알림에는 원래 본문을 보낸다
영향 — `apps-script/feedback/Code.gs`, Verification
상태 — active

### Dec-18. 웹앱 주소를 어디에 두나
영향도: local · 출처: user-suggested

문제 — Apps Script 웹앱 주소를 코드 상수로 둘까, 환경 변수로 둘까?
옵션
  (A) `useFeedback.ts` 상수 (Make.com 웹훅 주소와 같은 방식)
  (B) 커밋된 `.env`의 `NEXT_PUBLIC_FEEDBACK_URL`
선택 — B
근거 — 이 프로젝트는 게임 API 주소, Supabase URL, Amplitude 키 같은 공개 설정을 커밋된 `.env`에 둔다. 웹앱 주소도 공개 값이라 같은 곳이 맞다. `.env.local`로 개발 중에만 테스트용 웹앱을 가리킬 수 있어 실제 시트에 테스트 행이 쌓이지 않게 할 수 있다. A는 그런 전환이 코드 수정이다. 숨기는 효과는 둘 다 없다(`NEXT_PUBLIC_`은 번들에 들어감). Vitest는 `.env`를 읽지 않아 `src/test/setup.ts`에서 테스트용 주소를 둔다. 값이 없으면 전송을 실패로 보고 Sentry에 알린다
영향 — `.env`, `src/hooks/useFeedback.ts`, `src/test/setup.ts`
상태 — active

### Dec-19. 응답이 늦을 때 실패로 보고하나
영향도: significant · 출처: user-suggested

문제 — 2026-12-08 Sentry에 "10초 동안 응답 없음"이 왔다. 시트에는 행이 있었고, Apps Script 실행은 79초 걸렸다(시작 10:05:39, `received_at` 10:05:44, 디스코드 메시지 10:06:58). 저장된 피드백이 실패로 보고됐다. 늦은 응답을 어떻게 다루나?
옵션
  (A) 제한 시간을 늘린다
  (B) 10초에서 끊지 않고 끝까지 기다려, 10초가 지난 성공은 warning, 실패와 상한(약 6분)까지 무응답은 error로 나눈다
  (C) 제한 시간을 없앤다. 응답이 오면 `ok: true`가 아닌 결과만 error로 보고한다
선택 — C
근거 — 늦은 응답은 저장 실패의 증거가 아니다. 이번 건은 행을 쓴 뒤 디스코드 알림까지 74초가 걸렸고 저장에는 영향이 없었다. A는 79초 같은 지연을 담을 수 없고, 기다리는 만큼 정상 요청과 구분도 흐려진다. B는 10초나 6분 동안 페이지가 열려 있어야 분류가 되는데, 피드백을 보낸 사용자는 금방 창을 닫거나 화면을 옮겨 일부만 잡힌다(사용자 지적). 저장 실패는 서버 쪽(디스코드 실패 알림 Dec-5, 원문 로그 Dec-22)에서 잡히고, 실행 시간은 Apps Script 실행 기록에서 볼 수 있다. 프론트 보고가 꼭 필요한 건 서버에 닿지 못했거나 `doPost`가 돌지 않았거나 형식 검증에 걸린 경우이고, 셋 다 응답(또는 네트워크 오류)이 온다. 형식 거절과 저장 실패는 프론트에서 모두 `{ ok: false }`라 구분할 수 없으므로 `ok: false`는 계속 보고한다. 형식 거절은 프론트와 Apps Script의 값 규칙이 어긋난 버그라 서버 쪽에서는 알리지 않는다(Dec-11). C는 우리 코드가 요청을 끊어 생길 수 있는 누락도 없앤다. 응답이 끝없이 오지 않는 경우는 프론트에서 보고되지 않는다(감수)
영향 — `src/hooks/useFeedback.ts`, `src/app/feedback.test.tsx`, `src/test/fakeFeedbackScript.ts`, `docs/rules/sentry.md` 2장, Dec-4
상태 — active

### Dec-20. 오프라인에서 보내기를 누르면 어떻게 하나
영향도: local · 출처: ai-suggested

문제 — 응답을 기다리지 않아(Dec-3) 네트워크 오류가 나도 사용자에게는 보낸 것으로 보이고, 그날은 다시 보낼 수 없다. 보내지 못한 피드백을 어떻게 줄이나?
옵션
  (A) 지금처럼 둔다. 네트워크 오류는 Sentry로만 안다
  (B) 보내기 전에 `navigator.onLine`을 본다. 오프라인이면 보낸 상태로 바꾸지 않고, 실패 토스트를 띄우고, 입력을 그대로 둔다
  (C) B에 더해, 보낸 뒤 네트워크 오류가 나면 하루 1회 저장값을 지우고 입력 상태로 되돌려 다시 보내게 한다
  (D) 보낼 목록을 `localStorage`에 두고 성공할 때까지 다음 방문에 다시 보낸다. Apps Script는 id로 중복을 거른다
선택 — B
근거 — 보낸 뒤 네트워크 오류는 드물다. 피드백은 하루 10건 미만이고, 게임 요청이 되는 상태에서 누르는 거라 그 순간에만 끊길 일이 적다. C는 드문 경우를 위해 창 상태 되돌리기, 닫힌 뒤 안내, 본문 복원이 필요하다. 또 "Failed to fetch"는 저장 뒤 응답을 읽다가도 나서 중복 저장을 감수해야 한다. D는 id 컬럼과 중복 확인까지 들어 과하다(사용자 판단). B는 지하철·비행기처럼 아예 끊긴 경우를 보내기 전에 막는다. 아직 보낸 상태로 바꾸기 전이라 되돌릴 것이 없다. `navigator.onLine`이 true여도 연결이 된다는 보장은 없다. 그 경우는 A와 같다
영향 — `src/hooks/useFeedback.ts`, `src/app/feedback.test.tsx`, `src/test/network.ts`, Dec-3
상태 — active

### Dec-21. 오프라인으로 막힌 보내기를 기록하나
영향도: local · 출처: ai-selected

문제 — 오프라인이라 보내지 않은 경우(Dec-20) `Feedback Submitted`와 Sentry 보고를 보내나?
옵션
  (A) 둘 다 보내지 않는다
  (B) `Feedback Submitted`는 보낸다(누른 행동이라서, Dec-16)
선택 — A
근거 — 보낸 상태가 되지 않았고 사용자는 다시 누를 수 있다. 이벤트를 보내면 다시 눌렀을 때 두 번 남고, 이벤트 수와 시트 행 수를 맞춰 보는 누락 감지(Backlog)가 흐려진다. Sentry는 우리가 고칠 문제가 아니고 오프라인이라 어차피 나가지 않는다
영향 — `src/hooks/useFeedback.ts`, Dec-16
상태 — active

### Dec-22. Apps Script에 도착한 피드백 본문을 어디에 남기나
영향도: significant · 출처: user-suggested

문제 — 시트 저장이 실패하면 본문이 어디에도 남지 않는다. 형식 검증에 걸린 요청도 거절 이유만 남는다. 저장하지 못한 본문을 어떻게 되찾나?
옵션
  (A) 저장 실패 디스코드 알림에 본문을 넣는다
  (B) 실패 시 Sentry 보고에 본문을 넣는다
  (C) 검증을 통과한 요청만 저장 전에 Apps Script 실행 로그에 남긴다
  (D) 도착한 모든 요청의 원문을 `doPost` 맨 앞에서 실행 로그에 남긴다
선택 — D
근거 — A는 디스코드도 실패하면 본문이 사라지고, 보관을 디스코드에 기댄다(사용자 지적). B는 오류 도구에 사용자 입력을 남기지 않는 규칙(`docs/rules/sentry.md` 3장)을 깨고, 페이지가 닫히면 나가지 않는다. 실행 로그는 시트와 같은 계정의 소유자만 보고 외부로 나가지 않는다(Dec-24 이후에는 피드백 GCP 프로젝트에서 로그를 볼 권한이 있는 사람이 본다. 그 권한자는 최소로 둔다). 시트에 이미 모든 본문이 있어 새로 노출되는 곳도 없다. C보다 D가 단순하고, 형식 거절(프론트와 Apps Script가 어긋난 버그)과 JSON이 아닌 요청, `catch`가 돌지 않는 강제 종료(실행 제한 6분)까지 남는다. 스팸이 와도 로그는 알림이 아니라 사람을 귀찮게 하지 않는다(디스코드에 알리지 않는 Dec-5는 그대로). 공개 주소라 아주 큰 요청이 올 수 있어 앞 2,000자만 남긴다(ai-selected, 정상 요청은 본문 500자와 필드 몇 개라 잘리지 않음). 실행 로그는 보관 기간이 제한돼 장기 백업이 아니다. 실패 알림(Sentry, 디스코드)을 받으면 그 실행의 로그에서 시트로 옮겨 적는다
영향 — `apps-script/feedback/Code.gs`, Verification(Apps Script 확인), Dec-5, Dec-11
상태 — active

### Dec-23. Apps Script 코드를 어떻게 올리고 배포하나
영향도: local · 출처: user-suggested

문제 — Dec-13은 편집기에 붙여 넣어 배포하기로 했다. 2026-12-08 원문 로그(Dec-22)를 배포할 때 Claude가 clasp로 올리고 기존 배포 버전을 올렸다. 앞으로 어떻게 하나?
옵션
  (A) 편집기에 붙여 넣고 "배포 관리"에서 버전을 올린다 (Dec-13)
  (B) clasp로 올리고(`clasp push`) 기존 배포 ID로 버전을 올린다(`clasp create-deployment -i`)
선택 — B
근거 — 붙여 넣기는 사람 손이 들어 Claude가 고친 코드를 바로 배포·확인할 수 없고, 저장소와 편집기가 어긋나도 알기 어렵다. clasp는 저장소 폴더를 그대로 올리고, 받아 오기(`clasp clone`)로 편집기 코드가 저장소와 같은지 먼저 볼 수 있다. Dec-13이 걱정한 도구 추가는 `npx`로 설치 없이 쓰고 로그인 한 번이면 된다. `.clasp.json`(스크립트 ID)과 `appsscript.json`(매니페스트)을 `apps-script/feedback/`에 둔다(ai-selected). 스크립트 ID는 편집 권한이 있어야 쓸 수 있는 값이라 저장소에 두어도 된다. 디스코드 웹훅 URL은 여전히 스크립트 속성에만 둔다(Dec-6). 시트와 스크립트 속성, 첫 웹앱 배포는 편집기에서 한다. 절차는 `Code.gs` 머리 주석에 둔다
영향 — `apps-script/feedback/`, Phase 6, Dec-13
상태 — active

### Dec-24. Apps Script 로그를 어디서 보나
영향도: local · 출처: user-suggested

문제 — 원문 로그(Dec-22)를 배포했는데 편집기 실행 기록에 "로그가 없다"고 나왔다. 기본 GCP 프로젝트에서는 익명 사용자가 호출한 웹앱 실행의 로그를 볼 수 없다. 거절 이유(Dec-11), 디스코드 알림 실패(Dec-5, Dec-6) 로그도 그동안 보이지 않았다. 로그를 어떻게 보나?
옵션
  (A) Apps Script를 표준 GCP 프로젝트에 연결하고 로그 탐색기에서 본다
  (B) 원문을 같은 스프레드시트의 별도 탭에 적는다
선택 — A
근거 — A는 원문뿐 아니라 기존 로그(거절 이유, 디스코드 실패)까지 보이게 하고, 시트 서비스가 실패해도 남는다. B는 시트 장애·할당량 때 같이 실패하고, 공개 주소라 스팸이 탭에 쌓이며, 기존 로그는 여전히 안 보인다. 2026-12-08 연결 뒤 형식이 틀린 요청의 원문과 거절 이유가 로그 탐색기에 남는 것을 확인했다(사용자). 편집기 실행 기록에는 여전히 보이지 않는다. 로그는 Cloud Logging 기본 보관 기간(30일)이 지나면 사라진다
영향 — `apps-script/feedback/Code.gs`(되찾기 절차·주석), Prerequisites, Verification, Dec-5, Dec-22, Dec-25
상태 — active (연결 뒤 재승인은 Dec-25)

### Dec-25. 표준 GCP 프로젝트로 바꾼 뒤 웹앱 권한을 어떻게 유지하나
영향도: local · 출처: user-suggested

문제 — Dec-24로 표준 GCP 프로젝트에 연결하자 스크립트 권한 승인이 풀려, 운영 피드백이 시트에도 디스코드에도 가지 않았다(2026-12-08 오후 ~ 16:11 KST). 웹앱이 `doPost` 전에 "인증이 필요합니다"로 끝나 원문 로그(Dec-22)도 남지 않는다. 처음 확인 때는 형식이 틀린 요청만 보내 거절 응답이 오는 것만 보고 "다시 승인 없이 응답했다"고 잘못 판단했다. 기본 GCP 프로젝트로는 되돌릴 수 없다. 어느 프로젝트에 연결하고, 승인을 어떻게 유지하나?
옵션
  (A) Google 로그인용 GCP 프로젝트(`newmantle-489607`)에 연결한다
  (B) 피드백 전용 GCP 프로젝트를 만들고, 동의 화면을 테스트 상태로 둔다
  (C) 피드백 전용 GCP 프로젝트를 만들고, 동의 화면을 외부·프로덕션으로 게시한다
선택 — C
근거 — A는 로그인 동의 화면과 설정을 공유해, 피드백 쪽 변경이 로그인에 영향을 줄 수 있다(사용자 판단). B는 외부 앱의 테스트 상태라 시트·외부 요청 권한의 승인이 7일 뒤 만료되고, 그때마다 웹앱이 다시 멈춘다(ai-suggested). C는 Google 검증을 받지 않아 "확인하지 않은 앱" 경고가 뜨지만, 승인하는 사람이 스크립트 소유자 한 명뿐이라 문제없다. 개인 Gmail 계정이라 만료 없는 "내부" 유형은 고를 수 없다. 동의 화면의 홈페이지·처리방침은 서비스 주소로 둔다(웹앱 주소는 소유를 증명할 수 없는 도메인이고 엔드포인트를 드러낸다). 권한은 편집기에서 `authorize`를 한 번 실행해 받는다. 장애 동안 운영 주소로 온 권한 오류는 2건(14:44, 15:58 KST)이고 원문이 없어 되찾을 수 없다. 2026-12-08 재승인 뒤 dev 정상 요청이 로그·디스코드에 도착함을 확인했다(사용자). 앞으로 배포·GCP 변경 뒤에는 형식이 틀린 요청만이 아니라 정상 요청으로 시트·디스코드까지 확인한다
영향 — `apps-script/feedback/Code.gs`(처음 만들 때 절차, `authorize`), Prerequisites, Verification(Apps Script 확인), `docs/todo/privacy-terms.md`
상태 — active
