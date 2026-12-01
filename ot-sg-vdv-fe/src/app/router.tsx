import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { AccreditationOrdersPage } from '@/features/accreditation-orders/AccreditationOrdersPage'
import { ActionDetailPage } from '@/features/actions/ActionDetailPage'
import { ActionsPage } from '@/features/actions/ActionsPage'
import { ActivistDetailPage } from '@/features/activists/ActivistDetailPage'
import { ActivistsPage } from '@/features/activists/ActivistsPage'
import { ExportHistoryPage } from '@/features/exports/ExportHistoryPage'
import { LoginPage } from '@/features/auth/LoginPage'
import { PendingPage } from '@/features/auth/PendingPage'
import { UsersPage } from '@/features/users/UsersPage'
import { AppShell } from './AppShell'
import { RequireActive, RequireAdmin, SessionRoot } from './guards'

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
          { path: '/akcije/:id', element: <ActionDetailPage /> },
          { path: '/akreditacije', element: <AccreditationOrdersPage /> },
          {
            path: '/eksporti',
            element: (
              <RequireAdmin>
                <ExportHistoryPage />
              </RequireAdmin>
            ),
          },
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
