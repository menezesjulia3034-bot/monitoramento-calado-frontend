import React, { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Anchor, ArrowUpRight, ChartNoAxesCombined, ClipboardCheck, Clock3, FileText, Plus, Ship, Waves } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge, Empty, Select } from '../ui.jsx'
import { dateLabel, statuses } from '../services/domain.js'
import { surveyNames } from './surveys.jsx'

export function Dashboard({ data, user }) {
  const [months, setMonths] = useState(6)
  const fillId = useId()
  const sorted = [...data.surveys].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  const count = status => data.surveys.filter(item => item.status === status).length
  const metrics = [
    ['Vistorias realizadas', count(statuses[3]), ClipboardCheck, 'sea', '/vistorias?situacao=Assinada'],
    ['Vistorias pendentes', count(statuses[0]) + count(statuses[2]), Clock3, 'gold', '/vistorias?situacao=pendentes'],
    ['Em processamento', count(statuses[1]), Activity, 'blue', '/vistorias?situacao=Processando'],
    ['Navios cadastrados', data.ships.length, Ship, 'navy', '/navios'],
  ]
  const now = new Date()
  const chart = Array.from({ length: months }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - months + 1 + index, 1)
    const key = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0')
    return { month: date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }), count: data.surveys.filter(item => item.date?.startsWith(key)).length }
  })
  const quick = [
    ['Nova vistoria', Plus, '/vistorias/nova'],
    [user.role === 'surveyor' ? 'Consultar navios' : 'Cadastrar navio', Ship, user.role === 'surveyor' ? '/navios' : '/navios?novo=1'],
    [user.role === 'surveyor' ? 'Consultar portos' : 'Cadastrar porto', Anchor, user.role === 'surveyor' ? '/portos' : '/portos?novo=1'],
    ['Ver relatórios', FileText, '/relatorios'],
  ]

  return <div className="dashboard">
    <section className="dashboard-hero">
      <div className="hero-body">
        <span className="hero-label"><Waves size={17} aria-hidden="true" /> Monitoramento de calado</span>
        <h1>Olá, {user.name.trim().split(/\s+/)[0]}.</h1>
        <p>Acompanhe suas vistorias, medições e relatórios.</p>
        <Link className="primary" to="/vistorias/nova"><Plus size={20} /> Nova vistoria</Link>
      </div>
      <p className="hero-slogan">Precision in<br />every measurement.</p>
    </section>
    <div className="metric-grid" aria-label="Indicadores de operação">
      {metrics.map(([label, value, Icon, tone, path]) => <Link className={'metric ' + tone} to={path} key={label}>
        <span className="metric-icon"><Icon size={21} aria-hidden="true" /></span>
        <ArrowUpRight className="metric-arrow" size={17} aria-hidden="true" />
        <strong>{value}</strong><span>{label}</span>
      </Link>)}
    </div>
    <div className="dashboard-grid">
      <section className="panel dashboard-chart">
        <div className="section-heading"><div><h2><ChartNoAxesCombined size={20} /> Panorama das vistorias</h2><p>Registros por mês da vistoria</p></div>
          <Select aria-label="Período do panorama" value={months} onChange={event => setMonths(Number(event.target.value))}><option value={6}>Últimos 6 meses</option><option value={12}>Últimos 12 meses</option></Select>
        </div>
        {chart.some(item => item.count) ? <div className="chart">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={chart} margin={{ top: 12, right: 15, left: 0, bottom: 0 }} accessibilityLayer>
              <defs><linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3985D8" stopOpacity={0.42} /><stop offset="100%" stopColor="#3985D8" stopOpacity={0.03} /></linearGradient></defs>
              <CartesianGrid vertical={false} stroke="#e0ebf6" strokeDasharray="3 4" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} minTickGap={14} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} width={30} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip labelStyle={{ color: '#10243F' }} />
              <Area type="monotone" dataKey="count" name="Vistorias" fill={'url(#' + fillId + ')'} stroke="#2269b6" strokeWidth={2.5} activeDot={{ r: 5 }} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div> : <Empty icon={ChartNoAxesCombined}>Nenhuma vistoria com data neste período.</Empty>}
      </section>
      <section className="panel latest-panel">
        <div className="section-heading"><h2><Ship size={20} /> Últimas vistorias</h2><Link to="/vistorias">Ver todas</Link></div>
        {sorted.length ? <ul className="latest-list">{sorted.slice(0, 4).map(item => {
          const { ship, port } = surveyNames(data, item)
          return <li key={item.id}><Link to={'/vistorias/' + item.id}><div><strong>{ship === '—' ? item.id : ship}</strong><small>{port} · {dateLabel(item.date)}</small></div><Badge>{item.status}</Badge><ArrowUpRight size={16} aria-hidden="true" /></Link></li>
        })}</ul> : <Empty icon={ClipboardCheck} action={<Link className="secondary" to="/vistorias/nova">Criar primeira vistoria</Link>}>Ainda não há vistorias registradas.</Empty>}
      </section>
      <section className="panel quick-panel">
        <div className="section-heading"><h2>Ações rápidas</h2></div>
        <div className="quick-grid">{quick.map(([label, Icon, path]) => <Link to={path} key={label}><Icon size={22} aria-hidden="true" /><span>{label}</span></Link>)}</div>
      </section>
      <section className="panel activity-panel">
        <div className="section-heading"><h2><Activity size={20} /> Atividade recente</h2></div>
        {data.notices.length ? <ul className="activity-list">{data.notices.slice(0, 5).map(item => <li key={item.id}><span />{item.path ? <Link to={item.path}>{item.message}</Link> : item.message}{item.at && <small>{dateLabel(item.at)}</small>}</li>)}</ul> : <p className="activity-empty">Ainda não há notificações de atividade para seu perfil.</p>}
      </section>
    </div>
  </div>
}
