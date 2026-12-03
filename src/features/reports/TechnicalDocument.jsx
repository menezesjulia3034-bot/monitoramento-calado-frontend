import React, { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Badge, Brand, Field, Loading, Select, Table } from '../../components/ui.jsx'
import { conditions, points, resultAlert } from '../../services/domain.js'
import { missingJob, professionalFacts } from '../../services/responsibility.js'
import { measurementFor } from '../../services/measurements.js'
import { conditionData, inspectionSections } from '../../utils/documents.js'
import { normalizeSurvey } from '../../utils/validation.js'
import { surveyNames } from '../surveys/Surveys.jsx'

const Charts = lazy(() => import('../results/MeasurementCharts.jsx').then(module => ({ default: module.MeasurementCharts })))
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const format = value => value == null || value === '' ? '—' : typeof value === 'number' ? number.format(value) : value

function formatDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? format(value) : dateTime.format(date)
}

function Facts({ rows, className = '' }) {
  return <dl className={'technical-facts ' + className}>{rows.map(([label, value], index) => <div key={label + index}><dt>{label}</dt><dd>{format(value)}</dd></div>)}</dl>
}

export function TechnicalDocument({ data, survey, demo }) {
  const record = normalizeSurvey(survey)
  const names = surveyNames(data, record)
  const totals = record.document?.consolidation
  return <article className="technical-document">
    <header className="technical-masthead">
      <div className="technical-brand"><Brand /><span className="reference">{record.document?.id || record.id}</span></div>
      <h1>Relatório de vistoria de calado</h1>
      <div className="technical-subtitle"><p>{names.ship} <span aria-hidden="true">·</span> {names.port}</p><Badge>{record.signature?.demo ? 'Assinatura local' : record.status}</Badge></div>
    </header>
    <section className="technical-section" id="identificacao">
      <h2>Identificação da operação</h2>
      <div className="technical-groups">{inspectionSections(record, data).map(([label, rows]) => <div key={label}><h3>{label}</h3>
        <Facts rows={rows.map(([name, value]) => [name, name === 'Data e hora' && value ? formatDate(value) : value])} />
      </div>)}</div>
    </section>
    <section className="technical-section technical-consolidation" id="consolidacao">
      <h2>{demo ? 'Consolidação de referência' : 'Consolidação'}</h2>
      <Facts rows={[['Deslocamento (t)', totals?.displacement], ['Carga (t)', totals?.cargo], ['Margem de erro (t)', totals?.uncertainty]]} />
    </section>
    <section className="technical-section" id="medicoes">
      <h2>Condições e medições</h2>
      {Object.entries(conditions).map(([key, label]) => <Condition key={key} survey={record} phase={key} title={label} demo={demo} />)}
    </section>
    <section className="technical-section" id="assinatura">
      <h2>Responsabilidade e assinatura</h2>
      <Facts rows={[...professionalFacts(record), ['Signatário', record.signature?.name], ...(record.signature ? [['Cargo do signatário', record.signature.job || missingJob]] : []), ['Data da assinatura', record.signature?.date && formatDate(record.signature.date)], ['SHA-256', record.signature?.hash]]} />
      {record.signature?.demo && <p className="technical-note">Assinatura registrada localmente.</p>}
      {record.signature?.drawing && <img className="signature-image" src={record.signature.drawing} alt="Assinatura desenhada" />}
    </section>
    <footer className="technical-footer"><span>DRAFTLINE · Vessel Draft Monitoring</span><span>{record.id}</span></footer>
  </article>
}

function Condition({ survey, phase, title, demo }) {
  const rows = conditionData(survey, phase)
  const available = points.flatMap((point, index) => {
    const measurement = measurementFor(survey, phase, index)
    return measurement ? [{ point, index, measurement }] : []
  })
  return <div className="technical-condition" id={phase}>
    <h3>{title}</h3>
    <Table headings={['Ponto de leitura', 'Registrado (m)', demo ? 'Referência (m)' : 'Automático (m)', 'U (m)', 'Manual (m)']}>
      {rows.slice(1, points.length + 1).map(([point, ...values]) => <tr key={point}><th scope="row">{point}</th>{values.map((value, index) => <td key={index}>{format(value)}</td>)}</tr>)}
    </Table>
    <h4>Densidade e quantidades a bordo</h4>
    <Facts rows={rows.slice(points.length + 2)} />
    {available.length > 0 && <PointResults key={survey.id + phase} results={available} surveyId={survey.id} phase={phase} />}
  </div>
}

function PointResults({ results, surveyId, phase }) {
  const [selected, setSelected] = useState('')
  const { point, index, measurement } = results.find(result => String(result.index) === selected) || results[0]
  const statistics = [
    ['Fator k', measurement.coverageFactor], ['Frames (N)', measurement.frames], ['Frames efetivos (N_ef)', measurement.effective],
    ['Janela (s)', measurement.windowSeconds], ['Quadros por segundo', measurement.frameRate], ['Frames válidos (%)', measurement.validPercent],
    ['Confiança (%)', measurement.confidence], ['Beaufort', measurement.sea], ['Modelo', measurement.version],
    ['Modo de execução', measurement.execution], ['SHA-256 do vídeo', measurement.hash],
  ]
  return <div className="technical-results">
    <div className="section-heading"><h4>Resultados · {point}</h4><div className="actions print-hide">
      {results.length > 1 && <Field label="Ponto com resultado"><Select value={String(index)} onChange={event => setSelected(event.target.value)}>
        {results.map(result => <option value={result.index} key={result.index}>{result.point}</option>)}
      </Select></Field>}
      <Link className="text-button" to={`/vistorias/${surveyId}/resultado/${phase}/${index}`}>Abrir medição</Link>
    </div></div>
    <Alert type="warning">{resultAlert(measurement)}</Alert>
    <Facts rows={statistics} />
    {(measurement.series?.length > 0 || measurement.histogram?.length > 0) && <Suspense fallback={<Loading />}><Charts result={measurement} /></Suspense>}
  </div>
}
