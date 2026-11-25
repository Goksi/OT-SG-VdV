import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { api, ApiError } from '@/lib/api'
import { isValidId } from '@/features/activists/api'
import { queryKeys } from '@/lib/query-keys'
import type { ActionDetail, ActionRequest, ActionStatus, ActionSummary, ImportPreview } from '@/types/api'

export const actionsApi = {
  list: (status: ActionStatus) => api.get<ActionSummary[]>('/api/actions', { status }),
  get: (id: number) => api.get<ActionDetail>(`/api/actions/${id}`),
  create: (body: ActionRequest) => api.post<ActionDetail>('/api/actions', body),
  update: (id: number, body: ActionRequest) => api.put<ActionDetail>(`/api/actions/${id}`, body),
  remove: (id: number) => api.del(`/api/actions/${id}`),
  finish: (id: number) => api.post<ActionDetail>(`/api/actions/${id}/finish`),
  addSignups: (shiftId: number, activistIds: number[]) =>
    api.post<ActionDetail>(`/api/shifts/${shiftId}/signups`, { activistIds }),
  importPreview: (shiftId: number, text: string) =>
    api.post<ImportPreview>(`/api/shifts/${shiftId}/signups/import-preview`, { text }),
  removeSignup: (shiftId: number, activistId: number) =>
    api.del<ActionDetail>(`/api/shifts/${shiftId}/signups/${activistId}`),
  generateTeams: (shiftId: number) => api.post<ActionDetail>(`/api/shifts/${shiftId}/teams/generate`),
  createTeam: (shiftId: number) => api.post<ActionDetail>(`/api/shifts/${shiftId}/teams`),
  assign: (shiftId: number, activistId: number, teamId: number | null) =>
    api.put<ActionDetail>(`/api/shifts/${shiftId}/assignments/${activistId}`, { teamId }),
  patchTeam: (teamId: number, patch: TeamPatch) => api.patch<ActionDetail>(`/api/teams/${teamId}`, patch),
  deleteTeam: (teamId: number) => api.del<ActionDetail>(`/api/teams/${teamId}`),
}

export type TeamPatch = { materialGiven?: boolean; buildingTagGiven?: boolean }

export function useActions(status: ActionStatus) {
  return useQuery({ queryKey: queryKeys.actions(status), queryFn: () => actionsApi.list(status) })
}

/** One action; ids that are not positive integers are never requested. */
export function useAction(id: number) {
  return useQuery({
    queryKey: queryKeys.action(id),
    queryFn: () => actionsApi.get(id),
    enabled: isValidId(id),
  })
}

let startCounter = 0
/** Per client: the start order of the newest mutation whose response has been written, per action id. */
const appliedStart = new WeakMap<QueryClient, Map<number, number>>()

/**
 * Shared by every action, shift and team mutation: the backend answers with the whole `ActionDetail`,
 * which replaces the cached one; the lists are refetched. Responses can arrive out of order (two quick
 * drags), and the hooks do not know the action id up front (so no mutation `scope`); instead each mutation
 * remembers when it started and a response is not written over one from a later-started mutation.
 */
export function useActionMutation<V>(fn: (variables: V) => Promise<ActionDetail>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onMutate: () => ++startCounter,
    onSuccess: (saved, _variables, started) => {
      let applied = appliedStart.get(queryClient)
      if (!applied) appliedStart.set(queryClient, (applied = new Map()))
      if ((applied.get(saved.id) ?? 0) < started) {
        applied.set(saved.id, started)
        queryClient.setQueryData(queryKeys.action(saved.id), saved)
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.actionsAll })
    },
    onError: (e) => {
      // Someone else finished the action: refetch so the page turns read-only.
      if (e instanceof ApiError && e.code === 'ACTION_FINISHED') {
        void queryClient.invalidateQueries({ queryKey: queryKeys.actionAll })
        void queryClient.invalidateQueries({ queryKey: queryKeys.actionsAll })
      }
    },
  })
}

export function useCreateAction() {
  return useActionMutation((body: ActionRequest) => actionsApi.create(body))
}

export function useUpdateAction() {
  return useActionMutation(({ id, body }: { id: number; body: ActionRequest }) => actionsApi.update(id, body))
}

export function useFinishAction() {
  return useActionMutation((id: number) => actionsApi.finish(id))
}

export function useAddSignups(shiftId: number) {
  return useActionMutation((activistIds: number[]) => actionsApi.addSignups(shiftId, activistIds))
}

/** Read-only preview of a pasted list: nothing is written server-side, so no cache is touched. */
export function useImportPreview(shiftId: number) {
  return useMutation({ mutationFn: (text: string) => actionsApi.importPreview(shiftId, text) })
}

export function useRemoveSignup(shiftId: number) {
  return useActionMutation((activistId: number) => actionsApi.removeSignup(shiftId, activistId))
}

export function useGenerateTeams(shiftId: number) {
  return useActionMutation(() => actionsApi.generateTeams(shiftId))
}

export function useCreateTeam(shiftId: number) {
  return useActionMutation(() => actionsApi.createTeam(shiftId))
}

export function useAssign(shiftId: number) {
  return useActionMutation(({ activistId, teamId }: { activistId: number; teamId: number | null }) =>
    actionsApi.assign(shiftId, activistId, teamId),
  )
}

export function usePatchTeam() {
  return useActionMutation(({ teamId, patch }: { teamId: number; patch: TeamPatch }) =>
    actionsApi.patchTeam(teamId, patch),
  )
}

export function useDeleteTeam() {
  return useActionMutation((teamId: number) => actionsApi.deleteTeam(teamId))
}

export function useDeleteAction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => actionsApi.remove(id),
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.action(id) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.actionsAll })
    },
  })
}
