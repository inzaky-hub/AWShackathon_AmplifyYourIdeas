import { useState } from 'react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useCVStore } from '../../stores/cvStore'
import type { CVSection, CVEntry, SectionType } from '../../types/domain'

const SECTION_TYPES: SectionType[] = [
  'Summary', 'Experience', 'Education', 'Skills',
  'Projects', 'Certifications', 'Languages', 'Custom',
]

const SECTION_ICONS: Record<SectionType, string> = {
  Summary:        'person',
  Experience:     'work_outline',
  Education:      'school',
  Skills:         'verified',
  Projects:       'code',
  Certifications: 'military_tech',
  Languages:      'translate',
  Custom:         'edit_note',
}

// ── Entry item (sortable) ────────────────────────────────────────

function EntryItem({
  entry,
  sectionId,
  isActive,
  onActivate,
}: {
  entry: CVEntry
  sectionId: string
  isActive: boolean
  onActivate: () => void
}) {
  const removeEntry = useCVStore(s => s.removeEntry)

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: `entry-${entry.id}` })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group flex items-center gap-1.5 px-2 py-1.5 rounded-sm text-body-sm transition-colors ${
        isActive ? 'bg-primary/10 text-primary' : 'text-on-surface-variant hover:bg-surface-container'
      }`}
    >
      {/* Drag handle */}
      <span
        {...attributes}
        {...listeners}
        className="material-symbols-outlined text-[14px] text-on-surface-variant cursor-grab active:cursor-grabbing shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
        aria-label="Déplacer l'entrée"
      >
        drag_indicator
      </span>

      {/* Title (click to edit) */}
      <button
        type="button"
        onClick={onActivate}
        className="flex-1 text-left truncate font-body text-body-sm"
      >
        {entry.title ? entry.title : <span className="italic text-on-surface-variant">Sans titre</span>}
      </button>

      {/* Proof badge */}
      {entry.linkedProofIds.length > 0 && (
        <span className="px-1 py-0.5 rounded bg-primary/10 text-primary font-label text-label-sm tabular-nums text-xs">
          {entry.linkedProofIds.length}
        </span>
      )}

      {/* Delete button */}
      <button
        type="button"
        onClick={() => removeEntry(sectionId, entry.id)}
        aria-label="Supprimer l'entrée"
        className="material-symbols-outlined text-[14px] text-on-surface-variant opacity-0 group-hover:opacity-100 hover:text-red-500 transition-all shrink-0"
      >
        close
      </button>
    </div>
  )
}

// ── Section item (sortable) ──────────────────────────────────────

function SectionItem({ section, onAddEntry }: { section: CVSection; onAddEntry: (sectionId: string) => void }) {
  const [expanded, setExpanded] = useState(true)
  const { updateSection, removeSection, toggleSectionVisibility, reorderEntries, setActive, activeEntryId } = useCVStore()

  const entrySensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: `section-${section.id}` })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  }

  const entryIds = section.entries.map(e => `entry-${e.id}`)

  const handleEntryDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const fromIdx = section.entries.findIndex(e => `entry-${e.id}` === active.id)
    const toIdx   = section.entries.findIndex(e => `entry-${e.id}` === over.id)
    if (fromIdx !== -1 && toIdx !== -1) reorderEntries(section.id, fromIdx, toIdx)
  }

  return (
    <div ref={setNodeRef} style={style} className="flex flex-col">
      {/* Section header */}
      <div className="group flex items-center gap-1 px-2 py-2 rounded hover:bg-surface-container transition-colors">
        {/* Drag handle */}
        <span
          {...attributes}
          {...listeners}
          className="material-symbols-outlined text-[16px] text-on-surface-variant cursor-grab active:cursor-grabbing shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
          aria-label="Déplacer la section"
        >
          drag_indicator
        </span>

        {/* Expand/collapse */}
        <button
          type="button"
          onClick={() => setExpanded(e => !e)}
          className="material-symbols-outlined text-[16px] text-on-surface-variant hover:text-on-surface transition-colors shrink-0"
          aria-label={expanded ? 'Réduire' : 'Développer'}
        >
          {expanded ? 'expand_more' : 'chevron_right'}
        </button>

        {/* Section icon */}
        <span className="material-symbols-outlined text-[15px] text-on-surface-variant shrink-0" aria-hidden="true">
          {SECTION_ICONS[section.type] ?? 'edit_note'}
        </span>

        {/* Section heading (editable) */}
        <input
          type="text"
          value={section.heading}
          onChange={e => updateSection(section.id, { heading: e.target.value })}
          className="flex-1 min-w-0 bg-transparent text-sm font-medium text-on-surface focus:outline-none focus:bg-surface-container-low rounded px-1"
        />

        {/* Visibility toggle */}
        <button
          type="button"
          onClick={() => toggleSectionVisibility(section.id)}
          aria-label={section.visible ? 'Masquer la section' : 'Afficher la section'}
          className={`material-symbols-outlined text-[16px] opacity-0 group-hover:opacity-100 transition-all shrink-0 ${
            section.visible ? 'text-on-surface-variant hover:text-on-surface' : 'text-on-surface-variant opacity-40'
          }`}
        >
          {section.visible ? 'visibility' : 'visibility_off'}
        </button>

        {/* Delete section */}
        <button
          type="button"
          onClick={() => removeSection(section.id)}
          aria-label="Supprimer la section"
          className="material-symbols-outlined text-[16px] text-on-surface-variant opacity-0 group-hover:opacity-100 hover:text-red-500 transition-all shrink-0"
        >
          delete
        </button>
      </div>

      {/* Entries */}
      {expanded && (
        <DndContext
          sensors={entrySensors}
          collisionDetection={closestCenter}
          onDragEnd={handleEntryDragEnd}
        >
          <SortableContext items={entryIds} strategy={verticalListSortingStrategy}>
            <div className="ml-6 flex flex-col gap-0.5 mb-1">
              {section.entries.map(entry => (
                <EntryItem
                  key={entry.id}
                  entry={entry}
                  sectionId={section.id}
                  isActive={activeEntryId === entry.id}
                  onActivate={() => setActive(entry.id)}
                />
              ))}

              {/* Add entry button */}
              <button
                type="button"
                onClick={() => onAddEntry(section.id)}
                className="flex items-center gap-1 px-2 py-1 rounded text-on-surface-variant hover:bg-surface-container hover:text-on-surface text-sm transition-colors"
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">add</span>
                Ajouter une entrée
              </button>
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  )
}

// ── Add Section modal ────────────────────────────────────────────

function AddSectionModal({ onAdd, onClose }: { onAdd: (type: SectionType) => void; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-outline rounded-t-xl w-full max-w-sm p-4 shadow-lg"
        onClick={e => e.stopPropagation()}
      >
        <p className="font-semibold text-base text-on-surface mb-3">Ajouter une section</p>
        <div className="grid grid-cols-2 gap-2">
          {SECTION_TYPES.map(type => (
            <button
              key={type}
              type="button"
              onClick={() => { onAdd(type); onClose() }}
              className="flex items-center gap-2 px-3 py-2 rounded border border-outline hover:bg-surface-container text-on-surface text-sm transition-colors text-left"
            >
              <span className="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">
                {SECTION_ICONS[type]}
              </span>
              {type}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── SectionTree (main export) ────────────────────────────────────

export function SectionTree() {
  const [showAddModal, setShowAddModal] = useState(false)
  const { document: cvDoc, addSection, addEntry, reorderSections } = useCVStore()
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const sectionIds = cvDoc.sections.map(s => `section-${s.id}`)

  const handleSectionDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const fromIdx = cvDoc.sections.findIndex(s => `section-${s.id}` === active.id)
    const toIdx   = cvDoc.sections.findIndex(s => `section-${s.id}` === over.id)
    if (fromIdx !== -1 && toIdx !== -1) reorderSections(fromIdx, toIdx)
  }

  const handleAddSection = (type: SectionType) => {
    addSection(type)
  }

  const handleAddEntry = (sectionId: string) => {
    addEntry(sectionId, { title: '' })
  }

  return (
    <div className="flex flex-col h-full">
      {/* Section list */}
      <div className="flex-1 overflow-y-auto py-2">
        {cvDoc.sections.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 px-4 text-center">
            <span className="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">article</span>
            <p className="text-sm text-on-surface-variant">
              Votre CV est vide. Ajoutez une section pour commencer.
            </p>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleSectionDragEnd}
          >
            <SortableContext items={sectionIds} strategy={verticalListSortingStrategy}>
              <div className="flex flex-col gap-0.5 px-1">
                {cvDoc.sections.map(section => (
                  <SectionItem
                    key={section.id}
                    section={section}
                    onAddEntry={handleAddEntry}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>

      {/* Add section button */}
      <div className="border-t border-outline p-2">
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="w-full flex items-center justify-center gap-1.5 py-2 rounded border border-dashed border-outline text-on-surface-variant hover:bg-surface-container hover:text-on-surface text-sm font-medium transition-colors"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add</span>
          Ajouter une section
        </button>
      </div>

      {/* Add section modal */}
      {showAddModal && (
        <AddSectionModal
          onAdd={handleAddSection}
          onClose={() => setShowAddModal(false)}
        />
      )}
    </div>
  )
}
