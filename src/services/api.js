import { browserLocalPersistence, browserSessionPersistence, confirmPasswordReset, EmailAuthProvider, reauthenticateWithCredential, sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { firebaseAuth, firebaseReady } from './firebase.js'

import { profileDetails } from '../utils/validation.js'

const base = (import.meta.env?.VITE_API_URL || '').replace(/\/$/, '')
const empty = () => ({ ships: [], ports: [], surveys: [], users: [], notices: [] })
const id = encodeURIComponent

export async function request(path, { method = 'GET', body, publicRoute = false, signal } = {}) {
  if (!base) throw new Error('O endereço da API operacional ainda não foi configurado.')
  const headers = new Headers({ Accept: 'application/json' })
  if (!publicRoute) {
    const user = firebaseAuth().currentUser
    if (!user) throw new Error('Entre para continuar.')
    headers.set('Authorization', 'Bearer ' + await user.getIdToken())
  }
  if (body !== undefined && !(body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(body)
  }
  let response
  try {
    response = await fetch(base + path, { method, headers, body, signal })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Não foi possível conectar à API. Tente novamente.')
  }
  if (!response.ok) {
    const detail = await response.json().catch(() => null)
    const message = typeof detail?.detail === 'string' ? detail.detail : ''
    const fallback = { 401: 'Sua sessão expirou.', 403: 'Sua conta não tem permissão para esta ação.', 404: 'Registro indisponível.', 409: 'O registro mudou. Atualize a página.', 422: 'Revise os dados preenchidos.' }
    throw Object.assign(new Error(message || fallback[response.status] || 'A API não conseguiu concluir a operação.'), { status: response.status })
  }
  return response.status === 204 || response.headers.get('content-length') === '0' ? null : response.json()
}

async function authAction(action) {
  try { return await action(firebaseAuth()) }
  catch (failure) {
    const messages = {
      'auth/invalid-credential': 'E-mail ou senha inválidos.',
      'auth/user-disabled': 'Esta conta está desativada.',
      'auth/too-many-requests': 'Muitas tentativas. Aguarde antes de tentar novamente.',
      'auth/expired-action-code': 'O link expirou. Solicite um novo link.',
      'auth/invalid-action-code': 'O link é inválido ou já foi utilizado.',
      'auth/weak-password': 'Escolha uma senha mais forte.',
      'auth/network-request-failed': 'Não foi possível conectar à autenticação.',
    }
    if (!failure.code?.startsWith('auth/')) throw failure
    throw new Error(messages[failure.code] || 'A autenticação não conseguiu concluir a operação.')
  }
}

export const api = {
  mode: 'api',
  configured: Boolean(base && firebaseReady),
  async currentUser() {
    if (!api.configured) return null
    const auth = firebaseAuth()
    await auth.authStateReady()
    if (!auth.currentUser) return null
    try {
      const profile = await request('/me')
      if (profile?.status === 'active' && ['super', 'admin', 'surveyor'].includes(profile.role)) return profile
      return null
    } catch (error) {
      if ([401, 403].includes(error.status)) return null
      throw error
    }
  },
  async login(email, password, { remember = true, administrative = false } = {}) {
    if (!api.configured) throw new Error('Configure a API e o Firebase Auth para entrar no ambiente operacional.')
    await authAction(async auth => {
      await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence)
      await signInWithEmailAndPassword(auth, email.trim(), password)
    })
    try {
      const profile = await api.currentUser()
      if (!profile) throw new Error('Sua conta ainda não tem acesso ativo.')
      if (administrative && !['admin', 'super'].includes(profile.role)) throw new Error('O acesso administrativo é reservado a administradores. Para seu perfil, use Entrar.')
    } catch (error) {
      await api.logout()
      throw error
    }
  },
  logout: () => authAction(signOut),
  requestAccess: body => request('/access-requests', { method: 'POST', body, publicRoute: true }),
  recovery: email => authAction(auth => sendPasswordResetEmail(auth, email.trim())),
  setPassword: (code, password) => authAction(auth => confirmPasswordReset(auth, code, password)),
  async snapshot() {
    return { ...empty(), ...await request('/workspace') }
  },
  updateProfile: values => request('/me', { method: 'PATCH', body: profileDetails(values) }),
  editUser: (userId, values) => request('/users/' + id(userId), { method: 'PATCH', body: profileDetails(values) }),
  updateUser: (userId, action) => request('/users/' + id(userId) + '/actions', { method: 'POST', body: { action } }),
  saveCatalog(kind, values, file) {
    const path = '/' + kind + (values.id ? '/' + id(values.id) : '')
    const method = values.id ? 'PUT' : 'POST'
    if (!file) return request(path, { method, body: values })
    const body = new FormData()
    body.set('record', JSON.stringify(values))
    body.set('hydrostatics', file)
    return request(path, { method, body })
  },
  async hydrostatics(record) {
    const { downloadUrl } = await request('/ships/' + id(record.id) + '/hydrostatics')
    const response = await fetch(downloadUrl)
    if (!response.ok) throw new Error('Arquivo indisponível.')
    return response.blob()
  },
  deleteCatalog: (kind, recordId) => request('/' + kind + '/' + id(recordId), { method: 'DELETE' }),
  saveSurvey: ({ responsibleSnapshot, ...survey }) => request('/surveys/' + id(survey.id), { method: 'PUT', body: survey }),
  processing: (surveyId, signal) => request('/surveys/' + id(surveyId) + '/processing', { signal }),
  saveManual: (surveyId, point, value) => request('/surveys/' + id(surveyId) + '/manual-readings/' + id(point), { method: 'PUT', body: { value } }),
  async sign(surveyId, { password, drawing, accepted }) {
    await authAction(async auth => {
      if (!auth.currentUser) throw new Error('Entre para confirmar sua identidade.')
      const credential = EmailAuthProvider.credential(auth.currentUser.email, password)
      await reauthenticateWithCredential(auth.currentUser, credential)
      await auth.currentUser.getIdToken(true)
    })
    return request('/surveys/' + id(surveyId) + '/signature', { method: 'POST', body: { drawing, accepted } })
  },
}
