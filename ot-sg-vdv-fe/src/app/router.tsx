import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { LoginPage } from '@/features/auth/LoginPage'
import { PendingPage } from '@/features/auth/PendingPage'
import { UsersPage } from '@/features/users/UsersPage'
import { strings } from '@/i18n/strings'
import { AppShell } from './AppShell'
import { RequireActive, RequireAdmin, SessionRoot } from './guards'
import { Placeholder } from './Placeholder'

export const appRoutes: RouteObject[] = [
  {
    element: <SessionRoot />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/pending', element: <PendingPage /> },
      {
        element: (
          <RequireActive>
            <AppShell />
          </RequireActive>
        ),
        children: [
          { index: true, element: <Navigate to="/activists" replace /> },
          { path: '/activists', element: <Placeholder title={strings.nav.activists} /> },
          { path: '/activists/:id', element: <Placeholder title={strings.nav.activists} /> },
          { path: '/actions', element: <Placeholder title={strings.nav.actions} /> },
          { path: '/actions/:id', element: <Placeholder title={strings.nav.actions} /> },
          {
            path: '/users',
            element: (
              <RequireAdmin>
                <UsersPage />
              </RequireAdmin>
            ),
          },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]

export function createAppRouter() {
  return createBrowserRouter(appRoutes)
}
