import { uploadData, getUrl, remove } from 'aws-amplify/storage'

/**
 * Upload a file to S3 under the owner-scoped path.
 * Returns the S3 key on success.
 */
export async function uploadProofFile(
  file: File,
  userId: string,
  category: 'proofs' | 'exports' | 'pdfs' = 'proofs'
): Promise<string> {
  const ext = file.name.split('.').pop() ?? 'bin'
  const key = `${category}/${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`

  await uploadData({
    path: key,
    data: file,
    options: {
      contentType: file.type || 'application/octet-stream',
      onProgress: ({ transferredBytes, totalBytes }) => {
        if (totalBytes) {
          console.debug(`Upload ${key}: ${Math.round((transferredBytes / totalBytes) * 100)}%`)
        }
      },
    },
  }).result

  return key
}

/**
 * Get a short-lived presigned URL for an S3 object (15 minutes).
 */
export async function getPresignedUrl(key: string): Promise<string> {
  const result = await getUrl({
    path: key,
    options: { expiresIn: 900 }, // 15 minutes
  })
  return result.url.toString()
}

/**
 * Delete an S3 object by key.
 */
export async function deleteS3Object(key: string): Promise<void> {
  await remove({ path: key })
}

/**
 * Validate file before upload.
 * Returns an error message string or null if valid.
 */
export function validateProofFile(file: File, maxMB = 10): string | null {
  const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf']
  if (!allowedTypes.includes(file.type)) {
    return 'Format non supporte — veuillez telecharger un fichier JPEG, PNG ou PDF.'
  }
  if (file.size > maxMB * 1024 * 1024) {
    return `Fichier trop volumineux — taille maximale : ${maxMB} Mo.`
  }
  return null
}

export function validateZipFile(file: File, maxMB = 50): string | null {
  if (!file.name.endsWith('.zip') && file.type !== 'application/zip') {
    return 'Seuls les fichiers .zip sont acceptes.'
  }
  if (file.size > maxMB * 1024 * 1024) {
    return `Fichier trop volumineux — taille maximale : ${maxMB} Mo.`
  }
  return null
}