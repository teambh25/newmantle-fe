import React, { useEffect, useRef, useState } from "react";
import type { LatestRow } from "@/utils/board";
import { useIsMobileWidth } from "@/hooks/useMediaQuery";
import TopBar from "./TopBar";
import type { SortControl } from "./HistoryHeader";

const BG = "bg-background dark:bg-card";

/** 상단바 모드. 모바일에서는 화면 위에 붙은 입력창 바로 밑에 같이 붙어, 표를 내려도 방금 낸 단어의 결과가 보인다. PC는 보통 상단바 */
export default function StickyTopBar({
  latest,
  top,
  sortControl,
}: {
  latest: LatestRow | null;
  sortControl: SortControl;
  /** 붙은 입력창 띠 아래 끝 (화면 위에서 px) */
  top: number;
}) {
  const mobile = useIsMobileWidth();
  if (!mobile) return <TopBar latest={latest} sortControl={sortControl} />;
  return (
    <div className={`sticky z-10 ${BG}`} style={{ top }}>
      <TopBar latest={latest} sortControl={sortControl} />
    </div>
  );
}

// 기록 표 위 여백(mt-3). 이 자리 표시는 표 바로 위에 있어, 표 머리줄은 이만큼 아래에서 시작한다
const TABLE_GAP = 12;

/**
 * 카드 모드(모바일). 기록 표 머리줄이 붙은 입력창 밑에 닿으면, 상단바 모드와 같은 상단바를 그 자리에 겹쳐 띄운다.
 * 상단바 머리줄이 표 머리줄을 정확히 덮어 머리줄이 두 번 보이지 않는다. 그 전(카드가 들어가는 동안)은 카드가 보이므로 띄우지 않는다. PC는 아무것도 그리지 않는다
 */
export function StuckTopBar({
  latest,
  top,
  sortControl,
}: {
  latest: LatestRow | null;
  sortControl: SortControl;
  /** 붙은 입력창 띠 아래 끝 (화면 위에서 px) */
  top: number;
}) {
  const mobile = useIsMobileWidth();
  const ref = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    if (!mobile) return;
    // 표 바로 위의 높이 0인 붙는 자리가 띠 아래 끝보다 TABLE_GAP만큼 위로 올라갔으면 표 머리줄이 띠 아래 끝에 닿은 것
    const check = () => {
      const el = ref.current;
      setStuck(!!el && top > 0 && el.getBoundingClientRect().top <= top - TABLE_GAP + 1);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [mobile, top]);

  if (!mobile) return null;
  // 방금 입력을 겹쳐 보여 주는 사본이라 스크린 리더에서는 숨긴다 (카드가 같은 내용을 읽어 준다)
  return (
    <div ref={ref} aria-hidden="true" className="sticky z-10 h-0" style={{ top: top - TABLE_GAP }}>
      {stuck && (
        <div className={BG} style={{ marginTop: TABLE_GAP }}>
          <TopBar latest={latest} sortControl={sortControl} copy />
        </div>
      )}
    </div>
  );
}
