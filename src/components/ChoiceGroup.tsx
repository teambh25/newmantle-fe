"use client";

import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";

export type ChoiceOption<T extends string> = { value: T; label: string };

/** 두 칸 고르기 버튼. 칸 폭은 글자 길이와 상관없이 같게 해, 여러 줄에 놓여도 버튼 시작이 맞는다 */
export function ChoiceGroup<T extends string>({
  label,
  value,
  options,
  onChange,
  isExcel = false,
}: {
  /** 화면에 보이지 않는 그룹 이름 */
  label: string;
  value: T;
  options: ChoiceOption<T>[];
  onChange: (value: T) => void;
  isExcel?: boolean;
}) {
  return (
    <RadioGroupPrimitive.Root
      value={value}
      onValueChange={(v) => onChange(v as T)}
      aria-label={label}
      className={`flex p-0.5 ${isExcel ? "border border-gray-300 bg-[#f3f2f1] rounded-sm" : "bg-gray-100 dark:bg-zinc-800 rounded-lg"}`}
    >
      {options.map((option) => (
        <RadioGroupPrimitive.Item
          key={option.value}
          value={option.value}
          className={`w-11 py-0.5 text-sm text-center whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 ${isExcel
            ? "rounded-sm focus-visible:ring-[#217346] data-[state=checked]:bg-white data-[state=checked]:text-[#217346] data-[state=checked]:font-bold data-[state=checked]:shadow-sm data-[state=unchecked]:text-gray-600 data-[state=unchecked]:hover:bg-[#e1dfdd]"
            : "rounded-md focus-visible:ring-blue-600 data-[state=checked]:bg-white dark:data-[state=checked]:bg-zinc-900 data-[state=checked]:text-blue-600 dark:data-[state=checked]:text-blue-400 data-[state=checked]:font-semibold data-[state=checked]:shadow-sm data-[state=unchecked]:text-gray-500 dark:data-[state=unchecked]:text-zinc-300 data-[state=unchecked]:hover:text-gray-700 dark:data-[state=unchecked]:hover:text-zinc-200"
            }`}
        >
          {option.label}
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}
