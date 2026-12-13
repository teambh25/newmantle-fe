import React, { useEffect, useRef, useState } from "react";
import type { LatestRow } from "@/utils/board";
import { useIsMobileWidth } from "@/hooks/useMediaQuery";
import TopBar from "./TopBar";
import { CardTitle } from "./ProgressCard";

const BG = "bg-background dark:bg-card";

// 붙은 제목은 카드 안 제목보다 이만큼 위(입력창 쪽)에 글자가 온다: 카드 위 여백(8) + 제목 줄 글자 가운데(17) − 낮은 제목 줄 글자 가운데(16).
// 진짜 제목 글자가 그 자리에 닿는 순간 바꿔 띄워야 바뀔 때 튀지 않는다
const LIFT = 9;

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
    // 카드 바로 위의 높이 0인 붙는 자리가 띠 아래 끝보다 LIFT만큼 위로 올라갔으면, 진짜 제목 글자가 붙은 제목 글자 자리에 온 것
    const check = () => {
      const el = ref.current;
      setStuck(!!el && top > 0 && el.getBoundingClientRect().top <= top - LIFT + 1);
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
  // 카드 제목의 겹친 사본이라 스크린 리더에서는 숨긴다. 입력창 띠에 바로 이어 낮게 붙이고, 밑줄로 아래 표와 나눈다
  return (
    <div ref={ref} aria-hidden="true" className="sticky z-10 h-0" style={{ top: top - LIFT }}>
      {stuck && (
        <div className={`${BG} px-4 border-b border-gray-200 dark:border-zinc-700/50`} style={{ marginTop: LIFT }}>
          <CardTitle latest={latest} error={error} compact />
        </div>
      )}
    </div>
  );
}
