import React, { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ClipboardList, Clock3, FileCheck2, ListChecks, Plus, Search, SlidersHorizontal, Video, Waves } from 'lucide-react'
import { Alert, Badge, Empty, Field, Heading, Select, Table } from '../../components/ui.jsx'
import { amounts, conditions, dateLabel, declaredAmount, emptySurvey, points, statuses, tankTotal, totalDeclared } from '../../services/domain.js'
import { missingJob, missingResponsible, professionalFacts, surveyProfessional } from '../../services/responsibility.js'
import { services } from '../../services/index.js'
import { mediaFor } from '../../services/attachments.js'
import { hasDocument } from '../../services/measurements.js'
import { checkSurvey, normalizeSurvey, ranges } from '../../utils/validation.js'
import { exportWorkbook } from '../../utils/documents.js'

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
    const professional = surveyProfessional(item, data.surveyResponsibles)
    const matchesStatus = status === 'pendentes' ? [statuses[0], statuses[2]].includes(item.status) : !status || item.status === status
    return (!port || item.portId === port) && matchesStatus
      && [item.id, surveyNames(data, item).ship, professional?.name || '', professional?.job || ''].some(value => value.toLowerCase().includes(query.trim().toLowerCase()))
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
  return <div className="surveys-page">
    <Heading icon={ClipboardList} title="Vistorias" description="Gerencie e acompanhe as vistorias realizadas."><Link className="primary" to="/vistorias/nova"><Plus size={20} /> Nova vistoria</Link></Heading>
    <Alert type="error">{error}</Alert>
    <div className="survey-status-grid" aria-label="Vistorias por situação">
      {statuses.map((label, index) => {
        const Icon = [ClipboardList, Waves, Clock3, FileCheck2][index]
        const next = new URLSearchParams(params)
        if (status === label) next.delete('situacao')
        else next.set('situacao', label)
        return <button key={label} type="button" className={'survey-status status-' + index} aria-pressed={status === label}
          onClick={() => { setParams(next, { replace: true }); setPage(1) }}>
          <Icon size={21} aria-hidden="true" /><span>{label}</span><strong>{data.surveys.filter(item => item.status === label).length}</strong>
        </button>
      })}
    </div>
    <section className="panel survey-register">
      <div className="section-heading"><h2><SlidersHorizontal size={18} /> Filtros</h2>{(query || port || status) && <button className="text-button" onClick={clearFilters}>Limpar filtros</button>}</div>
      <div className="filters"><Field label="Buscar"><span className="search"><Search size={18} /><input placeholder="Nome do navio ou responsável" value={query} onChange={filter('busca')} /></span></Field>
        <Field label="Porto"><Select value={port} onChange={filter('porto')}><option value="">Todos os portos</option>{data.ports.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field>
        <Field label="Situação"><Select value={status} onChange={filter('situacao')}><option value="">Todas as situações</option><option value="pendentes">Pendentes</option>{statuses.map(item => <option key={item}>{item}</option>)}</Select></Field>
      </div>
      {rows.length ? <Table headings={['Vistoria', 'Operação', 'Responsável', 'Situação', 'Ação']}>{rows.slice(start, start + count).map(item => {
        const names = surveyNames(data, item)
        const professional = surveyProfessional(item, data.surveyResponsibles)
        return <tr key={item.id}><td><div className="survey-summary"><strong>{names.ship}</strong><span className="reference">{item.id}</span></div></td><td><div className="survey-summary"><span>{names.port}</span><small>{dateLabel(item.date)}</small></div></td><td><div className="survey-summary"><strong>{professional?.name || missingResponsible}</strong>{professional && <small>{professional.job || missingJob}</small>}</div></td><td><Badge>{item.status}</Badge></td><td><Link className="secondary compact" to={'/vistorias/' + item.id}>Abrir<span className="sr-only"> {item.id}</span></Link></td></tr>
      })}</Table> : <Empty icon={ClipboardList} action={data.surveys.length ? <button className="secondary" onClick={clearFilters}>Limpar filtros</button> : <Link className="secondary" to="/vistorias/nova">Criar primeira vistoria</Link>}>Nenhuma vistoria encontrada.</Empty>}
      <div className="pagination"><span>{rows.length ? `Mostrando ${start + 1} a ${Math.min(start + count, rows.length)} de ${rows.length}` : '0 resultados'}</span><div className="actions"><button className="secondary" disabled={current === 1} onClick={() => setPage(current - 1)}>Anterior</button><button className="secondary" disabled={current === pages} onClick={() => setPage(current + 1)}>Próxima</button></div></div>
    </section>
  </div>
}

