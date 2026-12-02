import React, { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartNoAxesCombined, Download, FileText } from 'lucide-react'
import { Alert, Badge, Empty, Field, Heading, Select, Table } from '../ui.jsx'
import { conditions, points, resultAlert, statuses } from '../services/domain.js'
import { services } from '../services/index.js'
import { measurementFor } from '../services/measurements.js'
import { MissingSurvey, Review } from './surveys.jsx'

const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })
const units = (value, unit = '') => value == null ? '—' : number.format(value) + unit
const metadata = [
  ['Fator de abrangência', 'coverageFactor', ''], ['Frames amostrados (N)', 'frames', ''], ['Tamanho efetivo (N_ef)', 'effective', ''],
  ['Janela', 'windowSeconds', ' s'], ['Taxa de quadros', 'frameRate', ' Hz'], ['Frames válidos', 'validPercent', '%'], ['Nível de confiança', 'confidence', '%'],
  ['Modelo', 'version'], ['Modo de execução', 'execution'], ['Hash do vídeo (SHA-256)', 'hash'],
]

export function Result({ data, refresh }) {
  const { id, condition, index } = useParams()
  const survey = data.surveys.find(item => item.id === id)
  const point = Number(index)
  if (!survey || survey.status === statuses[0] || !Object.hasOwn(conditions, condition) || !points[point]) return <MissingSurvey />
  return <Reading key={id + condition + index} survey={survey} condition={condition} point={point} refresh={refresh} />
}

function Reading({ survey, condition, point, refresh }) {
  const result = measurementFor(survey, condition, point)
  const key = condition + ':' + point
  const [manual, setManual] = useState(survey.manuals[key] ?? '')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const locked = survey.status === statuses[3]
  const back = '/vistorias/' + survey.id
  const route = (phase, reading) => back + '/resultado/' + phase + '/' + reading
  const next = point < 5 ? route(condition, point + 1) : condition === 'arrival' ? route('departure', 0) : null
  const displayStatus = result ? result.validPercent < 50 ? 'Inconclusivo' : 'Concluído' : survey.status === statuses[1] ? 'Processando' : 'Sem medição automática'
  async function save(event) {
    event.preventDefault()
    try {
      await services.saveManual(survey.id, key, Number(manual))
      refresh()
      setSaved(true)
      setError('')
    } catch (failure) { setError(failure.message); setSaved(false) }
  }
  return <>
    <Heading icon={ChartNoAxesCombined} title={'Resultado · ' + points[point]} description={conditions[condition] + ' · ' + survey.id}><Badge>{displayStatus}</Badge></Heading>
    {!result && <Alert>Sem dados do módulo de processamento. Os indicadores e gráficos serão exibidos quando houver uma medição automática disponível.</Alert>}
    <Alert type="warning">{resultAlert(result)}</Alert>
    <section className="panel measurement-panel"><div className="measurement-hero"><ChartNoAxesCombined size={23} aria-hidden="true" /><div><div>Calado médio ± margem de erro (U)</div><div className="measurement">{result ? units(result.mean, ' m') + ' ± ' + units(result.uncertainty, ' m') : '—'}</div></div></div>
      <dl className="facts">{metadata.map(([label, key, unit]) => <div key={key}><dt>{label}</dt><dd>{unit !== undefined ? units(result?.[key], unit) : result?.[key] ?? '—'}</dd></div>)}</dl>
    </section>
    <div className="chart-grid"><section className="panel"><h2>Leituras por frame</h2>{result?.series?.length ? <div className="chart"><ResponsiveContainer width="100%" height="100%" minWidth={0}><ComposedChart data={result.series}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="time" minTickGap={22} unit=" s" /><YAxis width={48} unit=" m" /><Tooltip /><Area dataKey="band" name="Faixa de incerteza" stroke="none" fill="#DCE5EF" /><Line dataKey="draft" name="Calado" stroke="#244C80" dot={false} /></ComposedChart></ResponsiveContainer></div> : <Empty>Série temporal indisponível.</Empty>}</section>
    <section className="panel"><h2>Distribuição</h2>{result?.histogram?.length ? <div className="chart"><ResponsiveContainer width="100%" height="100%" minWidth={0}><BarChart data={result.histogram}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="bin" minTickGap={22} /><YAxis width={38} /><Tooltip /><Bar dataKey="count" name="Frequência" fill="#3985D8" /></BarChart></ResponsiveContainer></div> : <Empty>Histograma indisponível.</Empty>}</section></div>
    <section className="panel"><h2>Leitura manual do vistoriador</h2><Alert type="error">{error}</Alert><Alert type="success">{saved ? 'Leitura manual salva.' : ''}</Alert>
      <form className="manual-form" onSubmit={save}><Field label="Calado manual (m)"><input value={manual} required type="number" min="0" step="0.001" inputMode="decimal" readOnly={locked} onChange={event => { setManual(event.target.value); setSaved(false) }} /></Field>
      <p>Diferença para a automática <strong>{manual !== '' && result?.mean != null ? units(Number(manual) - result.mean, ' m') : '—'}</strong></p>
      {!locked && <button className="secondary">Salvar leitura manual</button>}</form>
    </section>
    <div className="page-actions"><Link className="secondary" to={back}>Voltar à vistoria</Link>{next && <Link className="primary" to={next}>Próximo ponto de leitura</Link>}</div>
  </>
}

