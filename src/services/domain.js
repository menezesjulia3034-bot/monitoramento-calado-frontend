export const roles = {
  super: 'Superadministrador',
  admin: 'Administrador',
  surveyor: 'Responsável pela medição',
}

export const statuses = ['Rascunho', 'Processando', 'Aguardando assinatura', 'Assinada']
export const conditions = { arrival: 'Chegada', departure: 'Saída' }
export const points = ['Proa, bombordo', 'Proa, boreste', 'Meia-nau, bombordo', 'Meia-nau, boreste', 'Popa, bombordo', 'Popa, boreste']
export const amounts = { ballast: 'Lastro', water: 'Água doce', supplies: 'Provisões', constant: 'Constante', cargo: 'Carga' }

export function makeId() {
  if (crypto.randomUUID) return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('')
}

export function emptySurvey(user) {
  const condition = () => ({ drafts: Array(6).fill(''), density: '', fuels: [{ type: '', quantity: '' }], ...Object.fromEntries(Object.keys(amounts).map(key => [key, ''])) })
  return {
    id: 'DL-' + makeId().slice(0, 8).toUpperCase(),
    shipId: '', portId: '', responsible: user.name, terminal: '', operation: '', notes: '',
    date: '', status: statuses[0], arrival: condition(), departure: condition(), manuals: {},
  }
}

// Provisional demonstration rule. Production must use the approved inventory formula.
export function totalDeclared(condition) {
  const values = [...Object.keys(amounts).map(key => condition[key]), ...condition.fuels.map(fuel => fuel.quantity)]
  return values.reduce((total, value) => total + (Number(value) || 0), 0)
}

export function canManage(actor, target) {
  return actor.status === 'active' && actor.id !== target.id && target.role !== 'super'
    && (actor.role === 'super' || (actor.role === 'admin' && target.role === 'surveyor'))
}

export function resultAlert(result) {
  if (!result) return ''
  const alerts = []
  if (result.validPercent < 50) alerts.push('Medição inconclusiva. Menos da metade dos frames são válidos.')
  if (result.effective < 10) alerts.push('Tamanho efetivo inferior a 10. Repita a gravação com 60 segundos.')
  return alerts.join(' ')
}

export function dateLabel(value) {
  if (!value) return '—'
  const date = new Date(value.length === 10 ? value + 'T00:00:00' : value)
  return Number.isNaN(date.valueOf()) ? '—' : date.toLocaleDateString('pt-BR')
}
