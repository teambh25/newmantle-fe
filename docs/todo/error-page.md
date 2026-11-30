# 오류 화면 바꾸기 (보류)

> 보류: Sentry에 `global-error.tsx`가 보낸 이벤트(mechanism `generic`, handled `yes`)가 실제로 있을 때만 한다. 거의 없으면 이 파일을 지운다

## 문제
- 화면이 죽으면 Next.js 기본 오류 페이지가 뜬다: 흰 바탕에 영어 한 줄, 헤더·버튼·돌아가기 없음
  - 사용자는 무엇이 잘못됐는지, 무엇을 해야 하는지 모른다. 새로고침하면 대부분 바로 돌아오는데 그 안내가 없다
- Sentry에 가장 많은 오류인 배포 뒤 버전 섞임(`TypeError: a[e] is not a function`)은 이 화면까지 오지 않는다 (`onunhandledrejection`, `docs/todo/deploy-skew-error.md`). 이 작업은 다른 오류로 화면이 죽을 때를 위한 안전망이다

## 원인
| 위치 | 지금 |
| --- | --- |
| `src/app/global-error.tsx` | Sentry 보고 뒤 `NextError`(`statusCode={0}`)를 그대로 보여 줌. `lang="en"` |
| `src/app/**/error.tsx` | 없음. 그래서 어떤 페이지의 오류든 앱 전체 오류 화면으로 간다 |

## 할 것
1. 오류 화면을 우리 화면으로 바꾼다
   - 한국어 안내, 새로고침 버튼, 메인으로 가기. 게임 기록은 남아 있다는 점을 알려 안심시킨다 (기록은 localStorage에 있어 지워지지 않음)
   - `global-error.tsx`는 layout을 대신하므로 `<html lang="ko">`·폰트·기본 스타일을 직접 넣는다
   - 필요하면 `src/app/error.tsx`도 둬서 layout(헤더)은 살린 채 본문만 오류 화면으로 바꾸는 것을 검토
   - Sentry 보고는 그대로 둔다

## 확인
- 화면 모양(문구, 버튼 배치, 모바일)은 눈으로 본다. 오류 화면은 `npm run dev`에서 개발 오버레이에 가려지므로 `npm run build && npm start`로 본다
- 새로고침 버튼은 로직이 있으므로 테스트한다
