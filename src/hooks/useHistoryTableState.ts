"use client";
// classic 기록 표 접힘 저장·분석. 진행 상황 보기(useProgressView)와 같은 방식: localStorage + 사용자 속성. 접기·더보기 클릭 이벤트는 누르는 곳에서 따로 보낸다
import { useEffect, useState } from "react";
import { setUserProperties } from "@/utils/amplitude";
import { parseHistoryTableSetting, type HistoryTableState } from "@/utils/analytics";

export const HISTORY_TABLE_STORAGE_KEY = "newmantle-history-table";
const USER_PROPERTY = "classic_history_table";

export function useHistoryTableState() {
  const [state, setStateValue] = useState<HistoryTableState>("expanded");

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(HISTORY_TABLE_STORAGE_KEY);
    } catch {
      // 저장소를 못 쓰면 기본값
    }
    const { value, chosen } = parseHistoryTableSetting(saved);
    setStateValue(value);
    setUserProperties({ [USER_PROPERTY]: value, [`${USER_PROPERTY}_chosen`]: chosen });
  }, []);

  const setState = (next: HistoryTableState) => {
    setStateValue(next);
    try {
      localStorage.setItem(HISTORY_TABLE_STORAGE_KEY, next);
    } catch {
      // 저장 못 해도 이번 화면에서는 바뀐다
    }
    setUserProperties({ [USER_PROPERTY]: next, [`${USER_PROPERTY}_chosen`]: true });
  };

  return { collapsed: state === "collapsed", setCollapsed: (c: boolean) => setState(c ? "collapsed" : "expanded") };
}
