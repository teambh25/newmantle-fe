import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { SortControl } from "@/hooks/useHistorySort";
import type { HistorySort } from "@/utils/analytics";
import {
  AArrowDown,
  AArrowUp,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownUp,
  ArrowUpRight,
  Baseline,
  Bold,
  Check,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Grid3x3,
  IndentDecrease,
  IndentIncrease,
  Italic,
  PaintBucket,
  Paintbrush,
  Palette,
  Percent,
  Rows3,
  Scissors,
  Search,
  Sigma,
  Table,
  TableCellsMerge,
  Underline,
  WrapText,
} from "lucide-react";
import { HoverTip } from "./HoverTip";

// 엑셀 홈 탭 리본. 장식이고, 글꼴 크기 칸 자리에만 시도 횟수를 보여 주고 Sort & Filter만 누를 수 있다 (docs/specs/excel-ui Dec-59, Dec-67, Dec-88)
// 장식은 누를 수 있어 보이지 않게 hover 음영·포인터를 두지 않는다 (Dec-78)
// 좁은 화면에서는 오른쪽 그룹부터 숨긴다
// 그룹 이름이 한 줄에 맞도록 그룹 안 높이를 넘기지 않는다 (작은 아이콘 세 줄이면 한 줄 18px)

/** 그룹: 위에 버튼들, 아래 작은 회색 이름, 오른쪽 구분선 */
function Group({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`flex flex-col justify-between px-2 border-r border-gray-300 shrink-0 ${className}`}>
      <div className="flex items-start gap-1 flex-1">{children}</div>
      <span className="text-[10px] text-gray-500 text-center leading-none pt-1">{label}</span>
    </div>
  );
}

/** 작은 아이콘 버튼 (장식) */
function Icon({ icon: I, className = "" }: { icon: React.ElementType; className?: string }) {
  return (
    <span className={`w-6 h-6 flex items-center justify-center text-gray-700 ${className}`} aria-hidden="true">
      <I size={15} />
    </span>
  );
}

/** 글자로 그린 작은 아이콘 (₩ , 등) */
function Glyph({ wide = false, className = "", children }: { wide?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <span
      className={`${wide ? "px-1" : "w-6"} h-6 flex items-center justify-center text-[11px] text-gray-700 ${className}`}
      aria-hidden="true"
    >
      {children}
    </span>
  );
}

/** Clipboard 오른쪽 작은 아이콘. 넓은 화면에서는 엑셀처럼 옆에 이름 */
function SmallButton({ icon: I, label }: { icon: React.ElementType; label: string }) {
  return (
    <span className="h-[18px] flex items-center gap-1 px-1 text-gray-700" aria-hidden="true">
      <I size={13} />
      <span className="hidden xl:inline text-[10px] whitespace-nowrap">{label}</span>
    </span>
  );
}

/** 엑셀 세로 맞춤 아이콘: 가로줄 세 개가 위·가운데·아래로 붙는다 */
function VAlign({ at }: { at: "top" | "middle" | "bottom" }) {
  const y0 = { top: 4, middle: 8, bottom: 12 }[at];
  return (
    <span className="w-6 h-6 flex items-center justify-center text-gray-700" aria-hidden="true">
      <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
        <line x1={4} x2={20} y1={y0} y2={y0} />
        <line x1={7} x2={17} y1={y0 + 4} y2={y0 + 4} />
        <line x1={4} x2={20} y1={y0 + 8} y2={y0 + 8} />
      </svg>
    </span>
  );
}

/** 작은 ▾ (드롭다운이 달린 장식) */
const Caret = () => <ChevronDown size={9} className="text-gray-500" aria-hidden="true" />;

const Separator = () => <span className="w-px h-4 bg-gray-300 mx-1" aria-hidden="true" />;

