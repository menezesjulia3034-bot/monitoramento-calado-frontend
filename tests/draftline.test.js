import assert from 'node:assert/strict'
import test from 'node:test'
import { emptySurvey, resultAlert, totalDeclared } from '../src/services/domain.js'

function memoryStorage() {
  const values = new Map()
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  }
}

Object.defineProperties(globalThis, {
  localStorage: { value: memoryStorage() },
  sessionStorage: { value: memoryStorage() },
})
const { demo: services } = await import('../src/services/demo.js')
const { api } = await import('../src/services/api.js')
const { hasDocument, measurementFor, processingLabel } = await import('../src/services/measurements.js')
const password = 'Draftline2026'

test('chegada, saída e rascunhos preservam dados independentes', async () => {
  await services.login('medicao@draftline.demo', password)
  const survey = emptySurvey()
  survey.arrival.drafts[0] = '5.31'
  survey.arrival.density = '1.025'
  survey.arrival.ballast = '15'
  survey.arrival.fuels = [{ type: 'Diesel', quantity: '4.5' }, { type: 'Outro', quantity: '0.5' }]
  services.saveSurvey(survey)
  const saved = services.snapshot().surveys.find(record => record.id === survey.id)
  assert.equal(saved.arrival.drafts[0], '5.31')
  assert.equal(saved.departure.drafts[0], '')
  assert.equal(totalDeclared(saved.arrival), 20)
  assert.equal(totalDeclared(saved.departure), 0)
  assert.throws(() => services.updateUser('admin', 'revoke'), /Ação indisponível/)
})

test('fluxo local de aprovação, ativação, revogação e restauração preserva a hierarquia', async () => {
  const account = { email: 'convite@draftline.demo', name: 'Conta de teste', job: 'Vistoriador', identifier: 'QA-100' }
  await services.requestAccess(account)
  await assert.rejects(services.login(account.email, password), /Credenciais inválidas/)
  await services.login('admin@draftline.demo', password)
  const pending = services.snapshot().users.find(user => user.email === account.email)
  assert.equal(pending.status, 'pending')
  assert.throws(() => services.updateUser('super', 'revoke'), /Ação indisponível/)
  services.updateUser(pending.id, 'approve')
  const invitation = services.snapshot().users.find(user => user.id === pending.id)
  assert.equal(invitation.status, 'invited')
  await services.setPassword(invitation.demoToken, 'NovaSenha123')
  await assert.rejects(services.setPassword(invitation.demoToken, 'OutraSenha123'), /inválido ou expirado/)
  assert.throws(() => services.updateUser(pending.id, 'admin'), /situação da conta mudou/)
  services.updateUser(pending.id, 'revoke')
  await assert.rejects(services.login(account.email, 'NovaSenha123'), /Credenciais inválidas/)
  services.updateUser(pending.id, 'restore')
  await services.login(account.email, 'NovaSenha123')
  assert.equal(services.currentUser().role, 'surveyor')
  await services.login('super@draftline.demo', password)
  services.updateUser(pending.id, 'admin')
  await services.login(account.email, 'NovaSenha123')
  assert.equal(services.currentUser().role, 'admin')

  const recovery = await services.recovery(account.email)
  await services.setPassword(recovery, 'SenhaRecuperada123')
  await assert.rejects(services.login(account.email, 'NovaSenha123'), /Credenciais inválidas/)
  await services.login(account.email, 'SenhaRecuperada123')
  assert.equal(services.currentUser().email, account.email)
})

test('limiares de alerta e bloqueio de leitura manual após assinatura', async () => {
  assert.equal(resultAlert({ effective: 10, validPercent: 50 }), '')
  assert.match(resultAlert({ effective: 9, validPercent: 50 }), /60 segundos/)
  assert.match(resultAlert({ effective: 10, validPercent: 49 }), /inconclusiva/)
  assert.equal(resultAlert(null), '')
  await services.login('medicao@draftline.demo', password)
  const id = 'DL-2026-104'
  services.saveManual(id, 'arrival:0', 5.31)
  const drawing = 'data:image/png;base64,iVBORw0KGgo='
  await assert.rejects(services.sign(id, { password, drawing, accepted: false }), /marque o aceite/)
  await assert.rejects(services.sign(id, { password: 'errada', drawing, accepted: true }), /Credenciais inválidas/)
  await services.sign(id, { password, drawing, accepted: true })
  const survey = services.snapshot().surveys.find(item => item.id === id)
  assert.equal(survey.status, 'Assinada')
  assert.match(survey.signature.hash, /^[0-9a-f]{64}$/)
  assert.equal(survey.manuals['arrival:0'], 5.31)
  assert.throws(() => services.saveManual(id, 'arrival:0', 5.45), /indisponível/)
})

