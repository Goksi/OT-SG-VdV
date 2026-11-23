import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ApiError, errorMessage } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import type { MeResponse } from '@/types/api'
import { authApi } from './api'

/** The signed-in user; `null` when the backend says 401 (not signed in, expired or suspended). */
export function useMe(options: { refetchInterval?: number } = {}) {
  return useQuery<MeResponse | null>({
    queryKey: queryKeys.me,
    queryFn: async () => {
      try {
        return await authApi.me()
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null
        throw e
      }
    },
    staleTime: 5 * 60_000,
    refetchInterval: options.refetchInterval,
  })
}

export function useIsAdmin(): boolean {
  const { data } = useMe()
  return data?.status === 'ACTIVE' && data.role === 'ADMINISTRATOR'
}

/** Drops the session on the client: guards then route to /login. `notice` is shown there once. */
export function signOutLocally(queryClient: QueryClient, notice: string | null = null) {
  queryClient.setQueryData(queryKeys.authNotice, notice)
  queryClient.setQueryData(queryKeys.me, null)
}

/** The login page's notice (an error code), set by a forced sign-out. */
export function useAuthNotice(): string | null {
  const { data } = useQuery<string | null>({
    queryKey: queryKeys.authNotice,
    queryFn: () => null,
    enabled: false,
  })
  return data ?? null
}

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: authApi.loginWithGoogle,
    onSuccess: (me) => {
      // Nothing cached for a previous user may leak into this session.
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== queryKeys.me[0] })
      queryClient.setQueryData(queryKeys.me, me)
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: authApi.logout,
    // Only once the server cleared the HttpOnly cookie; a 401 already signs out via onUnauthorized. Any other failure
    // keeps the user signed in and says so, instead of hiding a session that is still alive.
    onSuccess: () => signOutLocally(queryClient),
    onError: (e) => toast.error(errorMessage(e)),
  })
}
