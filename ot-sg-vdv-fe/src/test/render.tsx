import type { ReactElement } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, type RenderResult } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { queryKeys } from '@/lib/query-keys'
import type { MeResponse } from '@/types/api'

export type RenderOptions = {
  /** Initial URL; the UI under test is mounted on a catch-all route. */
  route?: string
  /** Pre-seeds the `me` query: the signed-in user, or `null` for anonymous (as useMe reports a 401). */
  me?: MeResponse | null
  /** Route pattern the UI is mounted on, e.g. `/aktivisti/:id` for pages that read params. */
  path?: string
}

export type RenderWithProvidersResult = RenderResult & {
  queryClient: QueryClient
  router: ReturnType<typeof createMemoryRouter>
}

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity, staleTime: Infinity },
      mutations: { retry: false },
    },
  })
}

export function renderWithProviders(
  ui: ReactElement,
  { route = '/', me, path = '*' }: RenderOptions = {},
): RenderWithProvidersResult {
  const queryClient = createTestQueryClient()
  if (me !== undefined) queryClient.setQueryData(queryKeys.me, me)
  const routes = path === '*' ? [{ path, element: ui }] : [{ path, element: ui }, { path: '*', element: null }]
  const router = createMemoryRouter(routes, { initialEntries: [route] })
  const result = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { ...result, queryClient, router }
}