test('modo operacional sem Firebase não abre a base demonstrativa', async () => {
  assert.equal(api.configured, false)
  assert.equal(await api.currentUser(), null)
  await assert.rejects(api.login('medicao@draftline.demo', password), /Configure a API/)
  assert.equal(hasDocument({ id: 'DL-2026-104', signature: { demo: true } }, false), false)
})

test('cadastros protegem vínculos e aplicam permissões no serviço', async () => {
  await services.login('medicao@draftline.demo', password)
  await assert.rejects(services.saveCatalog('ports', { name: 'Teste' }), /indisponível/)
  await services.login('admin@draftline.demo', password)
  await services.saveCatalog('ports', { name: 'Porto de teste', code: 'QA100', location: 'Teste' })
  const port = services.snapshot().ports.find(item => item.code === 'QA100')
  await services.saveCatalog('ports', { ...port, name: 'Porto alterado' })
  assert.equal(services.snapshot().ports.find(item => item.id === port.id).name, 'Porto alterado')
  assert.throws(() => services.deleteCatalog('ports', 'port1'), /vinculado/)
  services.deleteCatalog('ports', port.id)
  assert.equal(services.snapshot().ports.some(item => item.id === port.id), false)
})

test('envio demonstrativo exige vistoria completa e disponibiliza contrato de medição', async () => {
  await services.login('medicao@draftline.demo', password)
  const actor = services.currentUser()
  services.updateProfile({ name: 'Profissional de teste', job: actor.job, identifier: actor.identifier })
  const survey = { ...emptySurvey(), status: 'Processando' }
  assert.throws(() => services.saveSurvey(survey), /Preencha navio/)
  Object.assign(survey, { shipId: 'ship1', portId: 'port1', terminal: 'Berço', date: '2026-12-03T13:00', responsibleId: actor.id })
  for (const key of ['arrival', 'departure']) Object.assign(survey[key], { drafts: Array(6).fill('5.31'), density: '1025' })
  services.saveSurvey(survey)
  const processing = services.processing(survey.id)
  assert.equal(processingLabel(processing.estado), 'Concluído')
  const reading = measurementFor(processing, 'arrival', 0)
  assert.equal(reading.mean, 5.31)
  assert.equal(reading.series[0].band.length, 2)
  assert.match(resultAlert(reading), /60 segundos/)
  assert.match(resultAlert(measurementFor(processing, 'departure', 0)), /inconclusiva/)
  assert.equal(measurementFor(processing, 'arrival', 1), null)
  const record = services.snapshot().surveys.find(item => item.id === survey.id)
  assert.ok(hasDocument(record, true))
  assert.equal(hasDocument(record, false), false)
})

test('edição pessoal e administrativa preserva os limites de identidade e acesso', async () => {
  await services.login('medicao@draftline.demo', password)
  const operator = services.currentUser()
  assert.throws(() => services.editUser('admin', { name: 'Outra conta' }), /Ação indisponível/)
  services.updateProfile({ name: 'Pessoa de teste', job: 'Vistoriadora', identifier: operator.identifier, role: 'super', email: 'outro@teste.demo', status: 'revoked' })
  assert.equal(services.currentUser().name, 'Pessoa de teste')
  assert.equal(services.currentUser().role, 'surveyor')
  assert.equal(services.currentUser().email, operator.email)
  assert.equal(services.currentUser().status, 'active')
  services.logout()
  await services.login(operator.email, password)
  assert.equal(services.currentUser().job, 'Vistoriadora')

  await services.login('admin@draftline.demo', password)
  const admin = services.currentUser()
  const changes = { name: 'Medição revisada', job: 'Inspetora', identifier: 'QA-MEDICAO' }
  assert.throws(() => services.editUser('super', changes), /Ação indisponível/)
  assert.throws(() => services.editUser(operator.id, { ...changes, identifier: admin.identifier.toLowerCase() }), /já está cadastrado/)
  services.editUser(operator.id, { ...changes, role: 'admin' })
  const edited = services.snapshot().users.find(user => user.id === operator.id)
  assert.equal(edited.name, changes.name)
  assert.equal(edited.job, changes.job)
  assert.equal(edited.role, 'surveyor')
  services.updateUser(operator.id, 'revoke')
  await assert.rejects(services.login(operator.email, password), /conta sem acesso ativo/)
  services.updateUser(operator.id, 'restore')

  await services.login('super@draftline.demo', password)
  const supervisor = services.currentUser()
  assert.throws(() => services.updateUser(supervisor.id, 'surveyor'), /Ação indisponível/)
  assert.throws(() => services.updateUser(supervisor.id, 'revoke'), /Ação indisponível/)
  services.editUser(admin.id, { ...changes, name: 'Administração revisada', identifier: admin.identifier })
  services.updateUser(operator.id, 'admin')
  services.updateUser(admin.id, 'revoke')
  assert.equal(services.snapshot().users.find(user => user.id === admin.id).status, 'revoked')
  services.updateUser(admin.id, 'restore')
  services.updateUser(operator.id, 'surveyor')
  const restored = services.snapshot().users.find(user => user.id === admin.id)
  assert.equal(restored.status, 'active')
  assert.equal(restored.name, 'Administração revisada')

  await services.requestAccess({ name: 'Pedido recusado', job: 'Inspetor', identifier: 'QA-RECUSA', email: 'recusa@draftline.demo' })
  const pending = services.snapshot().users.find(user => user.identifier === 'QA-RECUSA')
  services.updateUser(pending.id, 'refuse')
  assert.equal(services.snapshot().users.find(user => user.id === pending.id).status, 'refused')
  await assert.rejects(services.login(pending.email, password), /conta sem acesso ativo/)
})

