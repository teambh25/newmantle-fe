import data from "./notifications.json";

export interface Notification {
  id: string;
  title: string;
  content: string;
  date: string;
  type: "update" | "etc" | "incident";
}

// 공지 목록은 편집 페이지(/dev/notices)의 배포 스크립트가 JSON으로 다시 쓴다
export const notifications = data as Notification[];
