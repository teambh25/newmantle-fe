import { useEffect, useState, type RefObject } from "react";

/** 표시 요소(보통 높이 0)의 위끝이 페이지 화면(layout viewport) 위로 지나갔는지. 스크롤로 그 아래까지 내려왔을 때 true */
export function useScrolledPast(ref: RefObject<HTMLElement>): boolean {
  const [past, setPast] = useState(false);

  useEffect(() => {
    const check = () => {
      const el = ref.current;
      setPast(!!el && el.getBoundingClientRect().top < 0);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [ref]);

  return past;
}
