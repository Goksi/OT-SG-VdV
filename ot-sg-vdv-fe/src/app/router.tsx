import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { ActionsPage } from '@/features/actions/ActionsPage'
import { ActivistDetailPage } from '@/features/activists/ActivistDetailPage'
import { ActivistsPage } from '@/features/activists/ActivistsPage'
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
          { index: true, element: <Navigate to="/aktivisti" replace /> },
          { path: '/aktivisti', element: <ActivistsPage /> },
          { path: '/aktivisti/:id', element: <ActivistDetailPage /> },
          { path: '/akcije', element: <ActionsPage /> },
          { path: '/akcije/:id', element: <Placeholder title={strings.nav.actions} /> },
          {
            path: '/korisnici',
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