const generalFields = { date: 'Data e hora', terminal: 'Terminal ou berço', operation: 'Tipo de operação', notes: 'Observações' }
const steps = ['Dados gerais', 'Condição de chegada', 'Condição de saída', 'Revisão']
const format = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })

export function SurveyDetail({ data, user, refresh }) {
  const { id } = useParams()
  const survey = data.surveys.find(item => item.id === id)
  if (!survey) return <MissingSurvey />
  if (survey.status === statuses[0]) return <Wizard key={id} data={data} user={user} refresh={refresh} existing={survey} />
  return <><Heading title={survey.id} description={surveyNames(data, survey).ship}><Badge>{survey.status}</Badge></Heading>
    {survey.status === statuses[1] && <Alert>Acompanhe o estado do processamento na tela de resultados.</Alert>}
    <Review survey={survey} data={data} />
    <div className="actions responsive-actions"><Link className="secondary" to="/vistorias">Voltar às vistorias</Link>
      {Object.entries(conditions).map(([key, label]) => <React.Fragment key={key}><Link className="secondary" to={`/vistorias/${id}/videos/${key}`}>Vídeos de {label.toLowerCase()}</Link><Link className="secondary" to={`/vistorias/${id}/resultado/${key}/0`}>Resultados de {label.toLowerCase()}</Link></React.Fragment>)}
      {hasDocument(survey, services.mode === 'demo') && <Link className="primary" to={`/vistorias/${id}/relatorio`}>Abrir relatório</Link>}
    </div>
  </>
}

export function MissingSurvey() {
  return <><Heading title="Vistoria indisponível" /><Link className="secondary" to="/vistorias">Voltar às vistorias</Link></>
}

function wizardInitial() {
  const step = Number(new URLSearchParams(location.hash.split('?')[1]).get('etapa'))
  return Number.isInteger(step) && step >= 0 && step < steps.length ? step : 0
}

