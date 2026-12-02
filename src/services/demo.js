import { makeId, canManage, emptySurvey, statuses } from './domain.js'

const users = [
  { id: 'super', name: 'Camila Martins', email: 'super@draftline.demo', role: 'super', job: 'Coordenação marítima', identifier: 'DL-001', status: 'active' },
  { id: 'admin', name: 'Rafael Lima', email: 'admin@draftline.demo', role: 'admin', job: 'Analista de operações', identifier: 'DL-002', status: 'active' },
  { id: 'operator', name: 'Mariana Costa', email: 'medicao@draftline.demo', role: 'surveyor', job: 'Vistoriadora naval', identifier: 'DL-003', status: 'active' },
  { id: 'pending', name: 'João Nascimento', email: 'joao@draftline.demo', role: 'surveyor', job: 'Vistoriador', identifier: 'DL-004', status: 'pending', requestedAt: '2026-12-02' },
]

function startingData() {
  const ships = [
    { id: 'ship1', name: 'Atlântico Sul', imo: '9385217', flag: 'Brasil' },
    { id: 'ship2', name: 'Ocean Meridian', imo: '9723815', flag: 'Panamá' },
    { id: 'ship3', name: 'Costa Marítima', imo: '9654923', flag: 'Brasil' },
  ]
  const ports = [
    { id: 'port1', name: 'Porto do Pecém', code: 'BRPEC', location: 'São Gonçalo do Amarante, CE' },
    { id: 'port2', name: 'Porto de Santos', code: 'BRSSZ', location: 'Santos, SP' },
    { id: 'port3', name: 'Porto do Mucuripe', code: 'BRFOR', location: 'Fortaleza, CE' },
  ]
  const surveys = [statuses[2], statuses[1], statuses[0], statuses[3]].map((status, index) => ({
    ...emptySurvey(users[2]), id: 'DL-2026-' + (104 - index), date: '2026-12-0' + (2 - Math.floor(index / 2)) + 'T09:30',
    shipId: ships[index % 3].id, portId: ports[index % 3].id, terminal: 'Berço 1', operation: 'Carregamento',
    status,
    signature: index === 3 ? {
      name: 'Mariana Costa', date: '2026-12-01T09:30:00', demo: true,
      ship: ships[index % 3].name, port: ports[index % 3].name,
    } : null,
  }))
  return { users, ships, ports, surveys, notices: [] }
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
if (!localStorage.getItem(dataKey)) localStorage.setItem(dataKey, JSON.stringify(startingData()))

function read() {
  return JSON.parse(localStorage.getItem(dataKey))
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
  const user = read().users.find(item => item.id === sessionStorage.getItem(sessionKey) && item.status === 'active')
  if (!user) throw new Error('Entre com uma conta ativa para continuar.')
  return user
}

export const demo = {
  mode: 'demo',
  currentUser() {
    const user = read().users.find(item => item.id === sessionStorage.getItem(sessionKey) && item.status === 'active')
    return user ? publicUser(user) : null
  },
  async login(email, password) {
    const user = read().users.find(item => item.email === email.trim().toLowerCase())
    const matches = user?.passwordHash
      ? await derivePassword(password, user.passwordSalt) === user.passwordHash
      : password === (user?.demoPassword || demoPassword)
    if (!user || user.status !== 'active' || !matches) {
      throw new Error('Credenciais inválidas ou conta sem acesso ativo.')
    }
    sessionStorage.setItem(sessionKey, user.id)
  },
  logout() {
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
    const { users: records, notices, ...data } = read()
    return {
      ...data,
      users: actor.role === 'surveyor' ? [] : records.map(user => ({
        ...publicUser(user),
        demoToken: user.status === 'invited' && canManage(actor, user) ? user.demoToken : undefined,
      })),
      notices: notices.filter(item => item.userId === actor.id),
    }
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
  saveCatalog(kind, values) {
    if (requireUser().role === 'surveyor' || !['ships', 'ports'].includes(kind)) throw new Error('Ação indisponível.')
    change(data => {
      const records = data[kind]
      const key = kind === 'ships' ? 'imo' : 'code'
      if (records.some(item => item.id !== values.id && item[key].toLowerCase() === values[key].toLowerCase())) throw new Error('Esse identificador já está cadastrado.')
      const index = records.findIndex(item => item.id === values.id)
      if (index < 0) records.push({ ...values, id: makeId() })
      else records[index] = values
    })
  },
  saveSurvey(survey) {
    const actor = requireUser()
    change(data => {
      const index = data.surveys.findIndex(item => item.id === survey.id)
      if (index < 0) data.surveys.unshift(survey)
      else {
        if (data.surveys[index].status !== statuses[0]) throw new Error('Somente rascunhos podem ser editados.')
        data.surveys[index] = survey
      }
      const path = '/vistorias/' + survey.id
      if (survey.status === statuses[1]) addNotice(data, actor.id, survey.id + ' foi encaminhada para processamento local.', path)
      else if (index < 0) addNotice(data, actor.id, 'Rascunho criado para ' + survey.id + '.', path)
    })
  },
  saveManual(id, key, value) {
    requireUser()
    change(data => {
      const survey = data.surveys.find(item => item.id === id)
      if (!survey || ![statuses[1], statuses[2]].includes(survey.status) || !Number.isFinite(value) || value < 0) throw new Error('Leitura indisponível para edição.')
      survey.manuals[key] = value
    })
  },
  sign(id, name) {
    const actor = requireUser()
    change(data => {
      const survey = data.surveys.find(item => item.id === id)
      if (!survey || survey.status !== statuses[2] || name.trim() !== actor.name) throw new Error('Digite o nome exibido no perfil para confirmar a assinatura local.')
      survey.status = statuses[3]
      survey.signature = {
        name: actor.name,
        date: new Date().toISOString(),
        demo: true,
        ship: data.ships.find(item => item.id === survey.shipId)?.name,
        port: data.ports.find(item => item.id === survey.portId)?.name,
      }
      addNotice(data, actor.id, 'Relatório local assinado para ' + id + '.', '/vistorias/' + id + '/relatorio')
    })
  },
}
