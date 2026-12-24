"use client";
// 기록 표 정렬 저장·분석. 두 테마가 같은 값을 쓴다. 기록 표 접힘(useHistoryTableState)과 같은 방식: localStorage + 사용자 속성, 이벤트는 보내지 않는다
import { useEffect, useState } from "react";
import { setUserProperties } from "@/utils/amplitude";
import { parseHistorySortSetting, type HistorySort } from "@/utils/analytics";

/** 정렬을 바꾸는 곳(머리줄·리본 메뉴)에 넘기는 지금 정렬과 바꾸기 */
export interface SortControl {
  sort: HistorySort;
  onSort: (next: HistorySort) => void;
}

export const HISTORY_SORT_STORAGE_KEY = "newmantle-history-sort";
const USER_PROPERTY = "history_sort";

export function useHistorySort() {
  const [sort, setSortValue] = useState<HistorySort>("rank");

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(HISTORY_SORT_STORAGE_KEY);
    } catch {
      // 저장소를 못 쓰면 기본값
    }
    const { value, chosen } = parseHistorySortSetting(saved);
    setSortValue(value);
    setUserProperties({ [USER_PROPERTY]: value, [`${USER_PROPERTY}_chosen`]: chosen });
  }, []);

  const setSort = (next: HistorySort) => {
    // 정렬 중인 열을 다시 누르면 아무 일도 없다
    if (next === sort) return;
    setSortValue(next);
    try {
      localStorage.setItem(HISTORY_SORT_STORAGE_KEY, next);
    } catch {
      // 저장 못 해도 이번 화면에서는 바뀐다
    }
    setUserProperties({ [USER_PROPERTY]: next, [`${USER_PROPERTY}_chosen`]: true });
  };

  return { sort, setSort };
}