export function Wizard({ data, user, refresh, existing }) {
  const draftKey = ['draftline', 'draft', services.mode, 'v1', user.id, existing?.id || 'new'].join('.')
  const [cached] = useState(() => {
    if (services.mode !== 'api') return null
    try { return JSON.parse(localStorage.getItem(draftKey)) }
    catch { return null }
  })
  const candidates = data.surveyResponsibles ?? (services.mode === 'api' ? [user] : [])
  const [survey, setSurvey] = useState(() => normalizeSurvey(cached?.survey || existing || emptySurvey()))
  const [step, setStep] = useState(() => cached?.step ?? wizardInitial())
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [media, setMedia] = useState([])
  const navigate = useNavigate()
  React.useEffect(() => {
    let active = true
    if (services.mode === 'api' && !existing) return
    mediaFor(survey.id).then(items => { if (active) setMedia(items) }).catch(() => { if (active) setError('Não foi possível consultar os anexos locais.') })
    return () => { active = false }
  }, [survey.id, existing?.id])

  function assign(key, value) { setSurvey(old => ({ ...old, [key]: value })); setMessage('') }
  async function save(target) {
    setError('')
    setMessage('')
    if (busy) return
    setBusy(true)
    try {
      checkSurvey(survey, target === 'finish')
      if (target === 'finish' && !candidates.some(item => item.id === survey.responsibleId)) throw new Error('Selecione um responsável com cadastro profissional ativo.')
      if (target === 'finish') {
        await services.saveSurvey({ ...survey, status: statuses[1] })
        localStorage.removeItem(draftKey)
        await refresh()
        navigate('/vistorias/' + survey.id, { replace: true })
      } else if (services.mode === 'api' && !target) {
        localStorage.setItem(draftKey, JSON.stringify({ survey, step }))
        setMessage('Rascunho salvo neste navegador. Reabra esta vistoria para retomar.')
      } else {
        await services.saveSurvey(survey)
        localStorage.removeItem(draftKey)
        await refresh()
        if (target) navigate(target)
        else if (!existing) navigate(`/vistorias/${survey.id}?etapa=${step}`, { replace: true })
        else setMessage('Rascunho salvo.')
      }
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  async function exportDraft() {
    try { await exportWorkbook(survey, data, services.mode === 'demo') }
    catch (failure) { setError(failure.message) }
  }

  return <div className="wizard-page"><Heading icon={ClipboardList} title={existing ? 'Vistoria ' + survey.id : 'Nova vistoria'} description="Registre os dados e as evidências da operação." />
    <div className="wizard-navigation"><div className="wizard-progress"><strong>{steps[step]}</strong><span>Etapa {step + 1} de {steps.length}</span><progress value={step + 1} max={steps.length} aria-label="Progresso da vistoria" /></div>
    <ol className="steps">{steps.map((item, index) => <li key={item}><button type="button" aria-current={index === step ? 'step' : undefined} onClick={() => { setStep(index); setError('') }}><span>{index + 1}</span>{item}</button></li>)}</ol></div>
    <Alert type="error">{error}</Alert><Alert type="success">{message}</Alert>
    <form onSubmit={event => { event.preventDefault(); if (step < 3) { setStep(step + 1); setError('') } else save('finish') }}>
      {step === 0 && <section className="panel wizard-general"><h2>Dados gerais</h2><div className="fields">
        <Field label="Navio"><Select value={survey.shipId} onChange={event => assign('shipId', event.target.value)}><option value="">Selecione o navio</option>{data.ships.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field>
        <Field label="Porto"><Select value={survey.portId} onChange={event => assign('portId', event.target.value)}><option value="">Selecione o porto</option>{data.ports.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field>
        <Field label="Responsável pela medição"><Select value={survey.responsibleId || ''} onChange={event => {
          const selected = candidates.find(item => item.id === event.target.value)
          setSurvey(previous => ({ ...previous, responsibleId: selected?.id || '', responsible: selected?.name || '', responsibleSnapshot: selected ? { id: selected.id, name: selected.name, job: selected.job } : null }))
          setMessage('')
        }}>
          <option value="">Selecione o profissional</option>
          {survey.responsibleId && !candidates.some(item => item.id === survey.responsibleId) && <option value={survey.responsibleId} disabled>{surveyProfessional(survey)?.name || missingResponsible} (indisponível)</option>}
          {candidates.map(item => <option key={item.id} value={item.id}>{item.name} · {item.job || missingJob}</option>)}
        </Select></Field>
        {!candidates.length && <p className="muted">Nenhum profissional disponível. Confira o nome cadastrado em Meu perfil.</p>}
        {Object.entries(generalFields).map(([key, label]) => <Field key={key} label={label} wide={key === 'notes'}>{key === 'notes' ? <textarea value={survey[key]} onChange={event => assign(key, event.target.value)} /> : <input type={key === 'date' ? 'datetime-local' : 'text'} value={survey[key]} onChange={event => assign(key, event.target.value)} />}</Field>)}
      </div></section>}
      {(step === 1 || step === 2) && (() => {
        const key = step === 1 ? 'arrival' : 'departure'
        const videos = media.filter(item => item.condition === key && item.kind === 'video' && ['Enviado', 'Validado localmente'].includes(item.status))
        return <Condition key={key} value={survey[key]} onChange={value => assign(key, value)} mediaCount={new Set(videos.map(item => item.point)).size} onVideos={() => save(`/vistorias/${survey.id}/videos/${key}`)} />
      })()}
      {step === 3 && <><Review data={data} survey={survey} media={media} /><button type="button" className="secondary" onClick={exportDraft}>Exportar planilha .xlsx</button>{services.mode === 'demo' && <p className="technical-note">O resultado usa leituras de referência. Os vídeos anexados ficam disponíveis para conferência.</p>}</>}
      <div className="page-actions wizard-actions">{step ? <button className="secondary" type="button" onClick={() => { setStep(step - 1); setError('') }}>Voltar</button> : <Link className="secondary" to="/vistorias">Voltar às vistorias</Link>}
        <div className="actions"><button className="secondary" type="button" disabled={busy} onClick={() => save()}>Salvar rascunho</button><button className="primary" type="submit" disabled={busy}>{step === 3 ? 'Concluir vistoria' : 'Próximo'}</button></div>
      </div>
    </form>
  </div>
}

function Numeric({ id, value, change, range = ranges.quantity, readOnly, precision = '0.001' }) {
  return <input id={id} readOnly={readOnly} type="number" min={range[0]} max={range[1]} step={precision} inputMode="decimal" value={value} placeholder="0,00" onChange={event => change(event.target.value)} />
}

function Condition({ value, onChange, onVideos, mediaCount }) {
  const set = (field, newValue) => onChange({ ...value, [field]: newValue })

  return <>
    <section className="panel reading-panel"><div className="section-heading"><h2><Waves size={21} /> Calados nos pontos de leitura</h2><span className="completion-count">{value.drafts.filter(draft => draft !== '').length} de {points.length} preenchidos</span></div>
      <div className="reading-grid">{points.map((point, index) => <div className="reading-card" key={point}>
        <Field label={point}><Numeric range={ranges.draft} value={value.drafts[index]} change={newValue => set('drafts', value.drafts.map((entry, i) => i === index ? newValue : entry))} /></Field><span className="numeric-unit" aria-hidden="true">m</span>
      </div>)}</div></section>
    <section className="panel inventory-panel"><h2><ListChecks size={20} /> Água e quantidades a bordo</h2><div className="fields">
      <Field label="Densidade da água do cais (kg/m³)"><Numeric range={ranges.density} value={value.density} change={newValue => set('density', newValue)} /></Field>
      {Object.entries(amounts).map(([key, label]) => <Field key={key} label={label + ' (t)'}><Numeric value={declaredAmount(value, key)} readOnly={key === 'ballast' && Boolean(value.ballastTanks?.length)} change={newValue => set(key, newValue)} /></Field>)}
    </div>
    <TankFields title="Tanques de lastro" kind="lastro" rows={value.ballastTanks || []} change={rows => set('ballastTanks', rows)} />
    <TankFields title="Tanques de combustível" kind="combustível" rows={value.fuels} change={rows => set('fuels', rows)} />
    <p className="declared-total">Total declarado <output>{format.format(totalDeclared(value))} t</output></p>
    </section>
    <section className="panel panel-top condition-media"><div><h2>Vídeos desta condição</h2><p className="muted">{mediaCount} de 6 pontos com vídeo associado</p></div><button type="button" className="secondary" onClick={onVideos}><Video size={19} /> Gerenciar vídeos</button></section>
  </>
}

function TankFields({ title, kind, rows, change }) {
  const update = (index, key, value) => change(rows.map((row, position) => index === position ? { ...row, [key]: value } : row))
  return <div className="tank-group"><h3>{title}</h3>{rows.map((row, index) => <div className="fuel-row" key={index}>
    <Field label={'Identificação do tanque ' + (index + 1)}><input value={row.type} onChange={event => update(index, 'type', event.target.value)} /></Field>
    <Field label="Quantidade (t)"><Numeric value={row.quantity} change={value => update(index, 'quantity', value)} /></Field>
    <button className="secondary" type="button" onClick={() => change(rows.filter((_, position) => position !== index))}>Remover</button>
  </div>)}
    <div className="panel-top"><button type="button" className="secondary" onClick={() => change([...rows, { type: '', quantity: '' }])}><Plus size={18} /> Adicionar tanque de {kind}</button><output>{format.format(tankTotal(rows))} t</output></div>
  </div>
}

export function Review({ survey, data, media }) {
  const names = surveyNames(data, survey)
  survey = normalizeSurvey(survey)
  return <>
    <section className="panel"><h2>Dados gerais</h2><dl className="facts">
      <Fact label="Navio" value={names.ship} /><Fact label="Porto" value={names.port} />
      {professionalFacts(survey, data.surveyResponsibles, true).map(([label, value]) => <Fact key={label} label={label} value={value} />)}
      {Object.entries(generalFields).map(([key, label]) => <Fact key={key} label={label} value={key === 'date' && survey.date ? new Date(survey.date).toLocaleString('pt-BR') : survey[key]} />)}
    </dl></section>
    {Object.entries(conditions).map(([key, label]) => {
      const row = survey[key]
      return <section className="panel review-condition" key={key}><h2>Condição de {label.toLowerCase()}</h2>
        <Table headings={['Ponto de leitura', 'Calado (m)']}>{points.map((point, index) => <tr key={point}><td>{point}</td><td>{unit(row.drafts[index], 'm')}</td></tr>)}</Table><dl className="facts">
        <Fact label="Densidade da água" value={unit(row.density, 'kg/m³')} />
        {Object.entries(amounts).map(([field, caption]) => <Fact key={field} label={caption} value={unit(declaredAmount(row, field), 't')} />)}
        {row.fuels.filter(fuel => fuel.type || fuel.quantity !== '').map((fuel, index) => <Fact key={index} label={fuel.type ? 'Combustível · ' + fuel.type : 'Combustível ' + (index + 1)} value={unit(fuel.quantity, 't')} />)}
        {(row.ballastTanks || []).map((tank, index) => <Fact key={index} label={'Tanque de lastro · ' + (tank.type || (index + 1))} value={unit(tank.quantity, 't')} />)}
        <Fact label="Total declarado"  value={format.format(totalDeclared(row)) + ' t'} />
        {media && <Fact label="Anexos enviados" value={media.filter(file => file.condition === key && ['Enviado', 'Validado localmente'].includes(file.status)).length} />}
      </dl></section>
    })}
  </>
}

function Fact({ label, value }) { return <div><dt>{label}</dt><dd>{value === '' || value == null ? '—' : value}</dd></div> }
function unit(value, symbol) { return value == null || value === '' ? '—' : format.format(Number(value)) + ' ' + symbol }
