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
const { services } = await import('../src/services/index.js')
const password = 'Draftline2026'

test('chegada, saída e rascunhos preservam dados independentes', async () => {
  await services.login('medicao@draftline.demo', password)
  const survey = emptySurvey(services.currentUser())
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
  assert.throws(() => services.sign(id, 'Outra pessoa'), /nome exibido/)
  services.sign(id, 'Mariana Costa')
  const survey = services.snapshot().surveys.find(item => item.id === id)
  assert.equal(survey.status, 'Assinada')
  assert.equal(survey.manuals['arrival:0'], 5.31)
  assert.throws(() => services.saveManual(id, 'arrival:0', 5.45), /indisponível/)
})