/** 큰 아이콘 + 아래 글자 (붙여넣기, 조건부 서식 등) */
function BigButton({ icon: I, label, color = "text-gray-700" }: { icon: React.ElementType; label: string; color?: string }) {
  return (
    <span className="flex flex-col items-center justify-start px-1 min-w-[2.75rem]" aria-hidden="true">
      <I size={24} className={color} />
      <span className="text-[10px] text-gray-700 mt-0.5 leading-tight text-center whitespace-nowrap">{label}</span>
    </span>
  );
}

const SORT_OPTIONS: { value: HistorySort; label: string }[] = [
  { value: "rank", label: "유사도순" },
  { value: "recent", label: "최신순" },
];

/**
 * Editing 그룹의 Sort & Filter: 리본에서 유일하게 누르는 버튼이라 장식과 달리 hover 음영·포인터가 있다.
 * 리본은 넘치는 부분을 잘라 내서 메뉴는 문서 맨 위에 띄우고, Esc·바깥 누르기로 닫는다.
 * 키보드로 열어도 고를 수 있게 열리면 지금 정렬 항목에 커서를 둔다. Esc는 닫기만 하고, 커서는 게임 화면 Esc 규칙대로 입력창으로 간다
 */
function SortMenuButton({ sort, onSort }: SortControl) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !buttonRef.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const toggle = () => {
    const r = buttonRef.current?.getBoundingClientRect();
    if (r) setPos({ top: r.bottom + 2, left: r.left });
    setOpen((o) => !o);
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        className={`flex flex-col items-center justify-start px-1 min-w-[2.75rem] rounded-sm cursor-pointer hover:bg-[#e1dfdd] ${open ? "bg-[#e1dfdd]" : ""}`}
      >
        <ArrowDownUp size={24} className="text-gray-700" aria-hidden="true" />
        <span className="text-[10px] text-gray-700 mt-0.5 leading-tight text-center whitespace-nowrap flex items-center gap-0.5">
          Sort &amp; Filter
          <Caret />
        </span>
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="Sort & Filter"
            style={{ top: pos.top, left: pos.left }}
            className="fixed z-[60] min-w-[8rem] py-1 bg-white border border-[#c8c6c4] shadow-md text-xs text-gray-800"
          >
            {SORT_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                role="menuitemradio"
                aria-checked={sort === o.value}
                onClick={() => {
                  onSort(o.value);
                  setOpen(false);
                }}
                className="w-full flex items-center gap-2 pl-2 pr-4 py-1.5 text-left text-xs hover:bg-[#f3f2f1]"
              >
                <span className="w-3.5 flex justify-center" aria-hidden="true">
                  {sort === o.value && <Check size={13} />}
                </span>
                {o.label}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}

export default function Ribbon({ sort }: { sort: SortControl }) {
  return (
    <div className="w-full bg-[#f3f2f1] border-b border-gray-300 px-2 py-1.5 flex items-stretch h-[80px] shrink-0 overflow-hidden select-none cursor-default">
      <Group label="Clipboard">
        <span className="flex flex-col items-center justify-start px-1 min-w-[2.75rem]" aria-hidden="true">
          <ClipboardPaste size={24} className="text-gray-700" />
          <span className="text-[10px] text-gray-700 mt-0.5 leading-tight">Paste</span>
          <Caret />
        </span>
        <div className="flex flex-col">
          <SmallButton icon={Scissors} label="Cut" />
          <SmallButton icon={Copy} label="Copy" />
          <SmallButton icon={Paintbrush} label="Format Painter" />
        </div>
      </Group>

      <Group label="Font">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1">
            {/* 글꼴 칸은 장식, 크기 칸 자리에 시도 횟수(낼 때마다 글자 크기가 커지는 것처럼). 숫자는 게임 화면이 채우고, 채우기 전(로딩 중)에는 0 */}
            <div className="w-[5.5rem] h-6 bg-white border border-gray-300 pl-2 pr-1 text-[13px] flex items-center justify-between gap-1 shadow-sm whitespace-nowrap">
              <span>맑은 고딕</span>
              <ChevronDown size={12} className="shrink-0 text-gray-500" aria-hidden="true" />
            </div>
            {/* 설명 글자 없이 두되, 엑셀 툴팁처럼 마우스를 올리면 뜻을 알려 준다 (Dec-88) */}
            <HoverTip
              content="시도 횟수"
              delayDuration={300}
              className="w-12 h-6 bg-white border border-gray-300 pl-1 pr-1 text-[13px] flex items-center justify-between shadow-sm"
            >
              <span
                id="excel-attempts-count"
                aria-label="제출 횟수"
                className="flex-1 text-center text-black tabular-nums empty:before:content-['0']"
              />
              <ChevronDown size={12} className="shrink-0 text-gray-500" aria-hidden="true" />
            </HoverTip>
            <Icon icon={AArrowUp} />
            <Icon icon={AArrowDown} className="-ml-1" />
          </div>
          <div className="flex items-center">
            <Icon icon={Bold} />
            <Icon icon={Italic} />
            <Icon icon={Underline} />
            <Separator />
            <Icon icon={Grid3x3} />
            <Icon icon={PaintBucket} className="text-amber-500" />
            <Icon icon={Baseline} className="text-red-600" />
          </div>
        </div>
      </Group>

      <Group label="Alignment" className="hidden sm:flex">
        {/* 엑셀 배치: 윗줄 세로 맞춤·텍스트 방향·줄 바꿈, 아랫줄 가로 맞춤·들여쓰기·병합 */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center">
            <VAlign at="top" />
            <VAlign at="middle" />
            <VAlign at="bottom" />
            <Separator />
            <Glyph wide>
              <span className="inline-block -rotate-45 italic leading-none">ab</span>
              <ArrowUpRight size={9} />
              <Caret />
            </Glyph>
            <Icon icon={WrapText} />
          </div>
          <div className="flex items-center">
            <Icon icon={AlignLeft} />
            <Icon icon={AlignCenter} />
            <Icon icon={AlignRight} />
            <Separator />
            <Icon icon={IndentDecrease} />
            <Icon icon={IndentIncrease} />
            <Glyph wide>
              <TableCellsMerge size={15} />
              <Caret />
            </Glyph>
          </div>
        </div>
      </Group>

      <Group label="Number" className="hidden md:flex">
        {/* 엑셀 배치: 윗줄 표시 형식, 아랫줄 서식 아이콘. 표시 형식은 상자 없이 글자만 둬서
            입력칸처럼 생긴 상자는 시도 횟수 칸 하나만 남긴다 (Dec-79) */}
        <div className="flex flex-col gap-1">
          {/* 엑셀의 표시 형식 칸은 그룹 너비만큼 넓다. 상자가 없어도 ▾를 오른쪽 끝에 둬서 윗줄이 비어 보이지 않게 */}
          <span className="h-6 flex items-center justify-between gap-1 px-1 text-[12px] text-gray-700" aria-hidden="true">
            General
            <Caret />
          </span>
          <div className="flex items-center">
            <Glyph wide>
              ₩
              <Caret />
            </Glyph>
            <Icon icon={Percent} />
            <Glyph className="font-bold">,</Glyph>
            {/* 엑셀의 자릿수 늘림·줄임 아이콘은 이 크기에서 글자가 뭉개져 어색해서 뺀다 */}
          </div>
        </div>
      </Group>

      <Group label="Styles" className="hidden lg:flex">
        <BigButton icon={Rows3} label="Conditional" color="text-[#217346]" />
        <BigButton icon={Table} label="Format Table" color="text-[#2b579a]" />
        <BigButton icon={Palette} label="Cell Styles" color="text-[#b7472a]" />
      </Group>

      <Group label="Editing" className="hidden xl:flex border-r-0">
        <BigButton icon={Sigma} label="AutoSum" />
        <SortMenuButton {...sort} />
        <BigButton icon={Search} label="Find" />
      </Group>
    </div>
  );
}
