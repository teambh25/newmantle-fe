# 배포 뒤 `a[e] is not a function` 오류 (해결: Sentry 이슈 보관)

## 정리 (2026-11-30)
| 질문 | 답 |
| --- | --- |
| 원인 | 배포로 버전이 섞임. 통계 페이지가 쓰는 모듈 구성이 바뀐 #34(11-17)·#37(11-26) 뒤, 그 전 코드로 열린 페이지에서 난다. 처음 난 날(11-18)이 #34 다음 날이고, Sentry release는 모두 #37 이전 커밋이다 |
| 영향 | 화면 밖 미리 받기 실패. mechanism이 `auto.browser.global_handlers.onunhandledrejection`이라 오류 화면(`global-error.tsx`)은 뜨지 않는다. 통계를 누르면 전체 페이지 이동으로 열린다 |
| 심각도 | 낮음. 약 2주간 294명·459건, 하루 약 21명(하루 사용자 약 1000명의 2%)이지만 사용자는 거의 느끼지 못한다. 다시 접속하면 최신 release로 실행된다 |
| 대응 | 코드 변경 없음. Sentry에서 이 이슈를 Archive(Until escalating)했다 (2026-11-30) |

## 증상
- Sentry: `TypeError: a[e] is not a function at s (webpack-….js) at 56418 (app/stats/page-….js)`. 스택의 `import(/* webpackMode: "eager" */ ".../src/app/stats/page.tsx")`는 통계 페이지 파일의 시작 부분
- 처음 난 날은 2026-11-18. 그 뒤 배포와 상관없이 계속 난다 (마지막 배포 이틀 뒤인 11-30에도 남)
- 배포 직후 늘어난 때가 있다 (main 커밋 시각 기준). 11-26 급증은 통계 페이지가 쓰는 모듈이 바뀐 배포라 오류가 날 수 있는 예전 페이지가 #34·#36까지 넓어진 때다. #38·#39 뒤 오른 것은 배포 때문인지 사용량 때문인지 확인하지 않았다

