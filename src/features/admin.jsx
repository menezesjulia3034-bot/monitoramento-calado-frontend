import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Anchor, MapPin, Pencil, Plus, Search, ShieldCheck, Ship, UsersRound } from 'lucide-react'
import { Alert, Badge, Empty, Field, Heading, Modal, Select, Table } from '../ui.jsx'
import { canManage, dateLabel, roles } from '../services/domain.js'
import { services } from '../services/index.js'

export function Users({ data, user, refresh }) {
  const [error, setError] = useState('')
  const [selected, setSelected] = useState('')
  const [filter, setFilter] = useState('')
  const [message, setMessage] = useState('')
  const [showAdmins, setShowAdmins] = useState(false)
  const viewed = data.users.find(item => item.id === selected)
  const statusNames = { pending: 'Pendente', active: 'Ativo', revoked: 'Revogado', refused: 'Recusado', invited: 'Aguardando ativação' }
  async function act(id, action) {
    try { await services.updateUser(id, action); refresh(); setError(''); setMessage('Acesso atualizado.') }
    catch (failure) { setError(failure.message); setMessage('') }
  }
  const pending = data.users.filter(item => item.status === 'pending')
  const registered = data.users.filter(item => item.status !== 'pending' && (showAdmins ? ['active', 'revoked'].includes(item.status) : !filter || item.status === filter))
  return <>
    <Heading icon={showAdmins ? ShieldCheck : UsersRound} title={showAdmins ? 'Administradores' : 'Usuários'} description={showAdmins ? 'Defina e gerencie os perfis administrativos.' : 'Analise solicitações e gerencie o acesso ao Draftline.'}>
      {user.role === 'super' && <button className="secondary" onClick={() => setShowAdmins(!showAdmins)}>{showAdmins ? 'Voltar a usuários' : 'Gerenciar administradores'}</button>}
    </Heading>
    <Alert type="error">{error}</Alert><Alert type="success">{message}</Alert>
    {!showAdmins && <div className="user-summary">{[['Solicitações pendentes', 'pending'], ['Usuários ativos', 'active'], ['Acessos revogados', 'revoked']].map(([label, status]) =>
      <div key={status}><strong>{data.users.filter(item => item.status === status).length}</strong><span>{label}</span></div>)}</div>}
    {!showAdmins && <section className="panel"><h2>Solicitações pendentes</h2>
      {pending.length ? <Table headings={['Nome', 'E-mail', 'Cargo', 'Identificador', 'Pedido em', 'Ações']}>{pending.map(item => <tr key={item.id}>
        <td>{item.name}</td><td>{item.email}</td><td>{item.job}</td><td>{item.identifier}</td><td>{dateLabel(item.requestedAt)}</td>
        <td><div className="actions"><button className="primary compact" onClick={() => act(item.id, 'approve')}>Aprovar</button><button className="secondary compact" onClick={() => act(item.id, 'refuse')}>Recusar</button></div></td>
      </tr>)}</Table> : <Empty>Nenhuma solicitação pendente.</Empty>}
    </section>}
    <section className="panel"><div className="section-heading"><h2>{showAdmins ? 'Atribuição de perfil' : 'Usuários cadastrados'}</h2>
      {!showAdmins && <Select aria-label="Situação dos usuários" value={filter} onChange={event => setFilter(event.target.value)}><option value="">Todas as situações</option>{['active', 'invited', 'refused', 'revoked'].map(status => <option key={status} value={status}>{statusNames[status]}</option>)}</Select>}
    </div>{registered.length ? <Table headings={['Nome', 'Cargo', 'Identificador', 'Perfil', 'Situação', 'Ações']}>
      {registered.map(item => <tr key={item.id}><td>{item.name}</td><td>{item.job}</td><td>{item.identifier}</td>
        <td>{showAdmins && canManage(user, item) && item.status === 'active' ? <Select aria-label={'Perfil de ' + item.name} value={item.role} onChange={event => act(item.id, event.target.value)}><option value="surveyor">{roles.surveyor}</option><option value="admin">{roles.admin}</option></Select> : roles[item.role]}</td>
        <td><Badge>{statusNames[item.status]}</Badge></td>
        <td><div className="actions"><button className="text-button" onClick={() => setSelected(item.id)}>Consultar</button>
          {canManage(user, item) && item.status === 'active' && <button className="secondary compact" onClick={() => act(item.id, 'revoke')}>Revogar</button>}
          {canManage(user, item) && item.status === 'revoked' && <button className="secondary compact" onClick={() => act(item.id, 'restore')}>Restaurar</button>}
          {canManage(user, item) && item.status === 'invited' && item.demoToken && <Link to={'/senha/' + item.demoToken}>Convite local</Link>}
        </div></td></tr>)}
    </Table> : <Empty icon={UsersRound}>Nenhum usuário nesta situação.</Empty>}</section>
    {viewed && <Modal title={viewed.name} onClose={() => setSelected('')}><dl className="facts"><div><dt>E-mail</dt><dd>{viewed.email}</dd></div><div><dt>Cargo</dt><dd>{viewed.job}</dd></div><div><dt>Perfil</dt><dd>{roles[viewed.role]}</dd></div><div><dt>Identificador</dt><dd>{viewed.identifier}</dd></div><div><dt>Situação</dt><dd>{statusNames[viewed.status]}</dd></div></dl></Modal>}
  </>
}

