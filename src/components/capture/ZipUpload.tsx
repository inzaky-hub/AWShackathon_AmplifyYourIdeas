import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import type { FileRejection } from 'react-dropzone'
import { uploadData } from 'aws-amplify/storage'
import { generateClient } from 'aws-amplify/data'
import { validateZipFile } from '../../lib/s3'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const client = generateClient<any>()

const MAX_ZIP_MB = 50
const MAX_ZIP_BYTES = MAX_ZIP_MB * 1024 * 1024

type UploadStatus = 'idle' | 'uploading' | 'processing' | 'done' | 'error'

interface ZipUploadProps {
  onComplete?: (entitiesFound: number) => void
  onError?: (message: string) => void
}

export function ZipUpload({ onComplete, onError }: ZipUploadProps) {
  const [status, setStatus] = useState<UploadStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [fileName, setFileName] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [notification, setNotification] = useState<string | null>(null)

  const handleFile = useCallback(async (file: File) => {
    setErrorMsg(null)
    setNotification(null)
    setProgress(0)

    const validationError = validateZipFile(file, MAX_ZIP_MB)
    if (validationError) {
      // Surface the English size message required by the spec
      const msg = file.size > MAX_ZIP_BYTES
        ? `File too large — maximum ZIP size is ${MAX_ZIP_MB} MB.`
        : validationError
      setErrorMsg(msg)
      onError?.(msg)
      return
    }

    setFileName(file.name)
    setStatus('uploading')

    try {
      const timestamp = Date.now()
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')

      const uploadTask = uploadData({
        // Amplify Gen 2 owner-scoped path
        path: ({ identityId }: { identityId?: string }) =>
          `exports/${identityId ?? 'unknown'}/${timestamp}_${safeName}`,
        data: file,
        options: {
          contentType: 'application/zip',
          onProgress: ({ transferredBytes, totalBytes }: { transferredBytes: number; totalBytes?: number }) => {
            if (totalBytes) {
              setProgress(Math.round((transferredBytes / totalBytes) * 100))
            }
          },
        },
      })

      const uploadResult = await uploadTask.result
      const finalKey = uploadResult.path

      setStatus('processing')

      // Create the Proof record — the Lambda will pick it up and parse the ZIP
      const { errors } = await client.models.Proof.create({
        type: 'zip',
        title: file.name,
        status: 'pending',
        s3Key: finalKey,
      })

      if (errors?.length) {
        throw new Error(errors[0].message)
      }

      setStatus('done')
      // Lambda processes asynchronously; show optimistic notification
      const successMsg = 'Export processed — processing in progress...'
      setNotification(successMsg)
      onComplete?.(0)

      setTimeout(() => {
        setStatus('idle')
        setProgress(0)
        setFileName('')
        setNotification(null)
      }, 5000)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed. Please try again.'
      setStatus('error')
      setErrorMsg(msg)
      onError?.(msg)
    }
  }, [onComplete, onError])

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles[0]) handleFile(acceptedFiles[0])
  }, [handleFile])

  const onDropRejected = useCallback((rejections: FileRejection[]) => {
    const code = rejections[0]?.errors[0]?.code ?? ''
    if (code === 'file-too-large') {
      const msg = `File too large — maximum ZIP size is ${MAX_ZIP_MB} MB.`
      setErrorMsg(msg)
      onError?.(msg)
    } else {
      const msg = 'Only .zip files are accepted.'
      setErrorMsg(msg)
      onError?.(msg)
    }
  }, [onError])

  const isDisabled = status === 'uploading' || status === 'processing'

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    onDropRejected,
    accept: {
      'application/zip': ['.zip'],
      'application/x-zip-compressed': ['.zip'],
      'application/octet-stream': ['.zip'],
    },
    maxSize: MAX_ZIP_BYTES,
    maxFiles: 1,
    disabled: isDisabled,
  })

  return (
    <div className="flex flex-col gap-gutter-sm">
      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={[
          'relative border-2 border-dashed rounded-lg p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors duration-state-change',
          isDragActive
            ? 'border-primary bg-primary-container'
            : isDisabled
              ? 'border-outline bg-surface-container cursor-not-allowed opacity-60'
              : 'border-outline bg-surface-container-low hover:bg-surface-container hover:border-primary',
        ].join(' ')}
      >
        <input {...getInputProps()} />

        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isDragActive ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant'}`}>
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">folder_zip</span>
        </div>

        <div className="text-center">
          {isDragActive ? (
            <p className="font-body text-body-md text-primary">Deposez le fichier ici</p>
          ) : (
            <>
              <p className="font-body text-body-md text-on-surface">
                Glissez-deposez ou <span className="text-primary">choisissez un fichier</span>
              </p>
              <p className="font-label text-label-md text-on-surface-variant mt-1">
                ChatGPT ou Claude · ZIP · max {MAX_ZIP_MB} Mo
              </p>
            </>
          )}
        </div>
      </div>

      {/* Upload progress */}
      {(status === 'uploading' || status === 'processing') && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="font-body text-body-sm text-on-surface-variant truncate">{fileName}</span>
            <span className="font-label text-label-md text-on-surface-variant tabular-nums">
              {status === 'processing' ? 'Traitement...' : `${progress}%`}
            </span>
          </div>
          <div className="h-1.5 bg-surface-container rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-200"
              style={{ width: `${status === 'processing' ? 100 : progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Success notification */}
      {notification && (
        <div className="flex items-center gap-2 px-3 py-2 rounded bg-primary-container border border-outline" role="status">
          <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">check_circle</span>
          <span className="font-body text-body-sm text-on-primary-container">{notification}</span>
        </div>
      )}

      {/* Error message */}
      {errorMsg && (
        <p role="alert" className="font-body text-body-sm text-error">{errorMsg}</p>
      )}

      {/* Format info */}
      <div className="rounded-md bg-surface-container-low border border-outline p-gutter-md flex flex-col gap-2">
        <p className="font-label text-label-md text-on-surface-variant">Formats supportes :</p>
        <div className="flex flex-col gap-2">
          <div className="flex items-start gap-2">
            <span className="material-symbols-outlined text-[14px] text-on-surface-variant mt-0.5" aria-hidden="true">chat</span>
            <div>
              <p className="font-label text-label-md text-on-surface">Export ChatGPT</p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Parametres → Exporter les donnees → <code className="text-label-sm bg-surface-container px-1 rounded">conversations.json</code>
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="material-symbols-outlined text-[14px] text-on-surface-variant mt-0.5" aria-hidden="true">assistant</span>
            <div>
              <p className="font-label text-label-md text-on-surface">Export Claude</p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Profil → Exporter les donnees → <code className="text-label-sm bg-surface-container px-1 rounded">conversations/*.json</code>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
