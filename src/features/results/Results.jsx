import React, { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MeasurementCharts } from './MeasurementCharts.jsx'
import { ChartNoAxesCombined } from 'lucide-react'
import { Alert, Badge, Field, Heading } from '../../components/ui.jsx'
import { conditions, points, resultAlert, statuses } from '../../services/domain.js'
import { services } from '../../services/index.js'
import { useProcessing } from '../../hooks/useProcessing.js'
import { measurementFor, processingLabel } from '../../services/measurements.js'
import { MissingSurvey } from '../surveys/Surveys.jsx'

const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })
const units = (value, unit = '') => value == null ? '—' : number.format(value) + unit
const metadata = [
  ['Fator de abrangência', 'coverageFactor', ''], ['Frames amostrados (N)', 'frames', ''], ['Tamanho efetivo (N_ef)', 'effective', ''],
  ['Janela', 'windowSeconds', ' s'], ['Taxa de quadros', 'frameRate', ' Hz'], ['Frames válidos', 'validPercent', '%'], ['Nível de confiança', 'confidence', '%'],
  ['Estado do mar (Beaufort)', 'sea', ''], ['Modelo', 'version'], ['Modo de execução', 'execution'], ['Hash do vídeo (SHA-256)', 'hash'],
]

export function Result({ data, refresh }) {
  const { id, condition, index } = useParams()
  const survey = data.surveys.find(item => item.id === id)
  const point = Number(index)
  if (!survey || survey.status === statuses[0] || !Object.hasOwn(conditions, condition) || !points[point]) return <MissingSurvey />
  return <Reading key={id + condition + index} survey={survey} condition={condition} point={point} refresh={refresh} />
}

function Reading({ survey, condition, point, refresh }) {
  const processing = useProcessing(survey.id, refresh)
  const result = measurementFor(processing.data || survey, condition, point)
  const key = condition + ':' + point
  const [manual, setManual] = useState(survey.manuals?.[key] ?? '')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const locked = survey.status === statuses[3]
  const back = '/vistorias/' + survey.id
  const route = (phase, reading) => back + '/resultado/' + phase + '/' + reading
  const next = point < 5 ? route(condition, point + 1) : condition === 'arrival' ? route('departure', 0) : null
  const displayStatus = result?.validPercent < 50 ? 'Inconclusivo' : processingLabel(result?.state || processing.data?.estado)
  async function save(event) {
    event.preventDefault()
    try {
      await services.saveManual(survey.id, key, Number(manual))
      refresh()
      setSaved(true)
      setError('')
    } catch (failure) { setError(failure.message); setSaved(false) }
  }
  return <div className="results-page">
    <Heading icon={ChartNoAxesCombined} title={'Resultado · ' + points[point]} description={conditions[condition] + ' · ' + survey.id}><Badge>{displayStatus}</Badge></Heading>
    <Alert type="error">{processing.error}</Alert>
    {!result && <Alert>Sem dados do módulo de processamento. Os indicadores e gráficos serão exibidos quando houver uma medição automática disponível.</Alert>}
    <Alert type="warning">{resultAlert(result)}</Alert>
    <section className="panel measurement-panel">
      <div className="measurement-hero"><div><h2>{services.mode === 'demo' && result ? 'Leitura de referência' : 'Medição automática'}</h2><p>{conditions[condition]} · {points[point]}</p></div>
        <dl><div><dt>Calado médio</dt><dd>{units(result?.mean, ' m')}</dd></div><div><dt>Incerteza expandida (U)</dt><dd>{result?.uncertainty == null ? '—' : '± ' + units(result.uncertainty, ' m')}</dd></div></dl>
      </div>
      <dl className="quality-grid">{[['Frames amostrados (N)', 'frames', ''], ['Tamanho efetivo (N_ef)', 'effective', ''], ['Frames válidos', 'validPercent', '%']].map(([label, key, unit]) =>
        <div key={key}><dt>{label}</dt><dd>{units(result?.[key], unit)}</dd></div>)}</dl>
      <h2>Parâmetros da medição</h2>
      <dl className="facts parameters">{metadata.filter(([, key]) => !['frames', 'effective', 'validPercent'].includes(key)).map(([label, key, unit]) => <div key={key}><dt>{label}</dt><dd>{unit !== undefined ? units(result?.[key], unit) : result?.[key] ?? '—'}</dd></div>)}</dl>
    </section>
    <MeasurementCharts result={result} />
    <section className="panel manual-panel"><h2>Leitura manual do vistoriador</h2><Alert type="error">{error}</Alert><Alert type="success">{saved ? 'Leitura manual salva.' : ''}</Alert>
      <form className="manual-form" onSubmit={save}><Field label="Calado manual (m)"><input value={manual} required type="number" min="0" max="35" step="0.001" inputMode="decimal" readOnly={locked} onChange={event => { setManual(event.target.value); setSaved(false) }} /></Field>
      <p className="comparison">Diferença para a {services.mode === 'demo' ? 'referência' : 'automática'} <strong>{manual !== '' && result?.mean != null ? units(Number(manual) - result.mean, ' m') : '—'}</strong></p>
      {!locked && <button className="secondary">Salvar leitura manual</button>}</form>
    </section>
    <div className="page-actions"><Link className="secondary" to={back}>Voltar à vistoria</Link>{next && <Link className="primary" to={next}>Próximo ponto de leitura</Link>}</div>
  </div>
}
