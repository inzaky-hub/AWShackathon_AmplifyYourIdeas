import React from 'react'
interface AppShellProps { sidebar: React.ReactNode; children: React.ReactNode; rightPanel?: React.ReactNode }
export function AppShell({ sidebar, children, rightPanel }: AppShellProps) {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-background text-on-background font-body antialiased">
      <header className="lg:hidden flex items-center justify-between px-gutter-md py-3 bg-surface border-b border-outline-variant sticky top-0 z-30">
        <span className="font-headline text-title-md text-on-surface">Sira</span>
        <button type="button" aria-label="Ouvrir le menu" className="inline-flex items-center justify-center w-9 h-9 rounded text-on-surface-variant hover:bg-surface-container">
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">menu</span>
        </button>
      </header>
      <aside aria-label="Navigation principale" className="hidden lg:flex lg:w-[240px] lg:shrink-0 min-h-screen bg-background border-r border-outline-variant flex-col justify-between px-3 py-gutter-md">
        {sidebar}
      </aside>
      <div className="flex-1 min-w-0 bg-surface flex flex-col xl:flex-row">
        <main className="flex-1 min-w-0 flex flex-col">{children}</main>
        {rightPanel && (
          <aside aria-label="Analyse des preuves" className="xl:w-[300px] xl:shrink-0 border-t xl:border-t-0 xl:border-l border-outline bg-surface flex flex-col">
            {rightPanel}
          </aside>
        )}
      </div>
    </div>
  )
}
