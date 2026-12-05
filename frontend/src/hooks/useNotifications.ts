import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
} from '@/api/notification.api';
import type { NotificationQueryOptions } from '@/types/notification';

export const notificationKeys = {
  all: ['notifications'] as const,
  lists: () => [...notificationKeys.all, 'list'] as const,
  list: (options?: NotificationQueryOptions) => [...notificationKeys.lists(), options] as const,
  unreadCount: () => [...notificationKeys.all, 'unread-count'] as const,
};

/**
 * Custom React hook managing in-app notifications and unread badges with TanStack Query.
 * - Queries paginated notifications and unread count.
 * - Polls unread count every 30 seconds while authenticated.
 * - Provides mark-as-read and mark-all-as-read mutations with automatic cache invalidation.
 */
export function useNotifications(options?: NotificationQueryOptions) {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  // 1. Fetch paginated notifications list
  const notificationsQuery = useQuery({
    queryKey: notificationKeys.list(options),
    queryFn: () => getNotifications(options),
    enabled: isAuthenticated,
  });

  // 2. Fetch unread notification count with 30-second polling
  const unreadCountQuery = useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: getUnreadCount,
    enabled: isAuthenticated,
    refetchInterval: 30000, // Poll every 30 seconds
  });

  // 3. Mark single notification as read mutation
  const markAsReadMutation = useMutation({
    mutationFn: (id: string) => markAsRead(id),
    onSuccess: () => {
      // Invalidate all notification queries (lists and unread count)
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });

  // 4. Mark all notifications as read mutation
  const markAllAsReadMutation = useMutation({
    mutationFn: markAllAsRead,
    onSuccess: () => {
      // Invalidate all notification queries (lists and unread count)
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });

  return {
    notifications: notificationsQuery.data?.notifications ?? [],
    pagination: notificationsQuery.data?.pagination,
    isLoading: notificationsQuery.isLoading,
    isError: notificationsQuery.isError,
    error: notificationsQuery.error,
    refetch: notificationsQuery.refetch,
    unreadCount: unreadCountQuery.data ?? 0,
    isLoadingUnreadCount: unreadCountQuery.isLoading,
    markAsRead: markAsReadMutation.mutateAsync,
    isMarkingAsRead: markAsReadMutation.isPending,
    markAllAsRead: markAllAsReadMutation.mutateAsync,
    isMarkingAllAsRead: markAllAsReadMutation.isPending,
  };
}