test('associação explícita congela nome e cargo e não atribui registro sem vínculo', async () => {
  const { professionalFacts, surveyProfessional } = await import('../src/services/responsibility.js')
  const { inspectionSections } = await import('../src/utils/documents.js')
  await services.login('super@draftline.demo', password)
  const professional = services.snapshot().users.find(item => item.id === 'operator')
  services.editUser(professional.id, { name: 'Profissional do ensaio', job: 'Vistoriador de ensaio', identifier: professional.identifier })
  const survey = { ...emptySurvey(), status: 'Processando', shipId: 'ship1', portId: 'port1', terminal: 'Berço', date: '2026-12-03T13:00' }
  for (const key of ['arrival', 'departure']) Object.assign(survey[key], { drafts: Array(6).fill('5.31'), density: '1025' })
  assert.throws(() => services.saveSurvey(survey), /responsável/)
  assert.throws(() => services.saveSurvey({ ...survey, responsibleId: 'inexistente' }), /cadastro profissional ativo/)
  services.saveSurvey({ ...survey, responsibleId: professional.id, responsibleSnapshot: { id: professional.id, name: 'Outro nome', job: 'Outro cargo' } })
  services.editUser(professional.id, { name: 'Nome atualizado', job: 'Cargo atualizado', identifier: professional.identifier })
  const workspace = services.snapshot()
  const stored = workspace.surveys.find(item => item.id === survey.id)
  assert.equal(stored.responsibleSnapshot.id, professional.id)
  assert.equal(surveyProfessional(stored, workspace.surveyResponsibles).job, 'Vistoriador de ensaio')
  assert.equal(surveyProfessional(stored).name, 'Profissional do ensaio')
  assert.deepEqual(inspectionSections(stored, workspace)[2][1].slice(1, 3), [
    ['Responsável pela vistoria', 'Profissional do ensaio'], ['Cargo do responsável', 'Vistoriador de ensaio'],
  ])
  assert.equal(surveyProfessional({ responsible: 'Medição' }, workspace.surveyResponsibles), null)
  assert.deepEqual(professionalFacts({ responsibleId: 'x', responsibleSnapshot: { id: 'x', name: 'Profissional sem cargo' } }), [
    ['Responsável pela vistoria', 'Profissional sem cargo'], ['Cargo do responsável', 'Cargo não informado'],
  ])
})

test('entrada administrativa usa o perfil existente e respeita a persistência escolhida', async () => {
  const key = 'draftline.demo.session'
  services.logout()
  await assert.rejects(services.login('medicao@draftline.demo', password, { administrative: true }), /reservado a administradores/)
  assert.equal(services.currentUser(), null)
  await services.login('medicao@draftline.demo', password, { remember: false })
  assert.equal(services.currentUser().role, 'surveyor')
  assert.equal(localStorage.getItem(key), null)
  assert.equal(sessionStorage.getItem(key), 'operator')
  services.logout()
  await services.login('admin@draftline.demo', password, { administrative: true })
  assert.equal(services.currentUser().role, 'admin')
  assert.equal(localStorage.getItem(key), 'admin')
  assert.equal(sessionStorage.getItem(key), null)
  services.logout()
  await services.login('super@draftline.demo', password, { administrative: true, remember: false })
  assert.equal(services.currentUser().role, 'super')
  assert.equal(sessionStorage.getItem(key), 'super')
  services.logout()
})
