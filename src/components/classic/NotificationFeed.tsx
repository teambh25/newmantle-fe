import { notifications, type Notification } from "@/static/notifications";
import { getTypeColor, getTypeLabel, sortNotifications } from "@/utils/notifications";

// /notices: 전체 공지 목록, 최신순 (docs/archive/ui/notices/plan.md 1)
export default function NotificationFeed({ notices = notifications }: { notices?: Notification[] }) {
  return (
    <div className="space-y-4">
      {sortNotifications(notices).map((notification) => (
        <article
          key={notification.id}
          className="border border-gray-200 dark:border-zinc-800 rounded-lg p-4 bg-white dark:bg-card"
        >
          <div className="flex items-center gap-2 mb-2">
            <span
              className={`px-2 py-1 rounded-full text-xs font-medium ${getTypeColor(notification.type)}`}
            >
              {getTypeLabel(notification.type)}
            </span>
            <span className="text-sm text-gray-500 dark:text-zinc-400">{notification.date}</span>
          </div>
          <h2 className="text-base font-semibold text-gray-900 dark:text-zinc-250 mb-2 break-keep">{notification.title}</h2>
          <p className="text-sm text-gray-700 dark:text-zinc-400 whitespace-pre-line leading-relaxed break-keep">
            {notification.content}
          </p>
        </article>
      ))}
    </div>
  );
}
