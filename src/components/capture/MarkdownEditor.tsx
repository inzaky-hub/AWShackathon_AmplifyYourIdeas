import { useEffect, useRef, useState, useCallback } from 'react'
import { EditorView, basicSetup } from 'codemirror'
import { markdown } from '@codemirror/lang-markdown'
import ReactMarkdown from 'react-markdown'

interface MarkdownEditorProps {
  onSave: (text: string) => Promise<void>
  placeholder?: string
}

const MAX_CHARS = 10000
const MIN_CHARS = 10

export function MarkdownEditor({ onSave, placeholder = 'Ecrivez votre note ici...\n\n# Titre\n\n- Point 1\n- Point 2' }: MarkdownEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const [content, setContent] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!editorRef.current || viewRef.current) return

    const view = new EditorView({
      doc: placeholder,
      extensions: [
        basicSetup,
        markdown(),
        EditorView.theme({
          '&': { height: '300px', fontFamily: '"Source Code Pro", monospace', fontSize: '13px' },
          '.cm-scroller': { overflow: 'auto', backgroundColor: '#F9F9FB' },
          '.cm-content': { padding: '12px 16px', caretColor: '#0071E3' },
          '.cm-focused': { outline: 'none' },
          '&.cm-focused': { outline: '2px solid #E8F2FC', outlineOffset: '-2px' },
        }),
        EditorView.updateListener.of(update => {
          if (update.docChanged) {
            const text = update.state.doc.toString()
            if (text.length <= MAX_CHARS) {
              setContent(text)
              setSaved(false)
            }
          }
        }),
      ],
      parent: editorRef.current,
    })

    viewRef.current = view
    return () => { view.destroy(); viewRef.current = null }
  }, [])

  const handleSave = useCallback(async () => {
    setError('')
    if (content.length < MIN_CHARS) {
      setError('Note trop courte — ajoutez plus de contexte.')
      return
    }
    setIsSaving(true)
    try {
      await onSave(content)
      // Clear editor
      viewRef.current?.dispatch({
        changes: { from: 0, to: viewRef.current.state.doc.length, insert: '' },
      })
      setContent('')
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch {
      setError('Erreur lors de la sauvegarde. Reessayez.')
    } finally {
      setIsSaving(false)
    }
  }, [content, onSave])

  // Ctrl+S / Cmd+S
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        handleSave()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handleSave])

  const charCount = content.length
  const isAtLimit = charCount >= MAX_CHARS

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
        {/* Editor */}
        <div className="flex flex-col">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-label text-label-md text-on-surface-variant">Editeur</span>
            <span className={`font-label text-label-sm tabular-nums ${isAtLimit ? 'text-error' : 'text-on-surface-variant'}`}>
              {charCount}/{MAX_CHARS}
            </span>
          </div>
          <div
            ref={editorRef}
            className="border border-outline rounded-md overflow-hidden focus-within:border-primary focus-within:ring-2 focus-within:ring-primary-container transition-colors"
          />
          {isAtLimit && (
            <p className="mt-1 font-body text-body-sm text-error">Longueur maximale atteinte.</p>
          )}
        </div>

        {/* Preview */}
        <div className="flex flex-col">
          <span className="font-label text-label-md text-on-surface-variant mb-1.5">Apercu</span>
          <div className="border border-outline rounded-md bg-surface p-4 h-[300px] overflow-auto">
            {content ? (
              <div className="prose prose-sm max-w-none text-on-surface">
                <ReactMarkdown>{content}</ReactMarkdown>
              </div>
            ) : (
              <p className="font-body text-body-sm text-on-surface-variant italic">L apercu apparaitra ici...</p>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-gutter-md">
        <div>
          {error && <p role="alert" className="font-body text-body-sm text-error">{error}</p>}
          {saved && <p className="font-body text-body-sm text-success">Note sauvegardee !</p>}
        </div>
        <div className="flex items-center gap-gutter-sm">
          <span className="font-label text-label-sm text-on-surface-variant hidden sm:block">Ctrl+S pour sauvegarder</span>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || content.length < MIN_CHARS}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">save</span>
            {isSaving ? 'Sauvegarde...' : 'Sauvegarder'}
          </button>
        </div>
      </div>
    </div>
  )
}