function csvCell(value) {
  const raw = String(value ?? '')
  const safe = /^[\s\uFEFF]*[=+@-]/.test(raw) || /^[\t\r\n]/.test(raw) ? "'" + raw : raw
  return '"' + safe.replaceAll('"', '""') + '"'
}

function download(survey) {
  const lines = [['Vistoria', 'Condição', 'Ponto de leitura', 'Calado registrado (m)', 'Leitura automática (m)', 'Leitura manual (m)']]
  for (const [key, label] of Object.entries(conditions)) {
    for (const [index, point] of points.entries()) {
      lines.push([survey.id, label, point, survey[key].drafts[index], measurementFor(survey, key, index)?.mean, survey.manuals[key + ':' + index]])
    }
  }
  const file = new Blob(['\uFEFF', lines.map(line => line.map(csvCell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(file)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = survey.id + '.csv'
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 3000)
}

export function Report({ data, user, refresh }) {
  const { id } = useParams()
  const survey = data.surveys.find(item => item.id === id)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  if (!survey || ![statuses[2], statuses[3]].includes(survey.status)) return <MissingSurvey />
  async function sign(event) {
    event.preventDefault()
    try { await services.sign(id, name); refresh(); setError('') }
    catch (failure) { setError(failure.message) }
  }
  return <div className="report">
    <Heading icon={FileText} title="Relatório de vistoria" description={id}><Badge>{survey.status}</Badge></Heading>
    <Alert>Relatório demonstrativo. Medições ausentes ficam em branco e a confirmação local não emite assinatura externa.</Alert>
    <div className="actions print-hide"><Link className="secondary" to="/relatorios">Todos os relatórios</Link><Link className="secondary" to={'/vistorias/' + id}>Voltar à vistoria</Link><button className="secondary" onClick={() => window.print()}><FileText size={18} /> Imprimir / salvar PDF</button><button className="secondary" onClick={() => download(survey)}><Download size={18} /> Exportar leituras (CSV)</button></div>
    <Review survey={survey} data={data} />
    {Object.entries(conditions).map(([condition, label]) => <section className="panel" key={condition}><h2>Leituras · {label}</h2><Table headings={['Ponto', 'Automática (m)', 'Manual (m)']}>{points.map((point, index) => <tr key={point}><td>{point}</td><td>{units(measurementFor(survey, condition, index)?.mean)}</td><td>{units(survey.manuals[condition + ':' + index])}</td></tr>)}</Table></section>)}
    <section className="panel"><h2>Assinatura</h2>
      {survey.signature ? <p>Confirmado localmente por <strong>{survey.signature.name}</strong> em {new Date(survey.signature.date).toLocaleString('pt-BR')}.</p> :
        <form onSubmit={sign} className="stack print-hide"><Alert type="error">{error}</Alert><p>Para confirmar no ambiente demonstrativo, digite seu nome de perfil: <strong>{user.name}</strong>.</p><Field label="Nome do signatário"><input value={name} onChange={event => setName(event.target.value)} required /></Field><button className="primary">Assinar no modo demonstrativo</button></form>}
    </section>
  </div>
}
