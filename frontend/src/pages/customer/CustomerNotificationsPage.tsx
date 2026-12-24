import React, { useState } from 'react';
import {
  CheckCircle2,
  Check,
  RotateCcw,
  AlertCircle,
  Inbox,
} from 'lucide-react';
import { useNotifications } from '@/hooks/useNotifications';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';

export const CustomerNotificationsPage: React.FC = () => {
  const [unreadOnly, setUnreadOnly] = useState<boolean>(false);

  const {
    notifications,
    unreadCount,
    isLoading,
    isError,
    error,
    refetch,
    markAsRead,
    markAllAsRead,
    isMarkingAllAsRead,
  } = useNotifications({
    unread_only: unreadOnly ? true : undefined,
    limit: 50,
  });

  const formatDateTime = (isoStr?: string | null) => {
    if (!isoStr) return '—';
    try {
      return new Date(isoStr).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Notifications
            </h1>

            {unreadCount > 0 && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                {unreadCount} unread
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Stay updated on your orders.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>

          {unreadCount > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => markAllAsRead()}
              isLoading={isMarkingAllAsRead}
              leftIcon={<Check className="h-3.5 w-3.5" />}
            >
              Mark All as Read
            </Button>
          )}
        </div>
      </div>

      {/* Notifications Container */}
      <Card className="p-0 overflow-hidden border-slate-200 shadow-none">
        {/* Filters */}
        <div className="flex items-center gap-2 p-4 border-b border-slate-100">
          <button
            type="button"
            onClick={() => setUnreadOnly(false)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              !unreadOnly
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            All Alerts
          </button>

          <button
            type="button"
            onClick={() => setUnreadOnly(true)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              unreadOnly
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            Unread Only {unreadCount > 0 && `(${unreadCount})`}
          </button>
        </div>

        {isLoading ? (
          <div className="py-12 flex flex-col items-center justify-center text-slate-400">
            <Spinner size="lg" />
            <p className="text-xs text-slate-500 mt-2">
              Loading notifications...
            </p>
          </div>
        ) : isError ? (
          <div className="rounded-sm border border-rose-200 bg-rose-50 p-6 text-center text-rose-800 m-4">
            <AlertCircle className="mx-auto h-6 w-6 text-rose-600 mb-1" />
            <p className="text-sm font-semibold">Failed to load alerts</p>
            <p className="text-xs text-rose-600 mt-0.5">
              {error instanceof Error
                ? error.message
                : 'Could not fetch notifications.'}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="mt-3"
            >
              Retry
            </Button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <Inbox className="h-10 w-10 mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-800">
              No alerts found
            </p>
            <p className="text-xs text-slate-400 mt-0.5 max-w-sm mx-auto">
              {unreadOnly
                ? 'You have caught up with all notifications.'
                : 'No notification records found in your account.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((notif) => (
              <div
                key={notif.id}
                className={`flex items-start justify-between gap-3 p-4 transition-colors ${
                  notif.is_read
                    ? 'bg-white text-slate-700 hover:bg-slate-50/50'
                    : 'bg-indigo-50/30 text-slate-900'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`p-2 rounded-md shrink-0 mt-0.5 ${
                      notif.is_read
                        ? 'bg-slate-100 text-slate-500'
                        : 'bg-indigo-100 text-indigo-700'
                    }`}
                  >
                    <CheckCircle2 className="h-5 w-5" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {notif.title}
                      </h3>
                      {!notif.is_read && (
                        <span className="h-2 w-2 rounded-full bg-indigo-600 shrink-0" />
                      )}
                    </div>

                    <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                      {notif.message}
                    </p>

                    <span className="text-xs text-slate-400 mt-1.5 block">
                      {formatDateTime(notif.created_at)}
                    </span>
                  </div>
                </div>

                {!notif.is_read && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => markAsRead(notif.id)}
                    leftIcon={<Check className="h-3.5 w-3.5" />}
                    className="shrink-0"
                  >
                    Mark Read
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};