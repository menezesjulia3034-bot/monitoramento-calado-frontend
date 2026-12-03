import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'

const env = import.meta.env || {}
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  appId: env.VITE_FIREBASE_APP_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
}

export const firebaseReady = Boolean(config.apiKey && config.projectId && config.authDomain && config.appId)
export const storageReady = firebaseReady && Boolean(config.storageBucket)
let app

export function firebaseApp() {
  if (!firebaseReady) throw new Error('Firebase Auth ainda não foi configurado.')
  app ||= initializeApp(config)
  return app
}

export function firebaseAuth() {
  const auth = getAuth(firebaseApp())
  auth.languageCode = 'pt-BR'
  return auth
}
