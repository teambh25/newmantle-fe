import React from "react";
import Link from "next/link";
import { Github } from "lucide-react";

// 푸터는 눈에 띄지 않게: 링크는 두 모드 모두 회색(파랑은 의미 있는 강조에만). 라이트는 바탕보다 어두운 띠가 뒤로 물러나 보여 띠를 두고, 다크는 밝은 띠가 앞으로 튀어 띠 없이 바탕에 녹인다
// 배경은 전체 폭, 내용은 게임 화면과 같은 폭(max-w-2xl)으로 가운데 정렬 (docs/archive/ui/footer/plan.md)
const Footer: React.FC = () => {
  return (
    <footer className="w-full mt-6 py-4 bg-gray-100 dark:bg-transparent">
      <div className="w-full max-w-2xl mx-auto px-4 flex flex-col items-center gap-2">
        <div className="flex space-x-4">
          {/* 페이지를 새로 불러오지 않아 상단바 로그인 정보를 다시 받지 않는다 */}
          <Link href="/terms" className="text-sm text-gray-600 dark:text-zinc-400 hover:underline">
            이용약관
          </Link>
          <a href="#" className="text-sm text-gray-600 dark:text-zinc-400 hover:underline">
            개인정보처리방침
          </a>
          <a href="mailto:teambh25@gmail.com" className="text-sm text-gray-600 dark:text-zinc-400 hover:underline">
            문의하기
          </a>
        </div>
        {/* 원작 출처 표기. 다크에서는 거의 안 보여도 되는 장식이라 대비 기준(4.5)보다 일부러 흐리게 */}
        <p className="text-center text-xs text-gray-400 dark:text-zinc-600">
          <a
            href="https://github.com/teambh25/newmantle-fe"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="소스코드 (GitHub)"
            title="소스코드 (GitHub)"
            className="inline-flex align-middle hover:text-gray-600 dark:hover:text-zinc-400"
          >
            <Github size={14} aria-hidden="true" />
          </a>{" "}
          뉴맨틀은{" "}
          <a
            href="https://semantle-ko.newsjel.ly/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-gray-600 dark:hover:text-zinc-400"
          >
            꼬맨틀
          </a>
          에서 영감을 받아 만들었어요.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