export function Catalog({ kind, data, user, refresh }) {
  const ships = kind === 'ships'
  const title = ships ? 'Navios' : 'Portos'
  const singular = ships ? 'navio' : 'porto'
  const fields = ships ? { name: 'Nome', imo: 'IMO', flag: 'Bandeira' } : { name: 'Nome', code: 'Código', location: 'Localização' }
  const [params, setParams] = useSearchParams()
  const [editRecord, setEditing] = useState(null)
  const [message, setMessage] = useState('')
  const editable = user.role !== 'surveyor'
  const editing = editRecord || (editable && params.get('novo') === '1' ? {} : null)
  function close() {
    setEditing(null)
    if (params.has('novo')) setParams({}, { replace: true })
  }
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const rows = data[kind].filter(item => Object.keys(fields).some(key => item[key].toLowerCase().includes(search.trim().toLowerCase())))
  function edit(item) { setEditing(item); setError('') }
  async function save(event) {
    event.preventDefault()
    try {
      const values = Object.fromEntries(Array.from(new FormData(event.currentTarget), ([key, value]) => [key, value.trim()]))
      if (Object.values(values).some(value => !value)) throw new Error('Preencha todos os campos.')
      await services.saveCatalog(kind, { ...editing, ...values })
      refresh()
      close()
      setMessage(ships ? 'Navio salvo.' : 'Porto salvo.')
    } catch (failure) { setError(failure.message) }
  }
  const CatalogIcon = ships ? Ship : Anchor
  return <><Heading icon={CatalogIcon} title={title} description={ships ? 'Gerencie as embarcações disponíveis para vistoria.' : 'Consulte os pontos de operação e suas localizações.'}>{editable && <button className="primary" onClick={() => edit({})}><Plus size={19} /> Cadastrar {singular}</button>}</Heading>
    <Alert type="success">{message}</Alert>
    <section className={'panel catalog-toolbar ' + (ships ? 'fleet-toolbar' : 'port-toolbar')}>
      <div><h2>{ships ? 'Cadastro de embarcações' : 'Rede de portos'}</h2><p>{data[kind].length} {ships ? 'navios cadastrados' : 'portos cadastrados'}</p></div>
      <Field label={'Buscar ' + singular}><span className="search"><Search size={18} /><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={ships ? 'Nome, IMO ou bandeira' : 'Nome, código ou localização'} /></span></Field>
    </section>
    {rows.length ? <div className={ships ? 'fleet-grid' : 'port-list'}>{rows.map(item => <article className="panel catalog-item" key={item.id}>
      <span className="catalog-icon"><CatalogIcon size={25} aria-hidden="true" /></span>
      <div className="catalog-name"><h2>{item.name}</h2>{ships ? <span className="record-code">IMO {item.imo}</span> : <span className="port-location"><MapPin size={16} /> {item.location}</span>}</div>
      {ships ? <p className="catalog-detail"><span>Bandeira</span><strong>{item.flag}</strong></p> : <strong className="record-code">{item.code}</strong>}
      {editable && <button className="secondary compact" aria-label={'Editar ' + item.name} onClick={() => edit(item)}><Pencil size={16} /> Editar</button>}
    </article>)}</div> : <section className="panel"><Empty icon={CatalogIcon} action={search ? <button className="secondary" onClick={() => setSearch('')}>Limpar busca</button> : editable && <button className="primary" onClick={() => edit({})}>Cadastrar {singular}</button>}>{search ? 'Nenhum registro corresponde à busca.' : 'Ainda não há ' + title.toLowerCase() + ' cadastrados.'}</Empty></section>}
    {editing && <Modal title={(editing.id ? 'Editar ' : 'Cadastrar ') + singular} onClose={close}><form className="stack" onSubmit={save}><Alert type="error">{error}</Alert>
      {Object.entries(fields).map(([key, label]) => <Field key={key} label={label}><input name={key} defaultValue={editing[key]} required maxLength={100} /></Field>)}
      <button className="primary">Salvar cadastro</button>
    </form></Modal>}
  </>
}
