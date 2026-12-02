import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Search } from 'lucide-react'
import { Badge, Empty, Field, Heading, Select, Table } from '../ui.jsx'
import { dateLabel, statuses } from '../services/domain.js'
import { surveyNames } from './surveys.jsx'

export function ReportList({ data }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const reports = data.surveys.filter(item => [statuses[2], statuses[3]].includes(item.status))
  const filtered = reports.filter(item => {
    const { ship, port } = surveyNames(data, item)
    return (!status || item.status === status) && [ship, port, item.id].some(value => value.toLowerCase().includes(query.trim().toLowerCase()))
  }).sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  return <>
    <Heading title="Relatórios" description="Localize relatórios de vistoria para conferência, assinatura ou exportação." icon={FileText} />
    <section className="panel">
      <div className="filters report-filters">
        <Field label="Buscar relatório"><span className="search"><Search size={18} /><input type="search" placeholder="ID, navio ou porto" value={query} onChange={event => setQuery(event.target.value)} /></span></Field>
        <Field label="Situação"><Select value={status} onChange={event => setStatus(event.target.value)}><option value="">Todas as situações</option>{statuses.slice(2).map(item => <option key={item}>{item}</option>)}</Select></Field>
      </div>
      {filtered.length ? <Table headings={['Vistoria', 'Navio', 'Porto', 'Data', 'Situação', 'Ação']}>{filtered.map(item => {
        const {ship, port} = surveyNames(data, item)
        return <tr key={item.id}><td className="reference">{item.id}</td><td><strong>{ship}</strong></td><td>{port}</td><td>{dateLabel(item.date)}</td><td><Badge>{item.status}</Badge></td><td><Link to={'/vistorias/' + item.id + '/relatorio'}>Visualizar<span className="sr-only"> {item.id}</span></Link></td></tr>
      })}</Table> : <Empty icon={FileText} action={reports.length ? <button className="secondary" onClick={() => { setQuery(''); setStatus('') }}>Limpar filtros</button> : <Link className="secondary" to="/vistorias">Acompanhar vistorias</Link>}>{reports.length ? 'Nenhum relatório corresponde aos filtros.' : 'Os relatórios aparecem quando uma vistoria está disponível para assinatura.'}</Empty>}
    </section>
  </>
}
