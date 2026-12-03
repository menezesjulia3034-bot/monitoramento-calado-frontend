import { amounts, conditions, declaredAmount, points, totalDeclared } from '../services/domain.js'
import { professionalFacts } from '../services/responsibility.js'
import { measurementFor } from '../services/measurements.js'
import { normalizeSurvey } from './validation.js'

export function inspectionSections(survey, data) {
  const ship = survey.signature?.shipRecord || data.ships.find(item => item.id === survey.shipId)
  const port = survey.signature?.portRecord || data.ports.find(item => item.id === survey.portId)
  return [
    ['Embarcação', [
      ['Navio', survey.signature?.ship || ship?.name], ['IMO', ship?.imo], ['Bandeira', ship?.flag],
      ['Tipo do navio', ship?.type], ['Comprimento (m)', ship?.length], ['Boca (m)', ship?.beam], ['Pontal (m)', ship?.depth],
      ['Marcação do calado', ship?.markings], ['Tabelas hidrostáticas', ship?.hydrostatics?.name],
    ]],
    ['Porto e operação', [
      ['Porto', survey.signature?.port || port?.name], ['Código do porto', port?.code], ['Localização do porto', port?.location],
      ['Local da operação', survey.terminal], ['Operação', survey.operation],
    ]],
    ['Identificação da vistoria', [
      ['Vistoria', survey.id], ...professionalFacts(survey, data.surveyResponsibles), ['Data e hora', survey.date], ['Observações', survey.notes],
    ]],
  ]
}

function generalData(survey, data) {
  const [ship, port, inspection] = inspectionSections(survey, data)
  return [...inspection[1], ...ship[1], ...port[1]]
}

const numeric = value => value == null || value === '' ? undefined : Number(value)

export function conditionData(survey, key) {
  const row = survey[key]
  return [
    ['Ponto de leitura', 'Calado registrado (m)', 'Calado automático (m)', 'Incerteza (m)', 'Leitura manual (m)'],
    ...points.map((point, index) => {
      const result = measurementFor(survey, key, index)
      return [point, numeric(row.drafts[index]), result?.mean, result?.uncertainty, survey.manuals?.[key + ':' + index]]
    }),
    [],
    ['Densidade (kg/m³)', numeric(row.density)],
    ...Object.entries(amounts).map(([field, label]) => [label + ' (t)', numeric(declaredAmount(row, field))]),
    ...row.fuels.filter(tank => tank.type || tank.quantity !== '').map(tank => ['Combustível ' + tank.type + ' (t)', numeric(tank.quantity)]),
    ...(row.ballastTanks || []).map(tank => ['Tanque de lastro ' + tank.type + ' (t)', numeric(tank.quantity)]),
    ['Total declarado (t)', totalDeclared(row)],
  ]
}

function reportData(survey) {
  const totals = survey.document?.consolidation
  return [
    ['Deslocamento (t)', totals?.displacement], ['Carga (t)', totals?.cargo], ['Margem de erro (t)', totals?.uncertainty],
    ['Signatário', survey.signature?.name], ['Data e hora da assinatura', survey.signature?.date],
    ['SHA-256', survey.signature?.hash],
  ]
}

export async function exportWorkbook(survey, data, demo) {
  const { utils, writeFileXLSX } = await import('xlsx')
  const record = normalizeSurvey(survey)
  const workbook = utils.book_new()
  const add = (name, rows, widths) => {
    const sheet = utils.aoa_to_sheet(rows)
    sheet['!cols'] = widths.map(wch => ({ wch }))
    utils.book_append_sheet(workbook, sheet, name)
  }
  add('Vistoria', [['Ambiente', demo ? 'Demonstrativo' : 'Operacional'], ...generalData(record, data)], [28, 55])
  for (const [key, label] of Object.entries(conditions)) add(label, conditionData(record, key), [30, 23, 23, 18, 22])
  if (record.document || record.signature) add('Relatório', reportData(record), [28, 70])
  writeFileXLSX(workbook, record.id + '.xlsx')
}

export async function demoPDF(survey, data) {
  const { renderInspectionPDF } = await import('./inspection-pdf.js')
  const record = normalizeSurvey(survey)
  return renderInspectionPDF({
    record,
    sections: inspectionSections(record, data),
    consolidation: reportData(record).slice(0, 3),
    readings: Object.entries(conditions).map(([key, label]) => ({
      label,
      rows: conditionData(record, key),
      results: points.flatMap((point, index) => {
        const result = measurementFor(record, key, index)
        return result ? [{ point, result }] : []
      }),
    })),
  })
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