| 배포 | 통계 페이지 코드 | 이 배포 뒤 오류가 날 수 있는 페이지 | Sentry |
| --- | --- | --- | --- |
| 2026-11-17 03:36 (#34) | 바뀜 (`src/app/stats/page.tsx`) | #33 이전 코드 | 다음 날 처음 남 |
| 2026-11-19 00:31 (#36) | 그대로 | 같음 | |
| 2026-11-26 19:41 (#37) | 바뀜 (Amplitude 이전, `src/utils/amplitude.ts`) | #36 이전 코드 전부 | 급증 |
| 2026-11-27 20:17 (#38) | 그대로 | 같음 | 다시 오름 |
| 2026-11-28 00:18 (#39) | 그대로 | 같음 | 잠깐 오름 |

- 다음에 통계 페이지가 쓰는 모듈 구성이 바뀌어 배포되면 #37~#39 코드로 열린 페이지에서 같은 오류가 난다. #37 뒤에 해결된 것이 아니다

## 확인한 것
- release별 이벤트 (이 이슈의 release 전부, 2026-11-30). release는 Vercel 빌드의 git 커밋 SHA라 `git log -1 <release>`로 어느 배포인지 안다

| release | 커밋 | 운영 기간 | 비율 |
| --- | --- | --- | --- |
| `d0819f4…` | #36 | 11-19 ~ 11-26 | 47% |
| `2e9a699…` | 공지 수정 | 11-17 ~ 11-19 | 17% |
| `1a059c7…` | #33 | 11-10 ~ 11-17 | 17% |
| `a486155…` | Amplitude user ID 연동 | 4-13 ~ 11-06 | 13% |
| `d317824…` | 배포 트리거 | 11-06 ~ 11-10 | 5% |

  - #37·#38·#39 release는 0건. 지금 운영(#39)끼리는 나지 않으므로 평소에도 나는 버그가 아니다
  - Sentry 설정(`src/instrumentation-client.ts`, `sentry.*.config.ts`, `next.config`, `package.json`)은 #36 뒤 main에서 바뀌지 않았다. 새 빌드가 보내지 않아서 0건일 이유는 없다
- Skew Protection은 오래전부터 켜져 있다 (배포 담당자). 운영 HTML의 파일 주소에 `?dpl=<배포 id>`가 붙어 있고, 예전 빌드 파일은 `dpl` 없이 요청하면 404다 (2026-11-30)
- Skew Protection 최대 유지 시간(Maximum Age): Pro 기본 12시간, **배포가 만들어진 시각부터** 센다. 지나면 요청한 배포 대신 지금 배포가 응답한다. 배포 보관 기간(Pro 운영 기본 30일)까지 늘릴 수 있다. 전체 페이지 이동(새로고침, 새 탭)은 고정하지 않는다 (Vercel 문서 Skew Protection)
  - 오류가 나는지는 예전 페이지를 만든 배포가 12시간을 넘었는지로 정해진다. 위 release는 모두 12시간을 넘었다
- 캐시 설정: 서비스 워커·PWA 없음. HTML은 `cache-control: public, max-age=0, must-revalidate`. JS 파일 이름에 내용 해시가 있어, 새로 받는 페이지에서는 캐시로 버전이 섞이지 않는다. 섞이는 것은 브라우저가 저장해 둔 예전 페이지를 되살릴 때다 (아래 해석)
- 통계 링크: 헤더의 `StatsLink.tsx`, excel 테마 `SheetTabs.tsx` 모두 `next/link`라 화면에 보이면 미리 받는다(prefetch)

## 한 사례 (Sentry breadcrumbs, 2026-11-30 05:15:49 UTC)
| 시각(초) | 일어난 일 |
| --- | --- |
| .295 | `navigation / → /`: 메인 페이지가 막 열림 |
| .332, .333 | `/stats?_rsc`, `/rule?_rsc` 요청 (헤더 링크 미리 받기) |
| .348 | 콘솔: `Failed to fetch RSC payload for …/stats. Falling back to browser navigation.` + `a[e] is not a function` |
| .355 | Sentry 예외 |

- 런타임(`webpack-….js`)과 `742-….js`는 `dpl_5DLJ…`(예전 배포), `app/stats/page-….js`는 `dpl_BEUq…`(그때 운영 배포)
- 해석
  - 오래 켜 둔 탭에서 사용자가 통계로 이동한 것이 아니다. **예전 배포의 페이지가 막 열리고**, 헤더 통계 링크를 미리 받다가 새 배포 파일을 받아 났다. 그래서 오류가 stats에 몰린다 (rule에서도 날 수 있다)
  - 예전 배포는 만들어진 지 12시간이 지나 Skew Protection이 고정하지 않았다
  - 예전 페이지가 열린 이유: 모바일 백그라운드 탭 되살리기가 가장 유력하다 (추정)
    - Sentry 기기 분포(이벤트 수, 2026-11-30): iPhone·iPad 약 44%, `K`(Android Chrome, 모델명을 숨김) 약 44%, 갤럭시 모델명 1% 미만, 데스크톱(Mac, 빈 값) 약 12%. 모바일이 약 90%
    - 브라우저는 Safari, 삼성 인터넷, Chrome 모바일 등 다양하다. 특정 브라우저 버그가 아니라 모바일 브라우저 공통 동작으로 본다: 오래 안 본 탭을 메모리에서 내렸다가, 돌아오면 서버에 다시 묻지 않고 저장해 둔 페이지와 JS로 되살린다
    - 매일 같은 탭을 다시 여는 게임이라 특히 잦다. 데스크톱은 브라우저를 다시 켤 때의 탭 복원으로 본다
    - 공유 링크·북마크·주소 입력은 전체 페이지 로드라 지금 배포가 응답한다. 예전 코드가 실행되지 않는다 (배포별 `*.vercel.app` 주소는 예외)
- 사용자 영향: 거의 없음. mechanism이 `onunhandledrejection`이라 화면을 그리다 난 오류가 아니고, 오류 화면(`global-error.tsx`)은 뜨지 않는다. 콘솔 로그대로 통계를 누르면 전체 페이지 이동으로 연다

## 통계 페이지에서 바뀐 것
- `src/app/stats/page.tsx` 변경은 몇 줄뿐이다. 공통점은 메인 화면과 함께 쓰는 파일을 새로 import한 것
  - #34: `@/components/StatsLink`의 `markStatsTooltipDismissed` (`StatsLink.tsx`도 #34에서 새로 생김)
  - #37: 새 파일 `@/utils/analytics`, 바뀐 `@/utils/amplitude`
- 빌드는 여러 페이지가 쓰는 파일을 공유 파일로 묶는다. 새 통계 파일은 그 모듈이 이미 있다고 보고 부르는데, 예전 페이지에는 없어서 `a[e] is not a function`이 난다. 어느 모듈인지는 압축된 이름이라 확인하지 못했다 (위 둘이 유력)
- 그래서 통계 화면을 크게 바꾸지 않아도, 공유 파일 import 한 줄만 바뀌어도 난다

## 대응
- 코드는 고치지 않는다. 사용자 영향이 거의 없고, 다시 접속하면 최신 release로 실행된다
- Sentry에서 이 이슈를 Archive(Until escalating)했다 (2026-11-30). 알림 전체는 끄지 않는다. 비정상으로 늘면 다시 알린다
- 통계 페이지가 쓰는 모듈 구성이 다시 바뀌면 같은 오류가 새 이슈로 잡힐 수 있다. 같은 오류인지 확인하고(release가 지금 운영보다 예전, mechanism `onunhandledrejection`) 같은 방법으로 보관한다
- 하지 않기로 한 것
  - Sentry 걸러내기(`beforeSend`, 대시보드 필터): Archive로 충분하다
  - Maximum Age 늘리기: 최대 30일이라 일부만 막는다. 필요하면 배포 담당자에게 요청한다
  - HTML `no-store`: 뒤로 가기 즉시 복원(bfcache)이 꺼질 수 있고, 모바일 탭 되살리기에 효과가 있는지도 모른다
  - 오류 화면 자동 새로고침: 이 오류는 오류 화면까지 오지 않는다 (`docs/todo/error-page.md`, 보류)
