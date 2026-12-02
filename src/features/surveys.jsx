import React, { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ClipboardList, Plus, Search, SlidersHorizontal, Video } from 'lucide-react'
import { Alert, Badge, Empty, Field, Heading, Select, Table } from '../ui.jsx'
import { amounts, conditions, dateLabel, emptySurvey, points, statuses, totalDeclared } from '../services/domain.js'
import { services } from '../services/index.js'
import { mediaFor } from '../services/media.js'

export function surveyNames(data, survey) {
  return {
    ship: survey.signature?.ship ?? data.ships.find(item => item.id === survey.shipId)?.name ?? '—',
    port: survey.signature?.port ?? data.ports.find(item => item.id === survey.portId)?.name ?? '—',
  }
}

export function Surveys({ data, error }) {
  const [params, setParams] = useSearchParams()
  const query = params.get('busca') || ''
  const port = params.get('porto') || ''
  const status = params.get('situacao') || ''
  const [page, setPage] = useState(1)
  const count = 8
  const rows = data.surveys.filter(item => {
    const matchesStatus = status === 'pendentes' ? [statuses[0], statuses[2]].includes(item.status) : !status || item.status === status
    return (!port || item.portId === port) && matchesStatus
      && [item.id, surveyNames(data, item).ship, item.responsible].some(value => value.toLowerCase().includes(query.trim().toLowerCase()))
  })
  const pages = Math.max(1, Math.ceil(rows.length / count))
  const current = Math.min(pages, page)
  const start = (current - 1) * count
  const filter = key => event => {
    const next = new URLSearchParams(params)
    if (event.target.value) next.set(key, event.target.value)
    else next.delete(key)
    setParams(next, { replace: true })
    setPage(1)
  }
  function clearFilters() { setParams({}, { replace: true }); setPage(1) }
  return <>
    <Heading icon={ClipboardList} title="Vistorias" description="Gerencie e acompanhe as vistorias realizadas."><Link className="primary" to="/vistorias/nova"><Plus size={20} /> Nova vistoria</Link></Heading>
    <Alert type="error">{error}</Alert>
    <section className="panel">
      <div className="section-heading"><h2><SlidersHorizontal size={18} /> Filtros</h2>{(query || port || status) && <button className="text-button" onClick={clearFilters}>Limpar filtros</button>}</div>
      <div className="filters"><Field label="Buscar"><span className="search"><Search size={18} /><input placeholder="Nome do navio ou responsável" value={query} onChange={filter('busca')} /></span></Field>
        <Field label="Porto"><Select value={port} onChange={filter('porto')}><option value="">Todos os portos</option>{data.ports.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field>
        <Field label="Situação"><Select value={status} onChange={filter('situacao')}><option value="">Todas as situações</option><option value="pendentes">Pendentes</option>{statuses.map(item => <option key={item}>{item}</option>)}</Select></Field>
      </div>
      {rows.length ? <Table headings={['ID', 'Navio', 'Porto', 'Data', 'Responsável', 'Situação', 'Ação']}>{rows.slice(start, start + count).map(item => {
        const names = surveyNames(data, item)
        return <tr key={item.id}><td className="reference">{item.id}</td><td><strong>{names.ship}</strong></td><td>{names.port}</td><td>{dateLabel(item.date)}</td><td>{item.responsible}</td><td><Badge>{item.status}</Badge></td><td><Link to={'/vistorias/' + item.id}>Abrir<span className="sr-only"> {item.id}</span></Link></td></tr>
      })}</Table> : <Empty icon={ClipboardList} action={data.surveys.length ? <button className="secondary" onClick={clearFilters}>Limpar filtros</button> : <Link className="secondary" to="/vistorias/nova">Criar primeira vistoria</Link>}>Nenhuma vistoria encontrada.</Empty>}
      <div className="pagination"><span>{rows.length ? `Mostrando ${start + 1} a ${Math.min(start + count, rows.length)} de ${rows.length}` : '0 resultados'}</span><div className="actions"><button className="secondary" disabled={current === 1} onClick={() => setPage(current - 1)}>Anterior</button><button className="secondary" disabled={current === pages} onClick={() => setPage(current + 1)}>Próxima</button></div></div>
    </section>
  </>
}

const generalFields = { responsible: 'Responsável', date: 'Data e hora', terminal: 'Terminal ou berço', operation: 'Tipo de operação', notes: 'Observações' }
const steps = ['Dados gerais', 'Condição de chegada', 'Condição de saída', 'Revisão']
const format = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })

