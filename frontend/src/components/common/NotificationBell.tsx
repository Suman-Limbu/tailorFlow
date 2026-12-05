import React, { useState, useRef, useEffect } from "react";
import { Bell, CheckCheck, Inbox, AlertCircle, Clock } from "lucide-react";
import { useNotifications } from "@/hooks/useNotifications";
import type { Notification } from "@/types/notification";
import { Spinner } from "@/components/ui/Spinner";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/utils/cn";

/**
 * Format timestamp into human-readable relative duration.
 */
function formatRelativeTime(dateString: string): string {
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) return "Just now";
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays}d ago`;

    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

export interface NotificationBellProps {
  className?: string;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  className,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const {
    notifications,
    unreadCount,
    isLoading,
    isError,
    markAsRead,
    markAllAsRead,
    isMarkingAllAsRead,
  } = useNotifications({ limit: 15 });

  // Close dropdown on click outside or Escape key press
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.is_read) {
      try {
        await markAsRead(notification.id);
      } catch (err) {
        console.error("Failed to mark notification as read:", err);
      }
    }
  };

  const handleMarkAll = async () => {
    if (unreadCount === 0 || isMarkingAllAsRead) return;
    try {
      await markAllAsRead();
    } catch (err) {
      console.error("Failed to mark all notifications as read:", err);
    }
  };

  return (
    <div
      ref={containerRef}
      className={cn("relative inline-block text-left", className)}
    >
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative flex h-10 w-10 items-center justify-center rounded-sm   bg-white text-slate-600  hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer transition-colors"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <Bell className="h-5 w-5 text-slate-800 " strokeWidth={1.7} />

        {/* Unread Counter Badge (Hidden when count is 0) */}
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex min-w-5 h-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white  animate-in fade-in zoom-in-75">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Notifications Dropdown"
          className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] rounded-sm   bg-white -xl z-50 overflow-hidden flex flex-col animate-in fade-in slide-in-from-top-2 duration-150"
        >
          {/* Header */}
          <div className="flex items-center justify-between -b -slate-100 bg-slate-50/80 px-4 py-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Notifications
              </h3>
              {unreadCount > 0 && (
                <Badge variant="danger" size="sm">
                  {unreadCount} new
                </Badge>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAll}
                disabled={isMarkingAllAsRead}
                className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50 cursor-pointer transition-colors"
              >
                {isMarkingAllAsRead ? (
                  <Spinner size="sm" className="h-3 w-3 text-indigo-600" />
                ) : (
                  <CheckCheck className="h-3.5 w-3.5" />
                )}
                <span>Mark all as read</span>
              </button>
            )}
          </div>

          {/* Body Content */}
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {/* Loading State */}
            {isLoading && (
              <div className="flex flex-col items-center justify-center py-10 text-slate-400">
                <Spinner size="md" />
                <p className="mt-2 text-xs">Loading notifications...</p>
              </div>
            )}

            {/* Error State */}
            {!isLoading && isError && (
              <div className="flex flex-col items-center justify-center p-6 text-center text-rose-600">
                <AlertCircle className="h-8 w-8 mb-1.5 opacity-80" />
                <p className="text-xs font-medium">
                  Unable to load notifications
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Please try again later
                </p>
              </div>
            )}

            {/* Empty State */}
            {!isLoading && !isError && notifications.length === 0 && (
              <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400 mb-2">
                  <Inbox className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-slate-800">
                  No notifications yet
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  You'll be alerted when order and production updates occur.
                </p>
              </div>
            )}

            {/* Notification Items List */}
            {!isLoading &&
              !isError &&
              notifications.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleNotificationClick(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleNotificationClick(item);
                    }
                  }}
                  className={cn(
                    "flex items-start gap-3 p-3.5 transition-colors cursor-pointer text-left focus:outline-none focus:bg-slate-50",
                    item.is_read
                      ? "bg-white hover:bg-slate-50/80 text-slate-600"
                      : "bg-indigo-50/30 hover:bg-indigo-50/60 text-slate-900",
                  )}
                >
                  {/* Unread indicator dot */}
                  <div className="mt-1.5 shrink-0">
                    <span
                      className={cn(
                        "block h-2 w-2 rounded-full",
                        item.is_read
                          ? "bg-transparent"
                          : "bg-indigo-600 ring-2 ring-indigo-200",
                      )}
                      aria-hidden="true"
                    />
                  </div>

                  {/* Content */}
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "text-xs font-semibold leading-snug",
                        item.is_read ? "text-slate-700" : "text-slate-900",
                      )}
                    >
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {item.message}
                    </p>
                    <div className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="h-3 w-3 shrink-0" />
                      <span>{formatRelativeTime(item.created_at)}</span>
                    </div>
                  </div>
                </div>
              ))}
          </div>

          {/* Footer */}
          <div className="-t -slate-100 bg-slate-50/50 p-2 text-center">
            <span className="text-[11px] text-slate-400">
              Updates in real-time while active
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
