import React, { useEffect, useRef, useState } from "react";
import type { LatestRow } from "@/utils/board";
import { useIsMobileWidth } from "@/hooks/useMediaQuery";
import TopBar from "./TopBar";
import { CardTitle } from "./ProgressCard";

const BG = "bg-background dark:bg-card";

/** 상단바 모드. 모바일에서는 화면 위에 붙은 입력창 바로 밑에 같이 붙어, 표를 내려도 방금 낸 단어의 결과가 보인다. PC는 보통 상단바 */
export default function StickyTopBar({
  latest,
  top,
}: {
  latest: LatestRow | null;
  /** 붙은 입력창 띠 아래 끝 (화면 위에서 px) */
  top: number;
}) {
  const mobile = useIsMobileWidth();
  if (!mobile) return <TopBar latest={latest} />;
  return (
    <div className={`sticky z-10 ${BG}`} style={{ top }}>
      <TopBar latest={latest} />
    </div>
  );
}

/**
 * 카드 모드(모바일). 카드가 붙은 입력창 밑으로 들어가기 시작하면 카드 제목을 그 자리에 겹쳐 띄워, 제목만 입력창 밑에 붙어 있는 것처럼 보이게 한다.
 * 카드 자체를 붙이지 않는 건 게이지까지 붙으면 표 볼 자리가 너무 줄어서. PC는 아무것도 그리지 않는다
 */
export function StuckCardTitle({
  latest,
  error,
  top,
}: {
  latest: LatestRow | null;
  error: string | null;
  /** 붙은 입력창 띠 아래 끝 (화면 위에서 px) */
  top: number;
}) {
  const mobile = useIsMobileWidth();
  const ref = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    if (!mobile) return;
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
  }, [mobile, top]);

  if (!mobile) return null;
  // 카드 제목의 겹친 사본이라 스크린 리더에서는 숨긴다. 카드와 같은 안쪽 여백이라 닿는 순간 진짜 제목과 같은 자리에 겹친다
  return (
    <div ref={ref} aria-hidden="true" className="sticky z-10 h-0" style={{ top }}>
      {stuck && (
        <div className={`${BG} px-4 pt-2`}>
          <CardTitle latest={latest} error={error} />
        </div>
      )}
    </div>
  );
}
