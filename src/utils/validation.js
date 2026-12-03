import { amounts, conditions, declaredAmount } from '../services/domain.js'

export const shipFields = {
  name: 'Nome', imo: 'IMO', flag: 'Bandeira', type: 'Tipo',
  length: 'Comprimento (m)', beam: 'Boca (m)', depth: 'Pontal (m)', markings: 'Dados de marcação do calado',
}
export const portFields = { name: 'Nome', code: 'Código', location: 'Localização' }
export const dimensions = ['length', 'beam', 'depth']
export const ranges = { draft: [0, 35], density: [950, 1100], quantity: [0, 1000000] }
export const within = (value, [min, max]) => String(value ?? '').trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max

export function catalogRule(key) {
  if (dimensions.includes(key)) return value => within(value, [0.01, 600]) || 'Informe uma dimensão entre 0,01 e 600 m.'
  if (key === 'imo') return value => /^\d{7}$/.test(value.trim()) || 'Informe os sete dígitos do IMO.'
  return value => Boolean(value.trim()) || 'Preencha este campo.'
}

export function checkSurvey(survey, final) {
  if (final && ['shipId', 'portId', 'responsibleId', 'date', 'terminal'].some(key => !String(survey[key] ?? '').trim())) {
    throw new Error('Preencha navio, porto, responsável, data e local nos dados gerais.')
  }
  for (const [key, label] of Object.entries(conditions)) {
    const row = survey[key]
    if (row.drafts.length !== 6 || row.drafts.some(value => (final || value !== '') && !within(value, ranges.draft))) throw new Error(label + ' — informe os seis calados entre 0 e 35 m.')
    if ((final || row.density !== '') && !within(row.density, ranges.density)) throw new Error(label + ' — informe a densidade entre 950 e 1100 kg/m³.')
    const quantities = [...Object.keys(amounts).map(field => declaredAmount(row, field)), ...row.fuels.map(tank => tank.quantity), ...(row.ballastTanks || []).map(tank => tank.quantity)]
    if (quantities.some(value => value != null && value !== '' && !within(value, ranges.quantity))) throw new Error(label + ' — verifique as quantidades em toneladas.')
  }
}

export function normalizeSurvey(survey) {
  const reading = row => ({
    ...row,
    density: row.density !== '' && Number(row.density) > 0 && Number(row.density) < 2 ? String(Number(row.density) * 1000) : row.density,
  })
  return { ...survey, arrival: reading(survey.arrival), departure: reading(survey.departure) }
}

export const profileFields = { name: 'Nome completo', job: 'Cargo profissional', identifier: 'Identificador' }

export function profileDetails(values) {
  return Object.fromEntries(Object.entries(profileFields).map(([key, label]) => {
    const value = typeof values[key] === 'string' ? values[key].trim() : ''
    if (!value || value.length > 120) throw new Error('Confira o campo ' + label.toLowerCase() + '.')
    return [key, value]
  }))
}
