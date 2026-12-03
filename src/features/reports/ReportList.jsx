import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Anchor, CalendarDays, FilePlus2, FileText, Search, UserRound } from 'lucide-react'
import { Alert, Badge, Empty, Field, Modal, Select } from '../../components/ui.jsx'
import { dateLabel, statuses } from '../../services/domain.js'
import { missingJob, missingResponsible, surveyProfessional } from '../../services/responsibility.js'
import { services } from '../../services/index.js'
import { hasDocument } from '../../services/measurements.js'
import { demoPDF, downloadBlob } from '../../utils/documents.js'
import { surveyNames } from '../surveys/Surveys.jsx'

const baseline = { query: '', start: '', end: '', ship: '', port: '', status: '' }
const normalize = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim()
const optionsFor = (records, field) => [...new Map(records.flatMap(({ survey, names }) => {
  const value = survey[field + 'Id'] || names[field]
  return names[field] === '—' ? [] : [[value, names[field]]]
}))].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))

export function ReportList({ data }) {
  const [filters, setFilters] = useState(baseline)
  const [page, setPage] = useState(1)
  const [generating, setGenerating] = useState(false)
  const demo = services.mode === 'demo'
  const reports = data.surveys.filter(survey => hasDocument(survey, demo)).map(survey => ({ survey, names: surveyNames(data, survey), professional: surveyProfessional(survey) }))
    .sort((a, b) => (b.survey.date || '').localeCompare(a.survey.date || ''))
  const invalidRange = filters.start && filters.end && filters.start > filters.end
  const filtered = invalidRange ? [] : reports.filter(({ survey, names, professional }) => {
    const date = survey.date?.slice(0, 10) || ''
    return (!filters.start || date >= filters.start) && (!filters.end || (date && date <= filters.end)) &&
      (!filters.status || survey.status === filters.status) &&
      (!filters.ship || (survey.shipId || names.ship) === filters.ship) &&
      (!filters.port || (survey.portId || names.port) === filters.port) &&
      [names.ship, names.port, survey.id, professional?.name, professional?.job].some(value => normalize(value).includes(normalize(filters.query)))
  })
  const eligible = demo ? reports.filter(({ survey }) => [statuses[2], statuses[3]].includes(survey.status)) : []
  const count = 8
  const pages = Math.max(1, Math.ceil(filtered.length / count))
  const current = Math.min(page, pages)
  const hasFilters = Object.values(filters).some(Boolean)
  function update(field) {
    return event => {
      setFilters(previous => ({ ...previous, [field]: event.target.value }))
      setPage(1)
    }
  }
  function clear() { setFilters(baseline); setPage(1) }
  return <div className="documents-center">
    <header className="documents-heading">
      <div className="documents-heading-icon"><FileText size={29} aria-hidden="true" /></div>
      <div><h1>Relatórios</h1><p>Consulte, assine e exporte os documentos das suas vistorias.</p></div>
      {eligible.length > 0 && <button type="button" className="primary" onClick={() => setGenerating(true)}><FilePlus2 size={19} /> Gerar PDF</button>}
    </header>
    <section className="panel document-search" aria-label="Pesquisa e filtros de relatórios">
      <div className="document-search-main">
        <Field label="Buscar relatório"><span className="search"><Search size={19} aria-hidden="true" /><input type="search" placeholder="Vistoria, navio, porto ou responsável" value={filters.query} onChange={update('query')} /></span></Field>
        {hasFilters && <button type="button" className="text-button" onClick={clear}>Limpar filtros</button>}
      </div>
      <div className="document-filters">
        <fieldset><legend>Período da vistoria</legend><div className="document-dates">
          <Field label="De"><input type="date" value={filters.start} onChange={update('start')} /></Field>
          <Field label="Até"><input type="date" value={filters.end} onChange={update('end')} /></Field>
        </div></fieldset>
        {['ship', 'port'].map(field => <Field key={field} label={field === 'ship' ? 'Navio' : 'Porto'}>
          <Select value={filters[field]} onChange={update(field)}><option value="">{field === 'ship' ? 'Todos os navios' : 'Todos os portos'}</option>{optionsFor(reports, field).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
        </Field>)}
        <Field label="Situação"><Select value={filters.status} onChange={update('status')}><option value="">Todas as situações</option>{[...new Set(reports.map(({ survey }) => survey.status).filter(Boolean))].map(status => <option key={status} value={status}>{status}</option>)}</Select></Field>
      </div>
      {invalidRange && <Alert type="error">A data inicial deve ser anterior ou igual à data final.</Alert>}
    </section>
    <section className="document-index" aria-labelledby="document-index-title">
      <div className="section-heading"><h2 id="document-index-title">Documentos de vistoria</h2><span className="completion-count" role="status">{filtered.length} {filtered.length === 1 ? 'documento' : 'documentos'}</span></div>
      {filtered.length ? <ul className="document-rows">{filtered.slice((current - 1) * count, current * count).map(({ survey, names, professional }) => <li className="document-row" key={survey.id}>
        <div className="document-row-title"><span className="catalog-icon"><FileText size={20} aria-hidden="true" /></span><div><h3>{names.ship}</h3><span className="reference">{survey.document?.id || survey.id}</span></div></div>
        <div className="document-row-meta"><span><Anchor size={15} aria-hidden="true" />{names.port}</span><span><CalendarDays size={15} aria-hidden="true" />{dateLabel(survey.date)}</span><span><UserRound size={15} aria-hidden="true" /><span className="document-professional"><strong>{professional?.name || missingResponsible}</strong>{professional && <small>{professional.job || missingJob}</small>}</span></span></div>
        <Badge>{survey.signature?.demo ? 'Assinatura local' : survey.status}</Badge>
        <Link className="secondary" to={'/vistorias/' + survey.id + '/relatorio'}>Visualizar<span className="sr-only"> {survey.id}</span></Link>
      </li>)}</ul> : <Empty icon={FileText} action={hasFilters ? <button type="button" className="secondary" onClick={clear}>Limpar filtros</button> : <Link className="secondary" to="/vistorias">Acompanhar vistorias</Link>}>{reports.length ? 'Nenhum relatório corresponde aos filtros.' : 'Os relatórios aparecem quando o documento da vistoria está disponível.'}</Empty>}
      {pages > 1 && <div className="pagination"><span>Página {current} de {pages}</span><div className="actions"><button type="button" className="secondary" disabled={current === 1} onClick={() => setPage(current - 1)}>Anterior</button><button type="button" className="secondary" disabled={current === pages} onClick={() => setPage(current + 1)}>Próxima</button></div></div>}
    </section>
    {generating && <GeneratePDF reports={eligible} data={data} onClose={() => setGenerating(false)} />}
  </div>
}

function GeneratePDF({ reports, data, onClose }) {
  const [selected, setSelected] = useState(reports[0]?.survey.id || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function generate(event) {
    event.preventDefault()
    const record = reports.find(({ survey }) => survey.id === selected)
    if (!record || busy) return
    setBusy(true)
    setError('')
    try {
      downloadBlob(await demoPDF(record.survey, data), selected + '-demonstracao.pdf')
      onClose()
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  return <Modal title="Gerar PDF" onClose={onClose}>
    <form className="stack" onSubmit={generate}>
      <Alert type="error">{error}</Alert>
      <Field label="Vistoria"><Select required value={selected} onChange={event => setSelected(event.target.value)}>
        {reports.map(({ survey, names }) => <option key={survey.id} value={survey.id}>{survey.id} · {names.ship}</option>)}
      </Select></Field>
      <button className="primary" disabled={busy || !selected}>{busy ? 'Gerando…' : 'Gerar e baixar PDF'}</button>
    </form>
  </Modal>
}
