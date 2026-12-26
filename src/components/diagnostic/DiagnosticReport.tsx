interface DiagnosticKeyword {
  keyword: string
  status: 'proven' | 'to_confirm' | 'missing'
  supportingProofTitles: string[]
}

interface DiagnosticResult {
  id: string
  keywords: DiagnosticKeyword[]
  createdAt: string
}

interface DiagnosticReportProps {
  result: DiagnosticResult
  onCreateTargetedCV?: (diagnosticId: string) => void
}

const STATUS_CONFIG = {
  proven: {
    label: 'Prouvé',
    icon: 'check_circle',
    bg: 'bg-[#E8F5E9]',
    text: 'text-[#2E7D32]',
    border: 'border-[#A5D6A7]',
    iconColor: 'text-[#43A047]',
  },
  to_confirm: {
    label: 'À confirmer',
    icon: 'help_circle',
    bg: 'bg-[#FFF8E1]',
    text: 'text-[#F57F17]',
    border: 'border-[#FFE082]',
    iconColor: 'text-[#FFA000]',
  },
  missing: {
    label: 'Manquant',
    icon: 'cancel',
    bg: 'bg-[#FFEBEE]',
    text: 'text-[#C62828]',
    border: 'border-[#FFCDD2]',
    iconColor: 'text-[#E53935]',
  },
} as const

export function DiagnosticReport({ result, onCreateTargetedCV }: DiagnosticReportProps) {
  const groups = {
    proven:     result.keywords.filter(k => k.status === 'proven'),
    to_confirm: result.keywords.filter(k => k.status === 'to_confirm'),
    missing:    result.keywords.filter(k => k.status === 'missing'),
  }

  const total = result.keywords.length
  const provenCount = groups.proven.length
  const score = total > 0 ? Math.round((provenCount / total) * 100) : 0

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Score summary */}
      <div className="bg-surface border border-outline rounded-lg p-gutter-lg flex items-center gap-gutter-lg shadow-card">
        <div className="flex flex-col items-center justify-center w-16 h-16 rounded-full border-2 border-primary shrink-0">
          <span className="font-headline text-headline-lg text-primary leading-none">{score}</span>
          <span className="font-label text-label-sm text-on-surface-variant">%</span>
        </div>
        <div className="flex flex-col gap-1">
          <p className="font-title text-title-md text-on-surface">
            {provenCount} sur {total} compétences prouvées
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            {groups.to_confirm.length} à confirmer · {groups.missing.length} manquantes
          </p>
        </div>
        {onCreateTargetedCV && (
          <button
            type="button"
            onClick={() => onCreateTargetedCV(result.id)}
            className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 transition-opacity shrink-0"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">article</span>
            CV ciblé
          </button>
        )}
      </div>

      {/* Keyword groups */}
      {(['proven', 'to_confirm', 'missing'] as const).map(statusKey => {
        const keywords = groups[statusKey]
        if (keywords.length === 0) return null
        const cfg = STATUS_CONFIG[statusKey]

        return (
          <section key={statusKey} className="flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-2">
              <span className={`material-symbols-outlined text-[18px] ${cfg.iconColor}`} aria-hidden="true">{cfg.icon}</span>
              <h3 className="font-title text-title-md text-on-surface">{cfg.label}</h3>
              <span className="px-1.5 py-0.5 rounded-full bg-surface-container font-label text-label-md text-on-surface-variant tabular-nums">
                {keywords.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {keywords.map(kw => (
                <div
                  key={kw.keyword}
                  className={`inline-flex flex-col gap-0.5 px-3 py-1.5 rounded-md border ${cfg.bg} ${cfg.border}`}
                >
                  <span className={`font-label text-label-lg ${cfg.text}`}>{kw.keyword}</span>
                  {kw.supportingProofTitles.length > 0 && (
                    <span className="font-body text-body-sm text-on-surface-variant">
                      {kw.supportingProofTitles[0]}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
