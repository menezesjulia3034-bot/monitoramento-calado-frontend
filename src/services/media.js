const database = new Promise((resolve, reject) => {
  const request = indexedDB.open('draftline-media', 2)
  request.onupgradeneeded = event => {
    const store = event.oldVersion === 0
      ? request.result.createObjectStore('files', { keyPath: 'id' })
      : request.transaction.objectStore('files')
    store.createIndex('bySurvey', 'surveyId')
  }
  request.onsuccess = () => {
    request.result.onversionchange = () => request.result.close()
    resolve(request.result)
  }
  request.onblocked = () => reject(new Error('Feche outras abas do Draftline para atualizar o armazenamento local.'))
  request.onerror = () => reject(request.error)
})
database.catch(() => {})

async function operation(mode, action) {
  const db = await database
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('files', mode)
    const request = action(transaction.objectStore('files'))
    transaction.oncomplete = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('Erro ao acessar os anexos locais.'))
    transaction.onabort = () => reject(transaction.error || new Error('O navegador interrompeu o armazenamento do arquivo.'))
  })
}

export function mediaFor(surveyId) {
  return operation('readonly', store => store.index('bySurvey').getAll(surveyId))
}

export async function storeMedia(record) {
  try {
    await operation('readwrite', store => store.put(record))
    return record
  } catch (error) {
    // Some WebKit environments cannot persist Blob/File values in IndexedDB.
    if (!(record.file instanceof Blob) || error?.name === 'QuotaExceededError') throw error
    const { file, ...metadata } = record
    const fallback = { ...metadata, bytes: await file.arrayBuffer(), mimeType: file.type }
    await operation('readwrite', store => store.put(fallback))
    return fallback
  }
}

export function mediaURL(record) {
  return URL.createObjectURL(record.file || new Blob([record.bytes], { type: record.mimeType }))
}

export function removeMedia(id) {
  return operation('readwrite', store => store.delete(id))
}

export function durationOf(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    const url = URL.createObjectURL(file)
    const timeout = setTimeout(() => finish(new Error('Tempo limite ao ler o vídeo.')), 12000)
    function finish(error) {
      clearTimeout(timeout)
      video.onloadedmetadata = null
      video.onerror = null
      const duration = video.duration
      URL.revokeObjectURL(url)
      video.removeAttribute('src')
      if (error || !Number.isFinite(duration)) reject(error || new Error('Duração indisponível neste navegador.'))
      else resolve(duration)
    }
    video.preload = 'metadata'
    video.onloadedmetadata = () => finish()
    video.onerror = () => finish(new Error('O navegador não conseguiu abrir o vídeo.'))
    video.src = url
  })
}
