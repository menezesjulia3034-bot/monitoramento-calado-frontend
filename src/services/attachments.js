import { request } from './api.js'
import { firebaseApp, storageReady } from './firebase.js'
import { mediaFor as localMediaFor, mediaURL as localMediaURL, removeMedia, storeMedia } from './media.js'
import { services } from './index.js'

export const localAttachments = services.mode === 'demo'
export const canUpload = localAttachments || storageReady
const path = surveyId => '/surveys/' + encodeURIComponent(surveyId) + '/attachments'

export function mediaFor(surveyId) {
  return localAttachments ? localMediaFor(surveyId) : request(path(surveyId))
}

export async function mediaURL(record) {
  if (localAttachments || record.file) return localMediaURL(record)
  const { getBlob, getStorage, ref } = await import('firebase/storage')
  return URL.createObjectURL(await getBlob(ref(getStorage(firebaseApp()), record.storagePath)))
}

export const saveLocalAttachment = storeMedia
export function deleteAttachment(record) {
  return localAttachments ? removeMedia(record.id) : request(path(record.surveyId) + '/' + encodeURIComponent(record.id), { method: 'DELETE' })
}

export async function uploadAttachment(item, transfer, onProgress) {
  if (!storageReady) throw new Error('O Firebase Storage ainda não foi configurado.')
  const { file, status, ...metadata } = item
  const endpoint = path(item.surveyId) + '/' + encodeURIComponent(item.id)
  const { storagePath } = await request(endpoint + '/prepare', { method: 'PUT', body: { ...metadata, contentType: file.type, size: file.size } })
  if (transfer.cancelled) throw new Error('Envio cancelado.')
  const { getStorage, ref, uploadBytesResumable } = await import('firebase/storage')
  if (transfer.cancelled) throw new Error('Envio cancelado.')
  const task = uploadBytesResumable(ref(getStorage(firebaseApp()), storagePath), file)
  transfer.task = task
  await new Promise((resolve, reject) => {
    task.on('state_changed', snapshot => onProgress(Math.round(snapshot.bytesTransferred / snapshot.totalBytes * 100)), reject, resolve)
  })
  transfer.finalizing = true
  return request(endpoint + '/complete', { method: 'PUT', body: { storagePath } })
}
