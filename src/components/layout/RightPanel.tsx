interface ValidationItem { id: string; label: string; excerpt: string }
interface RightPanelProps { items?: ValidationItem[]; contextLabel?: string; onValidate?: (id:string)=>void; onIgnore?: (id:string)=>void }
const DEFAULT_ITEMS: ValidationItem[] = [
  { id:'1', label:'Analyse financiere', excerpt:'Cartographie des flux de tresorerie' },
  { id:'2', label:'Relation client',    excerpt:'Cadrage avec la direction financiere' },
]
export function RightPanel({ items=DEFAULT_ITEMS, contextLabel='Horizon', onValidate, onIgnore }: RightPanelProps) {
  return (
    <div className="p-gutter-md flex flex-col justify-between gap-gutter-md h-full">
      <div className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface">
            <span className="material-symbols-outlined text-[17px] text-on-surface-variant" aria-hidden="true">task_alt</span>
            Analyse des preuves
          </span>
          <span className="font-body text-body-sm text-on-surface-variant">{contextLabel}</span>
        </div>
        <p className="font-body text-body-sm text-on-surface-variant">
          {items.length} competence{items.length>1?'s':''} reperee{items.length>1?'s':''} dans la note. Confirmez celles a ajouter a votre profil :
        </p>
        <div className="divide-y divide-outline">
          {items.map(item => (
            <div key={item.id} className="py-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-title text-title-md text-on-surface">{item.label}</span>
                <span className="font-label text-label-md text-on-surface-variant">A valider</span>
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">{item.excerpt}</p>
              <div className="flex items-center gap-2 pt-1">
                <button type="button" onClick={()=>onValidate?.(item.id)} className="flex-1 py-1.5 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90 transition-opacity duration-state-change">Valider</button>
                <button type="button" onClick={()=>onIgnore?.(item.id)} className="px-3 py-1.5 rounded bg-surface-container text-on-surface-variant font-label text-label-md hover:text-on-surface transition-colors duration-state-change">Ignorer</button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="pt-gutter-sm border-t border-outline">
        <button type="button" className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded border border-outline bg-surface text-on-surface font-label text-label-md hover:bg-surface-container transition-colors duration-state-change">
          <span className="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">photo_camera</span>
          Ajouter une photo
        </button>
      </div>
    </div>
  )
}
