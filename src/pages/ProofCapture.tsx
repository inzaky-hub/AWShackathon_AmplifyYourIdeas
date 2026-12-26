import { useState } from 'react'
import { MarkdownEditor } from '../components/capture/MarkdownEditor'
import { PhotoUpload } from '../components/capture/PhotoUpload'
import { ManualEntryForm } from '../components/capture/ManualEntryForm'

type CaptureTab = 'markdown' | 'photo' | 'manual' | 'zip'

export function ProofCapture() {
  const [activeTab, setActiveTab] = useState<CaptureTab>('markdown')

  const tabs: { id: CaptureTab; icon: string; label: string }[] = [
    { id: 'markdown', icon: 'edit_note',    label: 'Note' },
    { id: 'photo',    icon: 'photo_camera', label: 'Photo' },
    { id: 'manual',   icon: 'add_circle',   label: 'Saisie rapide' },
    { id: 'zip',      icon: 'folder_zip',   label: 'Export IA' },
  ]

  const handleSaveNote = async (text: string) => {
    console.log('Save note:', text.slice(0, 50))
    // Will call AppSync createProof mutation in task 14
  }

  const handlePhotoUpload = async (file: File) => {
    console.log('Upload photo:', file.name)
    // Will call uploadProofFile + createProof in task 11+13
  }

  const handleManualEntry = async (data: { type: string; title: string; description?: string; startDate: string; endDate?: string }) => {
    console.log('Manual entry:', data)
    // Will call AppSync createProof mutation in task 12
  }

  return (
    <div className="flex-1 px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col gap-gutter-lg">
      <header className="flex items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">Capturer une preuve</h1>
          <p className="font-body text-body-sm text-on-surface-variant mt-0.5">Ajoutez des elements a votre parcours professionnel</p>
        </div>
      </header>

      {/* Tab selector */}
      <div className="flex items-center gap-1 p-1 bg-surface-container rounded-md w-fit">
        {tabs.map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-label text-label-lg transition-colors duration-state-change ${
              activeTab === tab.id
                ? 'bg-surface text-on-surface shadow-card'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{tab.icon}</span>
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="bg-surface border border-outline rounded-lg p-gutter-lg shadow-card">
        {activeTab === 'markdown' && (
          <div className="flex flex-col gap-gutter-md">
            <div>
              <h2 className="font-title text-title-md text-on-surface">Nouvelle note Markdown</h2>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">Ecrivez en Markdown. Les entites (competences, technologies, dates) seront extraites automatiquement.</p>
            </div>
            <MarkdownEditor onSave={handleSaveNote} />
          </div>
        )}

        {activeTab === 'photo' && (
          <div className="flex flex-col gap-gutter-md">
            <div>
              <h2 className="font-title text-title-md text-on-surface">Telecharger un document</h2>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">Photos de tickets, notes manuscrites, contrats... Le texte sera extrait automatiquement par OCR.</p>
            </div>
            <PhotoUpload onUpload={handlePhotoUpload} />
          </div>
        )}

        {activeTab === 'manual' && (
          <div className="flex flex-col gap-gutter-md">
            <div>
              <h2 className="font-title text-title-md text-on-surface">Saisie rapide</h2>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">Ajoutez directement une experience, une formation ou une competence.</p>
            </div>
            <ManualEntryForm onSubmit={handleManualEntry} />
          </div>
        )}

        {activeTab === 'zip' && (
          <div className="flex flex-col gap-gutter-md">
            <div>
              <h2 className="font-title text-title-md text-on-surface">Importer un export IA</h2>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">Telechargez votre export ChatGPT ou Claude (fichier .zip). Vos conversations de travail seront analysees.</p>
            </div>
            <div className="border-2 border-dashed border-outline rounded-lg p-8 flex flex-col items-center gap-3 text-center">
              <span className="material-symbols-outlined text-[40px] text-on-surface-variant" aria-hidden="true">folder_zip</span>
              <p className="font-body text-body-md text-on-surface">Export ChatGPT ou Claude</p>
              <p className="font-label text-label-md text-on-surface-variant">Fichier .zip — max 50 Mo</p>
              <button type="button" className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 transition-opacity">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">upload</span>
                Choisir un fichier
              </button>
              <p className="font-body text-body-sm text-on-surface-variant">Implementer dans la tache 23</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}