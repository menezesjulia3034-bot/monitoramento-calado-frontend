import { professionalRecord } from './responsibility.js'
import { makeId, canManage, statuses } from './domain.js'

import { storeMedia as saveLocalAttachment, removeMedia, mediaFor } from './media.js'
import { checkSurvey, normalizeSurvey, profileDetails, ranges, within } from '../utils/validation.js'
import seed from '../mocks/catalog.json' with { type: 'json' }
import example from '../mocks/measurement.json' with { type: 'json' }

function startingData() {
  const data = structuredClone(seed)
  return { ...data, notices: [], accountLabelsUpdated: true }
}

const dataKey = 'draftline.demo.data.v1'
const sessionKey = 'draftline.demo.session'
const demoPassword = 'Draftline2026'
const encoder = new TextEncoder()

async function derivePassword(password, salt) {
  if (!crypto.subtle) throw new Error('A definição de senha local precisa de HTTPS ou localhost.')
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: encoder.encode(salt), iterations: 210000, hash: 'SHA-256' }, key, 256)
  return Array.from(new Uint8Array(bits), value => value.toString(16).padStart(2, '0')).join('')
}

function publicUser(user) {
  const { passwordHash, passwordSalt, demoPassword: legacyPassword, demoToken, demoTokenUntil, ...profile } = user
  return profile
}

function read() {
  const saved = localStorage.getItem(dataKey)
  if (!saved) return startingData()
  const data = JSON.parse(saved)
  if (data.accountLabelsUpdated) return data
  // Match only the original seed labels. Preserve user edits and signed historical documents.
  const hashName = value => Array.from(value || '').reduce((hash, char) => Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0, 2166136261)
  const oldNames = { super: 504460568, admin: 2362017137, operator: 1974823084, pending: 3500076359 }
  for (const user of data.users) {
    const original = seed.users.find(item => item.id === user.id && item.email === user.email)
    if (original && hashName(user.name) === oldNames[user.id]) user.name = original.name
  }
  const originalOperator = seed.users.find(user => user.id === 'operator')
  for (const survey of data.surveys) {
    if (!seed.surveys.some(item => item.id === survey.id)) continue
    if (hashName(survey.responsible) === oldNames.operator && !survey.signature?.hash) survey.responsible = originalOperator.name
    if (survey.signature?.demo && !survey.signature.hash && hashName(survey.signature.name) === oldNames.operator) {
      survey.signature.name = originalOperator.name
    }
  }
  const notices = (data.notices || []).map(notice => {
    if (!notice.message.startsWith('Resultado demonstrativo disponível para ')) return notice
    return { ...notice, message: notice.message.replace('Resultado demonstrativo', 'Resultado de referência') }
  })
  return { ...data, notices, accountLabelsUpdated: true }
}

function change(update) {
  const data = read()
  const result = update(data)
  localStorage.setItem(dataKey, JSON.stringify(data))
  return result
}

function addNotice(data, userId, message, path) {
  data.notices.unshift({ id: makeId(), userId, message, path, at: new Date().toISOString() })
}

function requireUser() {
  const user = read().users.find(item => item.id === (localStorage.getItem(sessionKey) || sessionStorage.getItem(sessionKey)) && item.status === 'active')
  if (!user) throw new Error('Entre com uma conta ativa para continuar.')
  return user
}

function requireCatalogAccess(kind) {
  if (requireUser().role === 'surveyor' || !['ships', 'ports'].includes(kind)) throw new Error('Ação indisponível.')
}

function saveProfileDetails(data, id, values) {
  const details = profileDetails(values)
  if (data.users.some(item => item.id !== id && item.identifier?.toLowerCase() === details.identifier.toLowerCase())) {
    throw new Error('Esse identificador já está cadastrado.')
  }
  Object.assign(data.users.find(item => item.id === id), details)
}

function eligibleProfessional(user) {
  return user.status === 'active' && user.name?.trim() && !seed.users.some(example => example.id === user.id && example.name === user.name)
}

