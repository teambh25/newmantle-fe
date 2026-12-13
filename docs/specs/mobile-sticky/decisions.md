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
상태 — active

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
