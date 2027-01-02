import { Cable, GitBranch, Sparkles } from 'lucide-react'
import Button from './Button'

export default function SourceSettings() {
  return <section id="sources" tabIndex={-1} aria-label="Sources" className="scroll-mt-6 rounded-xl border border-line bg-panel p-5 lg:col-span-2">
    <div className="flex items-center gap-3 border-b border-line pb-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-tint text-brand"><Cable size={20} /></span>
      <div>
        <h2 className="font-display text-3xl">Sources et IA</h2>
      </div>
    </div>
    <div className="mt-4 space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-soft px-4 py-3">
        <div className="flex items-center gap-3">
          <GitBranch size={18} className="shrink-0 text-muted" />
          <span className="text-sm font-medium">GitHub</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted">Bientôt disponible</span>
          <Button variant="outline" disabled>Connecter</Button>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-soft px-4 py-3">
        <div className="flex items-center gap-3">
          <Sparkles size={18} className="shrink-0 text-muted" />
          <span className="text-sm font-medium">Analyse IA</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted">Bientôt disponible</span>
          <Button variant="outline" disabled>Connecter</Button>
        </div>
      </div>
    </div>
  </section>
}