export function SurveyDetail({ data, user, refresh }) {
  const { id } = useParams()
  const survey = data.surveys.find(item => item.id === id)
  if (!survey) return <MissingSurvey />
  if (survey.status === statuses[0]) return <Wizard key={id} data={data} user={user} refresh={refresh} existing={survey} />
  return <><Heading title={survey.id} description={surveyNames(data, survey).ship}><Badge>{survey.status}</Badge></Heading>
    {survey.status === statuses[1] && <Alert>Modo demonstrativo. O processamento real requer integração com o serviço de medição.</Alert>}
    <Review survey={survey} data={data} />
    <div className="actions responsive-actions"><Link className="secondary" to="/vistorias">Voltar às vistorias</Link>
      {Object.entries(conditions).map(([key, label]) => <React.Fragment key={key}><Link className="secondary" to={`/vistorias/${id}/videos/${key}`}>Vídeos de {label.toLowerCase()}</Link><Link className="secondary" to={`/vistorias/${id}/resultado/${key}/0`}>Resultados de {label.toLowerCase()}</Link></React.Fragment>)}
      {survey.status !== statuses[1] && <Link className="primary" to={`/vistorias/${id}/relatorio`}>Abrir relatório</Link>}
    </div>
  </>
}

export function MissingSurvey() {
  return <><Heading title="Vistoria indisponível" /><Link className="secondary" to="/vistorias">Voltar às vistorias</Link></>
}

function wizardInitial() { return Math.min(3, Math.max(0, Number(new URLSearchParams(location.hash.split('?')[1]).get('etapa')) || 0)) }

