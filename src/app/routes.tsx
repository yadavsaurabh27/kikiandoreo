import { createBrowserRouter } from 'react-router'
import HomePage from '../App'
import { AdminPage } from '../pages/AdminPage'
import { InvitationPage } from '../pages/InvitationPage'

export const router = createBrowserRouter([
  { path: '/', Component: HomePage },
  { path: '/invitation', Component: InvitationPage },
  { path: '/admin', Component: AdminPage },
  { path: '*', Component: HomePage },
])
