interface NavItemProps { icon: string; label: string; href: string; active?: boolean; badge?: number | string }
function NavItem({ icon, label, href, active, badge }: NavItemProps) {
  return (
    <a href={href} aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded transition-colors duration-state-change ${active ? 'bg-primary text-on-primary font-label text-label-lg' : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface font-body text-body-md'}`}>
      <span className={`material-symbols-outlined text-[17px] shrink-0 ${active ? 'text-on-primary' : 'text-on-surface-variant'}`} aria-hidden="true">{icon}</span>
      <span className="flex-1">{label}</span>
      {badge !== undefined && <span className={`font-body text-body-sm tabular-nums ${active ? 'text-on-primary' : 'text-on-surface-variant'}`}>{badge}</span>}
    </a>
  )
}
export interface SidebarProps { currentPath?: string; validationQueueCount?: number; recentNotes?: Array<{id:string;title:string;starred?:boolean}>; userName?: string; userInitials?: string }
export function Sidebar({ currentPath='/', validationQueueCount=0, recentNotes=[], userName='Utilisateur', userInitials='U' }: SidebarProps) {
  return (
    <>
      <div className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-sm bg-surface-container text-on-surface-variant flex items-center justify-center border border-outline">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><path d="M8.5 16.5L15.5 7.5"/><circle cx="18" cy="18" r="2"/><path d="M9 18h7"/>
              </svg>
            </div>
            <span className="font-headline text-title-md text-on-background">Sira</span>
          </div>
          <span className="material-symbols-outlined text-[18px] text-on-surface-variant cursor-pointer" aria-hidden="true">dock_to_left</span>
        </div>
        <nav className="flex flex-col gap-0.5" aria-label="Raccourcis">
          <NavItem icon="star" label="Favoris" href="/favorites" badge={5} />
          <NavItem icon="inventory_2" label="Archives" href="/archives" badge={6} />
          <NavItem icon="delete" label="Corbeille" href="/trash" badge={2} />
        </nav>
        <div className="flex flex-col gap-0.5 pt-2 border-t border-outline">
          <a href="/queue" className="flex items-center justify-between px-2.5 py-1.5 rounded text-on-surface hover:bg-surface-container transition-colors duration-state-change">
            <span className="flex items-center gap-2.5 font-body text-body-md">
              <span className="material-symbols-outlined text-[17px] text-on-surface-variant" aria-hidden="true">notifications</span>
              <span>A valider</span>
            </span>
            {validationQueueCount > 0 && <span className="px-1.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label text-label-md tabular-nums">{validationQueueCount}</span>}
          </a>
          <NavItem icon="settings" label="Parametres" href="/settings" />
        </div>
        <div className="flex flex-col gap-1 pt-2 border-t border-outline">
          <span className="px-2.5 pb-1 font-label text-label-md text-on-surface-variant">Espace de travail</span>
          <NavItem icon="description"  label="Notes et Memoire"  href="/"           active={currentPath==='/'} />
          <NavItem icon="hub"          label="Mon parcours"      href="/graph"      active={currentPath==='/graph'} />
          <NavItem icon="verified"     label="Mes competences"   href="/skills"     active={currentPath==='/skills'} />
          <NavItem icon="work_outline" label="Analyse d offre"   href="/diagnostic" active={currentPath==='/diagnostic'} />
          <NavItem icon="article"      label="Mon CV"            href="/cv"         active={currentPath==='/cv'} />
        </div>
        {recentNotes.length > 0 && (
          <div className="flex flex-col gap-1 pt-2 border-t border-outline">
            <span className="px-2.5 pb-1 font-label text-label-md text-on-surface-variant">Notes recentes</span>
            {recentNotes.map((note, i) => (
              <a key={note.id} href={`/notes/${note.id}`} className={`flex items-center justify-between px-2.5 py-1 rounded text-body-sm hover:bg-surface-container transition-colors duration-state-change ${i===0?'text-on-surface':'text-on-surface-variant hover:text-on-surface'}`}>
                <span className="truncate">{note.title}</span>
                {note.starred && <span className="material-symbols-outlined text-[14px] text-on-surface-variant shrink-0" aria-hidden="true">star</span>}
              </a>
            ))}
          </div>
        )}
      </div>
      <div className="pt-gutter-sm border-t border-outline flex items-center gap-2.5 px-2">
        <div className="w-7 h-7 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center font-label text-label-md shrink-0 select-none">{userInitials}</div>
        <span className="font-body text-body-sm text-on-surface truncate">{userName}</span>
      </div>
    </>
  )
}
