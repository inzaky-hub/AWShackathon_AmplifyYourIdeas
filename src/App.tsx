import { AppShell } from './components/layout/AppShell'
import { Sidebar } from './components/layout/Sidebar'
import { RightPanel } from './components/layout/RightPanel'
import { Dashboard } from './pages/Dashboard'

const RECENT_NOTES = [
  { id:'1', title:'Reunion client Horizon' },
  { id:'2', title:'Audit terrain Abidjan' },
  { id:'3', title:'Architecture projet web', starred:true },
  { id:'4', title:'Negociation contrat B2B' },
  { id:'5', title:'Modelisation tresorerie 13S' },
]

function App() {
  return (
    <AppShell
      sidebar={<Sidebar currentPath="/" validationQueueCount={3} recentNotes={RECENT_NOTES} userName="Amadou Diallo" userInitials="AD" />}
      rightPanel={<RightPanel />}
    >
      <Dashboard />
    </AppShell>
  )
}

export default App