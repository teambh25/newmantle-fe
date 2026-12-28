# Sentry 보고 규칙

Sentry에 어떤 오류를, 어떤 모양으로 보내는지 정한다. 오류 보고를 추가하거나 바꿀 때 이 문서를 먼저 고친다.
결정 이유는 `docs/specs/dev-mode/decisions.md`(Dec-7, Dec-8, Dec-11, Dec-12), `docs/specs/feedback-migration/decisions.md`(Dec-4, Dec-19, Dec-21), `docs/specs/amplitude-migration/decisions.md`(Dec-17).

## 1. 역할 분담

| 무엇을 알아채나 | 어디서 |
|---|---|
| 프론트 코드 버그 (처리 안 된 오류, 화면이 죽음) | Sentry 자동 수집 |
| 사용자에게 보이지 않거나 우리에게 알려지지 않는 기능 실패 (피드백 전송, 공유 링크 복사) | Sentry 직접 보고 (2장) |
| 게임 서버 장애 (응답 없음, 5xx) | 서버 쪽에서 본다. 프론트에서 Sentry로 보내지 않는다 (4장) |
| 사용 행동 (방문, 공유, 피드백 등) | Amplitude (`docs/rules/amplitude.md`). 오류는 Amplitude에 보내지 않는다 |

## 2. 지금 보내는 것

| 종류 | 언제 | 오류 이름 | 태그 | 위치 |
|---|---|---|---|---|
| 자동 | 브라우저에서 처리 안 된 오류·Promise 거부 | 원래 오류 | 없음 | SDK 기본 |
| 자동 | 화면 렌더링 중 앱 전체가 죽음 | 원래 오류 | 없음 | `src/app/global-error.tsx` |
| 자동 | 서버 요청 처리 중 오류 | 원래 오류 | 없음 | `src/instrumentation.ts` (`onRequestError`) |
| 직접 | 피드백 전송 실패 (성공 표시 없는 응답, 네트워크 오류). 늦은 응답과 오프라인으로 막힌 보내기는 보내지 않는다 | `FeedbackSendError` | `feature: feedback` | `src/hooks/useFeedback.ts` |
| 직접 | 공유 텍스트 복사 실패 | `ShareError` | `feature: share`, `method: text_copy` | `src/hooks/useShareLink.ts` |
| 직접 | 공유 이미지 만들기 실패 | `ShareError` | `feature: share`, `method: image` | `src/hooks/useShareImage.ts` |

## 3. 직접 보고하는 법

- **언제 보내나:** `catch`로 잡은 실패 중, 사용자 화면에 드러나지 않거나 드러나도 우리에게 알려질 길이 없는 것만 보낸다. 잡은 오류는 Sentry가 자동으로 보내지 않는다
- **이름 붙인 오류로 감싼다:** 알림 메일 제목이 `오류 이름: 메시지`라, 제목만 보고 어느 기능인지 알게 한다
  - 이름: 기능 이름 + `Error` (예: `FeedbackSendError`, `ShareError`). 파일 안에 `Error`를 상속한 클래스로 둔다
  - 메시지: `<기능> 실패: <무엇이 실패했는지>` 형식. 원인을 알 수 있는 짧은 이유(상태 코드, 시간 초과 등)를 붙인다
  - 원래 오류는 `cause`로 남긴다. 버리지 않는다
- **태그:** `feature`(기능 이름)는 반드시 단다. 같은 기능 안에서 경로가 여럿이면 `method` 등을 더한다. Sentry에서 기능별로 걸러 보고, 알림 규칙을 나눌 때 쓴다
- **보내지 않는 값:** 사용자가 입력한 본문(피드백 등)은 오류 메시지·태그·추가 정보에 넣지 않는다. Amplitude와 같은 규칙이다
- **테스트:** Sentry는 `captureException` spy로 mock한다(`src/test/setup.ts`). 보고 여부·횟수, 오류 이름, 태그를 확인하고 메시지 문구는 확인하지 않는다

## 4. 보내지 않는 것

- **게임 요청 실패 (단어 제출·힌트·포기의 5xx, 시간 초과):** 사용자 쪽 네트워크 문제와 서버 장애를 구분할 수 없고, 장애 때 접속자 수만큼 한꺼번에 쌓인다. 화면에 실패를 보여 주는 것으로 끝낸다
  - 서버 장애는 서버 쪽에서 알아챈다: 바깥에서 API를 주기적으로 호출하는 가동 감시(uptime monitor), 백엔드 자체 오류 수집
  - 나중에 프론트에서 보내기로 하면, 샘플링(일부만 보내기)과 "짧은 시간에 N번 이상일 때만 알림" 규칙을 함께 쓴다
- **사용자가 취소한 것:** 네이티브 공유 시트를 닫음(`AbortError`) 등
- **개발 중 오류:** 4장이 아니라 5장의 설정으로 막는다

## 5. 설정

- 초기화 옵션은 `sentry.options.ts` 한 곳에 둔다. 브라우저·서버·edge 초기화 파일(`src/instrumentation-client.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`)은 이 옵션으로 초기화만 한다
- DSN은 `.env`의 `NEXT_PUBLIC_SENTRY_DSN`. 브라우저 번들에 실리는 공개 값이다. 값이 없으면 Sentry는 아무것도 보내지 않으므로, 배포 환경에 변수를 따로 두면 함께 넣는다
- 운영 빌드(`NODE_ENV === "production"`)에서만 보낸다. `npm run dev`의 오류는 보내지 않는다. 로컬에서 `npm run build && npm start`로 띄우면 보낸다

## 6. 알림

- 지금: Sentry 기본 알림(새 이슈 메일)
- 알림 규칙을 나눌 때는 태그 `feature`를 기준으로 한다 (예: 피드백 실패는 바로, 그 밖은 묶어서)
- 알림 규칙과 Discord 연동은 Sentry 대시보드에서 설정한다. TODO: 정하면 여기에 적는다
- 보관(Archive)한 이슈
  - 배포 뒤 버전 섞임 `TypeError: a[e] is not a function` (2026-11-30, Until escalating)
    - 원인: 통계 페이지가 쓰는 모듈 구성이 바뀐 배포 뒤, 그 전 코드로 열린 페이지(주로 모바일 백그라운드 탭 되살리기)가 헤더 통계 링크를 미리 받다가 새 배포 파일을 받아 난다. Skew Protection Maximum Age(12시간)를 넘긴 예전 배포라 고정되지 않는다
    - 영향: 거의 없음. `onunhandledrejection`이라 오류 화면은 뜨지 않고, 통계를 누르면 전체 페이지 이동으로 최신 release가 열린다. 코드는 고치지 않는다
    - 같은 오류인지 알아보기: release가 지금 운영보다 예전 커밋, mechanism `auto.browser.global_handlers.onunhandledrejection`, 스택에 `app/stats/page`(또는 `app/rule/page`). 맞으면 새 이슈로 잡혀도 같은 방법으로 보관한다
    - 조사 기록: PR #40의 커밋 f60ddf9 (`docs/todo/deploy-skew-error.md`)
