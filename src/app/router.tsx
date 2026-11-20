import { createBrowserRouter, Navigate } from 'react-router-dom'
import { CallbackPage } from '@/auth/CallbackPage'
import { RequireAuth } from '@/auth/RequireAuth'
import { EmptyState } from '@/components/common/EmptyState'
import { AppShell } from '@/components/layout/AppShell'
import { Link } from '@/components/ui/link'
import { CheckinPage } from '@/features/checkin/CheckinPage'
import { CheckinsPage } from '@/features/checkins/CheckinsPage'

export const router = createBrowserRouter([
  { path: '/callback', element: <CallbackPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="/checkins" replace /> },
          { path: 'checkins', element: <CheckinsPage /> },
          { path: 'checkins/:bookingId', element: <CheckinPage /> },
          {
            path: '*',
            element: (
              <EmptyState title="Страница не найдена">
                <Link href="/checkins">К списку заездов</Link>
              </EmptyState>
            ),
          },
        ],
      },
    ],
  },
])
