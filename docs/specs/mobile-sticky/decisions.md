# mobile-sticky 결정 기록

영향도: foundation / significant / local · 출처: user-suggested / ai-suggested / ai-selected

### Dec-1. 휴대폰에서만 입력창을 화면 위에 붙인다
영향도: significant · 출처: user-suggested

문제 — PC에서 기각한 sticky(main-ui Dec-14)를 휴대폰에서는 쓸까?
옵션
  (A) 휴대폰에서도 지금처럼 붙이지 않는다
  (B) 휴대폰(`pointer: coarse`)에서만 붙인다
선택 — B
근거 — 사용자 결정. PC는 Tab으로 입력창에 바로 돌아오지만 휴대폰은 그런 길이 없고, 짧은 화면에서 표를 조금만 내려도 입력창이 사라진다. 판별은 화면 폭이 아니라 `pointer`로 해서 작은 창의 PC는 지금 그대로 둔다(ai-selected)
영향 — Phase 1, main-ui Dec-14
상태 — superseded by Dec-3

### Dec-2. 붙는 범위는 시험 브랜치와 같게: 입력창 줄 + 상단바
영향도: local · 출처: ai-selected

문제 — 입력창만 붙일까, 방금 입력(상단바)도 같이 붙일까?
옵션
  (A) 입력창 줄만
  (B) 입력창 줄 + 상단바. 카드 모드는 카드가 가려지기 시작할 때 상단바를 겹쳐 띄움 (`try/sticky-input`과 같음)
선택 — B
근거 — 사용자가 시험 브랜치를 참고하라고 했다. 아래 표를 보며 입력할 때 방금 낸 단어의 결과가 같이 보여야 다음 단어를 고른다. A는 붙는 높이가 작지만 입력 결과를 보려면 다시 올라가야 한다. 위 여백 12px도 시험 브랜치 값 그대로
영향 — Phase 1
상태 — active

### Dec-3. 모바일 판별은 화면 폭: 기존 기준을 공용 훅 하나로
영향도: significant · 출처: user-suggested

문제 — Dec-1의 `pointer: coarse`는 팝업 아래 시트·통계 캘린더가 쓰는 화면 폭 기준과 다르다. 어느 기준을 쓰고, 어떻게 맞출까?
옵션
  (A) `pointer: coarse` 유지
  (B) 화면 폭(Tailwind `sm` 640px 미만)을 공용 훅으로 빼서 팝업·통계 캘린더·sticky가 같이 쓴다
선택 — B
근거 — 사용자 결정. 붙이기는 화면 배치 문제라 배치 전반이 따르는 폭 기준이 맞고, 같은 경계를 파일마다 따로 적으면 어긋난다. A는 태블릿에서도 붙고, 좁은 PC 창에서는 붙지 않아 다른 모바일 배치와 따로 논다. 터치 여부(`pointer`)는 배치가 아니라 입력 방식에 따른 동작(기기 공유 창, 키보드 안내)에만 쓴다
영향 — Phase 1, Dec-1
상태 — active
