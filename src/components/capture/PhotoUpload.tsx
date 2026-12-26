import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import type { FileRejection } from 'react-dropzone'
import { validateProofFile } from '../../lib/s3'

interface PhotoUploadProps {
  onUpload: (file: File) => Promise<void>
}

export function PhotoUpload({ onUpload }: PhotoUploadProps) {
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [fileName, setFileName] = useState('')

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file) return

    setError('')
    setDone(false)
    setProgress(0)

    const validationError = validateProofFile(file, 10)
    if (validationError) { setError(validationError); return }

    setFileName(file.name)
    setUploading(true)

    // Simulate progress for UX (actual progress is in s3.ts console.debug)
    const interval = setInterval(() => setProgress(p => Math.min(p + 15, 85)), 300)

    try {
      await onUpload(file)
      clearInterval(interval)
      setProgress(100)
      setDone(true)
      setUploading(false)
      setTimeout(() => { setProgress(0); setDone(false); setFileName('') }, 4000)
    } catch {
      clearInterval(interval)
      setError('Erreur lors du telechargement. Reessayez.')
      setUploading(false)
      setProgress(0)
    }
  }, [onUpload])

  const onDropRejected = useCallback((rejections: FileRejection[]) => {
    const msg = rejections[0]?.errors[0]?.message ?? ''
    if (msg.includes('size')) setError('Fichier trop volumineux — taille maximale : 10 Mo.')
    else setError('Format non supporte — veuillez telecharger un fichier JPEG, PNG ou PDF.')
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    onDropRejected,
    accept: { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'application/pdf': ['.pdf'] },
    maxSize: 10 * 1024 * 1024,
    multiple: false,
    disabled: uploading,
  })

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div
        {...getRootProps()}
        className={`relative border-2 border-dashed rounded-lg p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors duration-state-change ${
          isDragActive ? 'border-primary bg-primary-container' :
          uploading ? 'border-outline bg-surface-container cursor-not-allowed' :
          'border-outline bg-surface-container-low hover:bg-surface-container hover:border-primary'
        }`}
      >
        <input {...getInputProps()} />
        <span className="material-symbols-outlined text-[40px] text-on-surface-variant" aria-hidden="true">
          {isDragActive ? 'download' : 'upload_file'}
        </span>
        {isDragActive ? (
          <p className="font-body text-body-md text-primary text-center">Deposez le fichier ici</p>
        ) : (
          <>
            <p className="font-body text-body-md text-on-surface text-center">
              Glissez-deposez ou <span className="text-primary">choisissez un fichier</span>
            </p>
            <p className="font-label text-label-md text-on-surface-variant">JPEG, PNG, PDF — max 10 Mo</p>
          </>
        )}
      </div>

      {/* Progress bar */}
      {uploading && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="font-body text-body-sm text-on-surface-variant truncate">{fileName}</span>
            <span className="font-label text-label-md text-on-surface-variant tabular-nums">{progress}%</span>
          </div>
          <div className="h-1.5 bg-surface-container rounded-full overflow-hidden">
            <div className="h-full bg-primary rounded-full transition-all duration-200" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {/* Success */}
      {done && (
        <div className="flex items-center gap-2 px-3 py-2 rounded bg-primary-container text-on-primary-container font-body text-body-sm">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">check_circle</span>
          Fichier telecharge avec succes — analyse en cours...
        </div>
      )}

      {/* Error */}
      {error && (
        <p role="alert" className="font-body text-body-sm text-error">{error}</p>
      )}
    </div>
  )
}