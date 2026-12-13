import React, { useEffect, useRef, useState } from "react";
import type { LatestRow } from "@/utils/board";
import { useIsMobileWidth } from "@/hooks/useMediaQuery";
import TopBar from "./TopBar";

const BG = "bg-background dark:bg-card";

/**
 * 모바일에서 입력창이 화면 위에 붙으면 그 바로 밑에 상단바(머리줄 + 방금 입력)도 붙인다: 표를 보려고 내려도 방금 낸 단어의 결과가 보인다.
 * 상단바 모드는 상단바 자체를 붙이고, 카드 모드는 카드가 붙은 띠 밑으로 들어가기 시작하면 카드 위에 상단바를 겹쳐 띄운다(그 전엔 카드가 같은 정보를 보여 준다).
 * PC는 붙이지 않는다: 상단바 모드는 보통 상단바, 카드 모드는 아무것도 그리지 않는다
 */
export default function StickyTopBar({
  latest,
  top,
  onlyWhenStuck,
}: {
  latest: LatestRow | null;
  /** 붙은 입력창 띠 아래 끝 (화면 위에서 px) */
  top: number;
  onlyWhenStuck: boolean;
}) {
  const mobile = useIsMobileWidth();
  const ref = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    if (!mobile || !onlyWhenStuck) return;
    // 카드 바로 위의 높이 0인 붙는 자리가 띠 아래 끝에 닿았으면 카드가 띠 밑으로 들어가기 시작한 것
    const check = () => {
      const el = ref.current;
      setStuck(!!el && top > 0 && el.getBoundingClientRect().top <= top + 1);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [mobile, onlyWhenStuck, top]);

  if (!onlyWhenStuck) {
    if (!mobile) return <TopBar latest={latest} />;
    return (
      <div className={`sticky z-10 ${BG}`} style={{ top }}>
        <TopBar latest={latest} />
      </div>
    );
  }
  if (!mobile) return null;
  // 카드와 같은 정보의 겹친 사본이라 스크린 리더에서는 숨긴다
  return (
    <div ref={ref} aria-hidden="true" className="sticky z-10 h-0" style={{ top }}>
      {stuck && (
        <div className={BG}>
          <TopBar latest={latest} />
        </div>
      )}
    </div>
  );
}
