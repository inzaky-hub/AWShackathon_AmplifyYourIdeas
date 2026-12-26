import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { AuthGuard } from './components/auth/AuthGuard'
import { AppShell } from './components/layout/AppShell'
import { Sidebar } from './components/layout/Sidebar'
import { RightPanel } from './components/layout/RightPanel'
import { Dashboard } from './pages/Dashboard'
import { SignIn } from './pages/auth/SignIn'
import { SignUp } from './pages/auth/SignUp'
import { VerifyEmail } from './pages/auth/VerifyEmail'
import { ResetPasswordRequest } from './pages/auth/ResetPasswordRequest'
import { ResetPasswordConfirm } from './pages/auth/ResetPasswordConfirm'

const RECENT_NOTES = [
  { id:'1', title:'Reunion client Horizon' },
  { id:'2', title:'Audit terrain Abidjan' },
  { id:'3', title:'Architecture projet web', starred:true },
  { id:'4', title:'Negociation contrat B2B' },
  { id:'5', title:'Modelisation tresorerie 13S' },
]

function ProtectedLayout({ children, currentPath }: { children: React.ReactNode; currentPath: string }) {
  return (
    <AppShell
      sidebar={<Sidebar currentPath={currentPath} validationQueueCount={3} recentNotes={RECENT_NOTES} userName="Amadou Diallo" userInitials="AD" />}
      rightPanel={<RightPanel />}
    >
      {children}
    </AppShell>
  )
}

const router = createBrowserRouter([
  { path: '/sign-in',                element: <SignIn /> },
  { path: '/sign-up',                element: <SignUp /> },
  { path: '/verify-email',           element: <VerifyEmail /> },
  { path: '/reset-password',         element: <ResetPasswordRequest /> },
  { path: '/reset-password/confirm', element: <ResetPasswordConfirm /> },
  {
    path: '/',
    element: <AuthGuard><ProtectedLayout currentPath="/"><Dashboard /></ProtectedLayout></AuthGuard>,
  },
  {
    path: '/graph',
    element: <AuthGuard><ProtectedLayout currentPath="/graph"><div className="p-8 text-on-surface-variant">Graphe — a venir</div></ProtectedLayout></AuthGuard>,
  },
  {
    path: '/diagnostic',
    element: <AuthGuard><ProtectedLayout currentPath="/diagnostic"><div className="p-8 text-on-surface-variant">Diagnostic — a venir</div></ProtectedLayout></AuthGuard>,
  },
  {
    path: '/cv',
    element: <AuthGuard><ProtectedLayout currentPath="/cv"><div className="p-8 text-on-surface-variant">CV Editor — a venir</div></ProtectedLayout></AuthGuard>,
  },
  {
    path: '/settings',
    element: <AuthGuard><ProtectedLayout currentPath="/settings"><div className="p-8 text-on-surface-variant">Parametres — a venir</div></ProtectedLayout></AuthGuard>,
  },
])

export function App() {
  return <RouterProvider router={router} />
}

export default App