export const demo = {
  mode: 'demo',
  configured: true,
  currentUser() {
    const user = read().users.find(item => item.id === (localStorage.getItem(sessionKey) || sessionStorage.getItem(sessionKey)) && item.status === 'active')
    return user ? publicUser(user) : null
  },
  async authenticate(email, password) {
    const user = read().users.find(item => item.email === email.trim().toLowerCase())
    const matches = user?.passwordHash
      ? await derivePassword(password, user.passwordSalt) === user.passwordHash
      : password === (user?.demoPassword || demoPassword)
    if (!user || user.status !== 'active' || !matches) {
      throw new Error('Credenciais inválidas ou conta sem acesso ativo.')
    }
    return user
  },
  async login(email, password, { remember = true, administrative = false } = {}) {
    const user = await demo.authenticate(email, password)
    if (administrative && !['admin', 'super'].includes(user.role)) throw new Error('O acesso administrativo é reservado a administradores. Para seu perfil, use Entrar.')
    const storage = remember ? localStorage : sessionStorage
    const otherStorage = remember ? sessionStorage : localStorage
    storage.setItem(sessionKey, user.id)
    otherStorage.removeItem(sessionKey)
  },
  logout() {
    localStorage.removeItem(sessionKey)
    sessionStorage.removeItem(sessionKey)
  },
  async requestAccess(values) {
    change(data => {
      const email = values.email.trim().toLowerCase()
      if (data.users.some(item => item.email === email || item.identifier.toLowerCase() === values.identifier.trim().toLowerCase())) {
        throw new Error('Já existe um registro com este e-mail ou identificador.')
      }
      data.users.push({ ...values, email, id: makeId(), role: 'surveyor', status: 'pending', requestedAt: new Date().toISOString() })
    })
  },
  async recovery(email) {
    return change(data => {
      const user = data.users.find(item => item.email === email.trim().toLowerCase() && item.status === 'active')
      if (!user) return null
      const token = makeId()
      user.demoToken = token
      user.demoTokenUntil = Date.now() + 3600000
      return token
    })
  },
  async setPassword(token, password) {
    if (password.length < 8) throw new Error('Escolha uma senha com pelo menos oito caracteres.')
    const salt = makeId()
    const hash = await derivePassword(password, salt)
    change(data => {
      const user = data.users.find(item => item.demoToken === token && item.demoTokenUntil > Date.now() && ['active', 'invited'].includes(item.status))
      if (!user) throw new Error('Link inválido ou expirado.')
      user.passwordHash = hash
      user.passwordSalt = salt
      delete user.demoPassword
      delete user.demoToken
      delete user.demoTokenUntil
      user.status = 'active'
    })
  },
  snapshot() {
    const actor = requireUser()
    const { users: records, notices, surveys, ...data } = read()
    return {
      ...data,
      surveyResponsibles: records.filter(eligibleProfessional).map(({ id, name, job }) => ({ id, name, job })),
      surveys: surveys.map(survey => survey.id === 'DL-2026-104' && !survey.document
        ? { ...survey, document: { consolidation: example.consolidation, demo: true }, measurements: survey.measurements || example.measurements }
        : survey),
      users: actor.role === 'surveyor' ? [] : records.map(user => ({
        ...publicUser(user),
        demoToken: user.status === 'invited' && canManage(actor, user) ? user.demoToken : undefined,
      })),
      notices: notices.filter(item => item.userId === actor.id),
    }
  },
  updateProfile(values) {
    const actor = requireUser()
    change(data => saveProfileDetails(data, actor.id, values))
  },
  editUser(id, values) {
    const actor = requireUser()
    change(data => {
      const target = data.users.find(item => item.id === id)
      if (!target || !canManage(actor, target)) throw new Error('Ação indisponível para este perfil.')
      saveProfileDetails(data, id, values)
    })
  },
  updateUser(id, action) {
    const actor = requireUser()
    change(data => {
      const target = data.users.find(item => item.id === id)
      if (!target || !canManage(actor, target)) throw new Error('Ação indisponível para este perfil.')
      const transitions = { approve: ['pending', 'invited'], refuse: ['pending', 'refused'], revoke: ['active', 'revoked'], restore: ['revoked', 'active'] }
      if (['admin', 'surveyor'].includes(action) && actor.role === 'super' && target.status === 'active') {
        target.role = action
        return
      }
      const transition = transitions[action]
      if (!transition || target.status !== transition[0]) throw new Error('A situação da conta mudou. Atualize a página.')
      target.status = transition[1]
      if (action === 'approve') {
        target.demoToken = makeId()
        target.demoTokenUntil = Date.now() + 3600000
      }
      const descriptions = { approve: 'Convite local gerado para ', refuse: 'Solicitação recusada para ', revoke: 'Acesso revogado para ', restore: 'Acesso restaurado para ' }
      addNotice(data, actor.id, descriptions[action] + target.name + '.', '/usuarios')
    })
  },
  async saveCatalog(kind, values, file) {
    requireCatalogAccess(kind)
    const old = values.hydrostatics
    if (kind === 'ships' && file) {
      const id = makeId()
      await saveLocalAttachment({ id, surveyId: 'hydrostatics', file, name: file.name })
      values = { ...values, hydrostatics: { id, name: file.name } }
    }
    try {
      change(data => {
        const records = data[kind]
        const key = kind === 'ships' ? 'imo' : 'code'
        if (records.some(item => item.id !== values.id && item[key].toLowerCase() === values[key].toLowerCase())) throw new Error('Esse identificador já está cadastrado.')
        const index = records.findIndex(item => item.id === values.id)
        if (index < 0) records.push({ ...values, id: makeId() })
        else records[index] = values
      })
    } catch (error) {
      if (file && values.hydrostatics?.id !== old?.id) await removeMedia(values.hydrostatics.id).catch(() => {})
      throw error
    }
    if (file && old?.id) await removeMedia(old.id).catch(() => {})
  },
  async hydrostatics(record) {
    requireUser()
    const files = await mediaFor('hydrostatics')
    const file = files.find(item => item.id === record.hydrostatics?.id)
    if (!file) throw new Error('Arquivo indisponível neste navegador.')
    return file.file || new Blob([file.bytes], { type: file.mimeType })
  },
  deleteCatalog(kind, id) {
    requireCatalogAccess(kind)
    change(data => {
      const reference = kind === 'ships' ? 'shipId' : 'portId'
      if (data.surveys.some(survey => survey[reference] === id)) throw new Error('Este cadastro está vinculado a uma vistoria.')
      data[kind] = data[kind].filter(record => record.id !== id)
    })
  },
  processing(id) {
    requireUser()
    const survey = read().surveys.find(item => item.id === id)
    if (!survey) throw new Error('Vistoria indisponível.')
    const measurements = survey.measurements || (id === 'DL-2026-104' ? example.measurements : {})
    return { estado: survey.processingState || (survey.status === statuses[1] ? 'na_fila' : 'concluido'), measurements }
  },
  saveSurvey(survey) {
    const actor = requireUser()
    survey = normalizeSurvey(survey)
    checkSurvey(survey, survey.status === statuses[1])
    change(data => {
      if (survey.status === statuses[1] && (!data.ships.some(item => item.id === survey.shipId) || !data.ports.some(item => item.id === survey.portId))) throw new Error('Selecione um navio e porto cadastrados.')
      const index = data.surveys.findIndex(item => item.id === survey.id)
      const professional = data.users.find(item => item.id === survey.responsibleId && eligibleProfessional(item))
      if (survey.responsibleId && !professional) throw new Error('Selecione um responsável com cadastro profissional ativo.')
      const { responsibleSnapshot, ...record } = survey
      survey = { ...record, responsible: professional?.name || '' }
      if (professional) {
        const profile = professionalRecord(professional)
        survey.responsibleSnapshot = survey.status === statuses[1] ? profile : { id: profile.id, name: profile.name, job: profile.job }
      }
      if (survey.status === statuses[1]) {
        survey = { ...survey, status: statuses[2], processingState: 'concluido', demoResult: true,
          measurements: structuredClone(example.measurements),
          document: { consolidation: example.consolidation, demo: true } }
      } else if (survey.status !== statuses[0]) {
        throw new Error('Situação inválida para salvar a vistoria.')
      }
      if (index < 0) data.surveys.unshift(survey)
      else {
        if (data.surveys[index].status !== statuses[0]) throw new Error('Somente rascunhos podem ser editados.')
        data.surveys[index] = survey
      }
      const path = '/vistorias/' + survey.id
      if (survey.demoResult) addNotice(data, actor.id, 'Resultado de referência disponível para ' + survey.id + '.', path)
      else if (index < 0) addNotice(data, actor.id, 'Rascunho criado para ' + survey.id + '.', path)
    })
  },
  saveManual(id, key, value) {
    requireUser()
    change(data => {
      const survey = data.surveys.find(item => item.id === id)
      if (!survey || ![statuses[1], statuses[2]].includes(survey.status) || !/^(arrival|departure):[0-5]$/.test(key) || !within(value, ranges.draft)) throw new Error('Leitura indisponível para edição.')
      survey.manuals[key] = value
    })
  },
  async sign(id, { password, drawing, accepted }) {
    const actor = requireUser()
    if (!accepted || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(drawing || '')) throw new Error('Desenhe a assinatura e marque o aceite.')
    await demo.authenticate(actor.email, password)
    const snapshot = read()
    const original = snapshot.surveys.find(item => item.id === id)
    if (!original || original.status !== statuses[2]) throw new Error('Relatório indisponível para assinatura.')
    const date = new Date().toISOString()
    const shipRecord = snapshot.ships.find(item => item.id === original.shipId)
    const portRecord = snapshot.ports.find(item => item.id === original.portId)
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify({ original, shipRecord, portRecord, date, drawing, actor: actor.id })))
    const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')

    change(data => {
      const survey = data.surveys.find(item => item.id === id)
      if (requireUser().id !== actor.id || JSON.stringify(survey) !== JSON.stringify(original)) throw new Error('A vistoria mudou. Revise o relatório antes de assinar.')
      survey.status = statuses[3]
      survey.signature = {
        name: actor.name,
        job: actor.job,
        date, hash, drawing,
        demo: true,
        shipRecord, portRecord, ship: shipRecord?.name, port: portRecord?.name,
      }
      addNotice(data, actor.id, 'Relatório local assinado para ' + id + '.', '/vistorias/' + id + '/relatorio')
    })
  },
}