export function Wizard({ data, user, refresh, existing }) {
  const [survey, setSurvey] = useState(() => existing || emptySurvey(user))
  const [step, setStep] = useState(wizardInitial)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [media, setMedia] = useState([])
  const navigate = useNavigate()
  React.useEffect(() => {
    let active = true
    mediaFor(survey.id).then(items => { if (active) setMedia(items) }).catch(() => { if (active) setError('Não foi possível consultar os anexos locais.') })
    return () => { active = false }
  }, [survey.id])

  function assign(key, value) { setSurvey(old => ({ ...old, [key]: value })); setMessage('') }
  async function save(target) {
    setError('')
    setMessage('')
    try {
      const badNumber = Object.keys(conditions).some(key => {
        const row = survey[key]
        return [...row.drafts, row.density, ...Object.keys(amounts).map(field => row[field]), ...row.fuels.map(fuel => fuel.quantity)]
          .some(value => value !== '' && (!Number.isFinite(Number(value)) || Number(value) < 0))
      })
      if (badNumber) throw new Error('Revise os valores numéricos das duas condições.')
      if (target === 'finish') {
        const missing = ['shipId', 'portId', 'responsible', 'date'].some(key => !survey[key].trim())
        if (missing) throw new Error('Preencha navio, porto, responsável, data e hora em Dados gerais.')
        const incomplete = Object.keys(conditions).some(key => survey[key].drafts.some(value => value === '') || survey[key].density === '')
        if (incomplete) throw new Error('Preencha os seis calados e a densidade nas duas condições.')
        await services.saveSurvey({ ...survey, status: statuses[1] })
        refresh()
        navigate('/vistorias/' + survey.id, { replace: true })
      } else {
        await services.saveSurvey(survey)
        refresh()
        if (target) navigate(target)
        else if (!existing) navigate(`/vistorias/${survey.id}?etapa=${step}`, { replace: true })
        else setMessage('Rascunho salvo.')
      }
    } catch (failure) {
      setError(failure.message)
    }
  }

  return <><Heading icon={ClipboardList} title={existing ? 'Vistoria ' + survey.id : 'Nova vistoria'} description="Registre os dados e as evidências da operação." />
    <div className="wizard-progress"><span>Etapa {step + 1} de {steps.length}</span><progress value={step + 1} max={steps.length} aria-label="Progresso da vistoria" /></div>
    <ol className="steps">{steps.map((item, index) => <li key={item}><button type="button" aria-current={index === step ? 'step' : undefined} onClick={() => { setStep(index); setError('') }}><span>{index + 1}</span>{item}</button></li>)}</ol>
    <Alert type="error">{error}</Alert><Alert type="success">{message}</Alert>
    <form onSubmit={event => { event.preventDefault(); if (step < 3) { setStep(step + 1); setError('') } else save('finish') }}>
      {step === 0 && <section className="panel"><h2>Dados gerais</h2><div className="fields">
        <Field label="Navio"><Select value={survey.shipId} onChange={event => assign('shipId', event.target.value)}><option value="">Selecione o navio</option>{data.ships.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field>
        <Field label="Porto"><Select value={survey.portId} onChange={event => assign('portId', event.target.value)}><option value="">Selecione o porto</option>{data.ports.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field>
        {Object.entries(generalFields).map(([key, label]) => <Field key={key} label={label} wide={key === 'notes'}>{key === 'notes' ? <textarea value={survey[key]} onChange={event => assign(key, event.target.value)} /> : <input type={key === 'date' ? 'datetime-local' : 'text'} value={survey[key]} onChange={event => assign(key, event.target.value)} />}</Field>)}
      </div></section>}
      {(step === 1 || step === 2) && (() => {
        const key = step === 1 ? 'arrival' : 'departure'
        const videos = media.filter(item => item.condition === key && item.kind === 'video' && item.status === 'Enviado')
        return <Condition key={key} value={survey[key]} onChange={value => assign(key, value)} mediaCount={new Set(videos.map(item => item.point)).size} onVideos={() => save(`/vistorias/${survey.id}/videos/${key}`)} />
      })()}
      {step === 3 && <><Review data={data} survey={survey} media={media} /><Alert>Concluir inicia a etapa de processamento no fluxo local. A análise dos vídeos requer o serviço de medição.</Alert></>}
      <div className="page-actions">{step ? <button className="secondary" type="button" onClick={() => { setStep(step - 1); setError('') }}>Voltar</button> : <Link className="secondary" to="/vistorias">Voltar às vistorias</Link>}
        <div className="actions"><button className="secondary" type="button" onClick={() => save()}>Salvar rascunho</button><button className="primary" type="submit">{step === 3 ? 'Concluir vistoria' : 'Próximo'}</button></div>
      </div>
    </form>
  </>
}

function Numeric({ id, value, change, precision = '0.001' }) {
  return <input id={id} type="number" min="0" step={precision} inputMode="decimal" value={value} placeholder="0,00" onChange={event => change(event.target.value)} />
}

function Condition({ value, onChange, onVideos, mediaCount }) {
  const set = (field, newValue) => onChange({ ...value, [field]: newValue })
  const updateFuel = (index, key, newValue) => set('fuels', value.fuels.map((fuel, i) => i === index ? { ...fuel, [key]: newValue } : fuel))
  return <>
    <section className="panel"><h2>Calados nos pontos de leitura (m)</h2><div className="fields">{points.map((point, index) => <Field label={point} key={point}><Numeric value={value.drafts[index]} change={newValue => set('drafts', value.drafts.map((entry, i) => i === index ? newValue : entry))} /></Field>)}</div></section>
    <section className="panel"><h2>Água e quantidades a bordo</h2><div className="fields">
      <Field label="Densidade da água do cais (t/m³)"><Numeric value={value.density} change={newValue => set('density', newValue)} /></Field>
      {Object.entries(amounts).map(([key, label]) => <Field key={key} label={label + ' (t)'}><Numeric value={value[key]} change={newValue => set(key, newValue)} /></Field>)}
    </div><h3>Combustíveis</h3>{value.fuels.map((fuel, index) => <div className="fuel-row" key={index}>
      <Field label={'Tipo de combustível ' + (index + 1)}><input value={fuel.type} onChange={event => updateFuel(index, 'type', event.target.value)} /></Field>
      <Field label="Quantidade (t)"><Numeric value={fuel.quantity} change={newValue => updateFuel(index, 'quantity', newValue)} /></Field>
      {value.fuels.length > 1 && <button className="secondary" type="button" onClick={() => set('fuels', value.fuels.filter((entry, i) => i !== index))}>Remover</button>}
    </div>)}
    <div className="panel-top"><button type="button" className="secondary" onClick={() => set('fuels', [...value.fuels, { type: '', quantity: '' }])}><Plus size={18} /> Adicionar combustível</button><strong>Total declarado <output>{format.format(totalDeclared(value))} t</output></strong></div>
    <p className="muted">Regra provisória da demonstração: soma das quantidades em toneladas.</p>
    </section>
    <section className="panel panel-top"><div><h2>Vídeos desta condição</h2><p className="muted">{mediaCount} de 6 pontos com vídeo enviado</p></div><button type="button" className="secondary" onClick={onVideos}><Video size={19} /> Gerenciar vídeos</button></section>
  </>
}

export function Review({ survey, data, media }) {
  const names = surveyNames(data, survey)
  return <>
    <section className="panel"><h2>Dados gerais</h2><dl className="facts">
      <Fact label="Navio" value={names.ship} /><Fact label="Porto" value={names.port} />
      {Object.entries(generalFields).map(([key, label]) => <Fact key={key} label={label} value={key === 'date' && survey.date ? new Date(survey.date).toLocaleString('pt-BR') : survey[key]} />)}
    </dl></section>
    {Object.entries(conditions).map(([key, label]) => {
      const row = survey[key]
      return <section className="panel" key={key}><h2>Condição de {label.toLowerCase()}</h2><dl className="facts">
        {points.map((point, index) => <Fact key={point} label={point} value={unit(row.drafts[index], 'm')} />)}
        <Fact label="Densidade da água" value={unit(row.density, 't/m³')} />
        {Object.entries(amounts).map(([field, caption]) => <Fact key={field} label={caption} value={unit(row[field], 't')} />)}
        {row.fuels.filter(fuel => fuel.type || fuel.quantity !== '').map((fuel, index) => <Fact key={index} label={fuel.type ? 'Combustível · ' + fuel.type : 'Combustível ' + (index + 1)} value={unit(fuel.quantity, 't')} />)}
        <Fact label="Total declarado (regra demonstrativa)" value={format.format(totalDeclared(row)) + ' t'} />
        {media && <Fact label="Anexos enviados" value={media.filter(file => file.condition === key && file.status === 'Enviado').length} />}
      </dl></section>
    })}
  </>
}

function Fact({ label, value }) { return <div><dt>{label}</dt><dd>{value === '' || value == null ? '—' : value}</dd></div> }
function unit(value, symbol) { return value === '' ? '—' : format.format(Number(value)) + ' ' + symbol }
