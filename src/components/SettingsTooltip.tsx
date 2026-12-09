"use client";
import { X } from "lucide-react";
import { useAutoDismiss } from "@/hooks/useAutoDismiss";

const BODY_STYLE = {
  classic: "rounded-md border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-700 dark:text-zinc-200 shadow-md",
  excel: "rounded-sm border border-[#d4d4d4] bg-white text-[#333] shadow-md",
} as const;

/**
 * 설정 안내 말풍선: 설정에서 보기 방식과 테마를 바꿀 수 있다고 알린다.
 * 설정 버튼을 감싼 `relative` 요소 안에 둔다. 버튼 아래, 오른쪽 끝을 맞춰 좁은 화면에서도 안 잘린다.
 * 본문·X를 누르거나 보인 지 5초면 끝난다 (설정 버튼을 누를 때 끝내는 건 버튼 쪽에서)
 */
export default function SettingsTooltip({
  variant,
  onDismiss,
}: {
  variant: "classic" | "excel";
  onDismiss: () => void;
}) {
  // 마운트된 동안만 센다: 앞 순서 안내를 기다린 시간은 빼고, 실제로 보인 순간부터 5초
  useAutoDismiss(true, onDismiss);

  return (
    <div className="absolute top-full right-0 mt-2 z-[9999]">
      <button
        type="button"
        aria-label="설정 안내"
        onClick={onDismiss}
        className={`block px-2.5 py-1.5 text-xs font-normal leading-tight text-left whitespace-nowrap cursor-pointer ${BODY_STYLE[variant]}`}
      >
        설정에서 보기 방식과
        <br />
        테마를 바꿀 수 있어요
      </button>
      <button
        type="button"
        aria-label="설정 안내 닫기"
        onClick={onDismiss}
        className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-gray-400 dark:bg-zinc-500 hover:bg-gray-500 text-white rounded-full flex items-center justify-center"
      >
        <X size={10} />
      </button>
      {/* 꼬리: 위 설정 버튼(폭 32px) 가운데를 가리킨다 */}
      <div
        aria-hidden="true"
        className={`absolute -top-1 right-3 w-2 h-2 rotate-45 bg-white dark:bg-zinc-900 border-l border-t ${
          variant === "excel" ? "border-[#d4d4d4]" : "border-gray-200 dark:border-zinc-800"
        }`}
      />
    </div>
  );
}
