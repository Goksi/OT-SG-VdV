import type { ActionStatus, UserStatus } from '@/types/api'

/**
 * TanStack Query keys (frontend plan §F1). Action/shift/team mutations write the returned ActionDetail
 * into `action(id)` and invalidate `actionsAll`.
 */
export const queryKeys = {
  me: ['me'] as const,
  version: ['version'] as const,
  /** Error code of the last forced sign-out (e.g. ACCOUNT_SUSPENDED), shown once on the login page. */
  authNotice: ['authNotice'] as const,
  usersAll: ['users'] as const,
  users: (status?: UserStatus) => ['users', status ?? null] as const,
  activistsAll: ['activists'] as const,
  activists: (filter: Record<string, unknown>) => ['activists', filter] as const,
  activist: (id: number) => ['activist', id] as const,
  exportsAll: ['exports'] as const,
  exports: (page: number, size: number) => ['exports', page, size] as const,
  actionsAll: ['actions'] as const,
  actions: (status: ActionStatus) => ['actions', status] as const,
  actionAll: ['action'] as const,
  accreditationDraft: ['accreditationDraft'] as const,
  action: (id: number) => ['action', id] as const,
}
