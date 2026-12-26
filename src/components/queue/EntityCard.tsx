import { useState } from 'react'
import type { ValidationQueueItem, EntityType } from '../../types/domain'

const TYPE_CONFIG: Record<EntityType, { icon: string; color: string; label: string }> = {
  Technology:  { icon: 'code',         color: 'bg-blue-50 text-blue-700 border-blue-200',   label: 'Technologie' },
  Skill:       { icon: 'verified',     color: 'bg-green-50 text-green-700 border-green-200', label: 'Competence' },
  Client:      { icon: 'business',     color: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Client' },
  Date_Range:  { icon: 'calendar_month',color: 'bg-purple-50 text-purple-700 border-purple-200', label: 'Periode' },
  Amount:      { icon: 'payments',     color: 'bg-teal-50 text-teal-700 border-teal-200',   label: 'Montant' },
}

interface EntityCardProps {
  item: ValidationQueueItem
  onConfirm: (id: string, editedValue?: string) => Promise<void>
  onReject: (id: string) => Promise<void>
}

export function EntityCard({ item, onConfirm, onReject }: EntityCardProps) {
  const [editing, setEditing] = useState(false)
  const [editValue, setEditValue] = useState(item.value)
  const [loading, setLoading] = useState<'confirm' | 'reject' | null>(null)

  const config = TYPE_CONFIG[item.entityType] ?? TYPE_CONFIG.Technology

  const confidencePct = Math.round(item.confidence * 100)
  const confidenceColor =
    item.confidence >= 0.9 ? 'bg-success' :
    item.confidence >= 0.75 ? 'bg-warning' : 'bg-error'

  const handleConfirm = async () => {
    setLoading('confirm')
    try {
      await onConfirm(item.id, editing ? editValue : undefined)
    } finally {
      setLoading(null)
      setEditing(false)
    }
  }

  const handleReject = async () => {
    setLoading('reject')
    try { await onReject(item.id) }
    finally { setLoading(null) }
  }

  return (
    <article className="bg-surface border border-outline rounded-md shadow-card flex flex-col gap-3 p-gutter-md hover:shadow-card-md transition-shadow duration-state-change">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-label text-label-sm shrink-0 ${config.color}`}>
            <span className="material-symbols-outlined text-[13px]" aria-hidden="true">{config.icon}</span>
            {config.label}
          </span>
          {editing ? (
            <input
              type="text"
              value={editValue}
              onChange={e => setEditValue(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1 rounded border border-primary bg-primary-container font-title text-title-md text-on-surface focus:outline-none"
              autoFocus
            />
          ) : (
            <span className="font-title text-title-md text-on-surface truncate">{item.value}</span>
          )}
        </div>
        <button
          type="button"
          aria-label={editing ? "Annuler la modification" : "Modifier la valeur"}
          onClick={() => { setEditing(!editing); setEditValue(item.value) }}
          className="shrink-0 p-1 rounded text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{editing ? 'close' : 'edit'}</span>
        </button>
      </div>

      {/* Confidence bar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 h-1.5 bg-surface-container rounded-full overflow-hidden">
          <div className={`h-full rounded-full ${confidenceColor}`} style={{ width: `${confidencePct}%` }} />
        </div>
        <span className="font-label text-label-sm text-on-surface-variant tabular-nums">{confidencePct}%</span>
      </div>

      {/* Source excerpt */}
      {item.sourceExcerpt && (
        <blockquote className="text-body-sm text-on-surface-variant font-mono text-mono-sm bg-surface-container-low px-3 py-2 rounded border-l-2 border-outline line-clamp-2">
          {item.sourceExcerpt}
        </blockquote>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={loading !== null}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-50 transition-opacity duration-state-change"
        >
          {loading === 'confirm' ? (
            <span className="w-4 h-4 border-2 border-on-primary border-t-transparent rounded-full animate-spin" />
          ) : (
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">check</span>
          )}
          <span>Valider</span>
        </button>
        <button
          type="button"
          onClick={handleReject}
          disabled={loading !== null}
          className="px-4 py-1.5 rounded bg-surface-container text-on-surface-variant font-label text-label-lg hover:text-on-surface disabled:opacity-50 transition-colors duration-state-change"
        >
          {loading === 'reject' ? (
            <span className="w-4 h-4 border-2 border-on-surface-variant border-t-transparent rounded-full animate-spin" />
          ) : 'Ignorer'}
        </button>
      </div>
    </article>
  )
}