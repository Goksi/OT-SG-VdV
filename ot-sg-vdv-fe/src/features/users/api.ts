import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import type { UserResponse, UserStatus } from '@/types/api'

export type UserAction = 'approve' | 'reject' | 'promote' | 'suspend' | 'reactivate'

export const usersApi = {
  list: (status?: UserStatus) => api.get<UserResponse[]>('/api/users', { status }),
  act: (id: number, action: UserAction) => api.post<UserResponse>(`/api/users/${id}/${action}`),
}

export function useUsers(status?: UserStatus, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.users(status),
    queryFn: () => usersApi.list(status),
    enabled: options.enabled ?? true,
  })
}

/** Pending sign-ups for the admin nav badge; 0 while loading or for non-admins. */
export function usePendingUserCount(enabled: boolean): number {
  return useUsers('PENDING', { enabled }).data?.length ?? 0
}

export function useUserAction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action }: { id: number; action: UserAction }) => usersApi.act(id, action),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.usersAll }),
  })
}
