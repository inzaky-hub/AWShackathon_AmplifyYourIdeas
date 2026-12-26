import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { AuthGuard } from './components/auth/AuthGuard'
import { AppShell } from './components/layout/AppShell'
import { Sidebar } from './components/layout/Sidebar'
import { RightPanel } from './components/layout/RightPanel'
import { Dashboard } from './pages/Dashboard'
import { ProofCapture } from './pages/ProofCapture'
import { ValidationQueue } from './pages/ValidationQueue'
import { GraphView } from './pages/GraphView'
import { OfferDiagnostic } from './pages/OfferDiagnostic'
import { GitHubCallback } from './pages/GitHubCallback'
import { Admin } from './pages/Admin'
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

function Shell({ children, path }: { children: React.ReactNode; path: string }) {
  return (
    <AppShell
      sidebar={<Sidebar currentPath={path} validationQueueCount={3} recentNotes={RECENT_NOTES} userName="Amadou Diallo" userInitials="AD" />}
      rightPanel={<RightPanel />}
    >
      {children}
    </AppShell>
  )
}

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="flex-1 p-8 flex items-center justify-center">
      <div className="text-center">
        <span className="material-symbols-outlined text-[48px] text-on-surface-variant" aria-hidden="true">construction</span>
        <p className="font-headline text-headline-md text-on-surface-variant mt-3">{title}</p>
        <p className="font-body text-body-sm text-on-surface-variant mt-1">En cours d implementation</p>
      </div>
    </div>
  )
}

const router = createBrowserRouter([
  { path: '/sign-in',                element: <SignIn /> },
  { path: '/sign-up',                element: <SignUp /> },
  { path: '/verify-email',           element: <VerifyEmail /> },
  { path: '/reset-password',         element: <ResetPasswordRequest /> },
  { path: '/reset-password/confirm', element: <ResetPasswordConfirm /> },
  { path: '/auth/github/callback',   element: <GitHubCallback /> },
  { path: '/',         element: <AuthGuard><Shell path="/"><Dashboard /></Shell></AuthGuard> },
  { path: '/capture',  element: <AuthGuard><Shell path="/capture"><ProofCapture /></Shell></AuthGuard> },
  { path: '/queue',    element: <AuthGuard><Shell path="/queue"><ValidationQueue /></Shell></AuthGuard> },
  { path: '/graph',    element: <AuthGuard><Shell path="/graph"><GraphView /></Shell></AuthGuard> },
  { path: '/skills',   element: <AuthGuard><Shell path="/skills"><PlaceholderPage title="Mes competences" /></Shell></AuthGuard> },
  { path: '/diagnostic', element: <AuthGuard><Shell path="/diagnostic"><OfferDiagnostic /></Shell></AuthGuard> },
  { path: '/cv',       element: <AuthGuard><Shell path="/cv"><PlaceholderPage title="Editeur CV" /></Shell></AuthGuard> },
  { path: '/settings', element: <AuthGuard><Shell path="/settings"><PlaceholderPage title="Parametres" /></Shell></AuthGuard> },
  { path: '/admin',    element: <AuthGuard><Shell path="/admin"><Admin /></Shell></AuthGuard> },
])

export function App() { return <RouterProvider router={router} /> }
export default App