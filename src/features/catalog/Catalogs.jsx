import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import { catalogRule, dimensions, portFields, shipFields } from '../../utils/validation.js'
import { Link, useSearchParams } from 'react-router-dom'
import { Anchor, FileText, MapPin, Pencil, Plus, Search, ShieldCheck, Ship, Trash2, UsersRound } from 'lucide-react'
import { Alert, Badge, Empty, Field, Heading, Modal, Select, Table } from '../../components/ui.jsx'
import { canManage, dateLabel, roles } from '../../services/domain.js'
import { accountStatuses as statusNames, initials, ProfileDialog } from '../auth/Profile.jsx'
import { services } from '../../services/index.js'

export function Users({ data, user, refresh }) {
  const [error, setError] = useState('')
  const [selected, setSelected] = useState('')
  const [editSelected, setEditSelected] = useState(false)
  const [filter, setFilter] = useState('')
  const [message, setMessage] = useState('')
  const [showAdmins, setShowAdmins] = useState(false)
  const viewed = data.users.find(item => item.id === selected)
  const [busy, setBusy] = useState(false)
  async function act(id, action) {
    setBusy(true)
    try { await services.updateUser(id, action); await refresh(); setError(''); setMessage('Acesso atualizado.') }
    catch (failure) { setError(failure.message); setMessage('') }
    finally { setBusy(false) }
  }
  function openProfile(id, editing = false) { setEditSelected(editing); setSelected(id) }
  const pending = data.users.filter(item => item.status === 'pending')
  const registered = data.users.filter(item => item.status !== 'pending' && (showAdmins ? ['admin', 'super'].includes(item.role) : !filter || item.status === filter))
  return <div className="users-page">
    <Heading icon={showAdmins ? ShieldCheck : UsersRound} title={showAdmins ? 'Administradores' : 'Usuários'} description={showAdmins ? 'Defina e gerencie os perfis administrativos.' : 'Analise solicitações e gerencie o acesso ao Draftline.'}>
      {user.role === 'super' && <button className="secondary" onClick={() => setShowAdmins(!showAdmins)}>{showAdmins ? 'Voltar a usuários' : 'Gerenciar administradores'}</button>}
    </Heading>
    <Alert type="error">{error}</Alert><Alert type="success">{message}</Alert>
    {!showAdmins && <div className="user-summary">{[['Solicitações pendentes', 'pending'], ['Usuários ativos', 'active'], ['Acessos revogados', 'revoked']].map(([label, status]) =>
      <div key={status}><strong>{data.users.filter(item => item.status === status).length}</strong><span>{label}</span></div>)}</div>}
    {!showAdmins && <section className="panel"><h2>Solicitações pendentes</h2>
      {pending.length ? <Table headings={['Nome', 'E-mail', 'Cargo', 'Identificador', 'Pedido em', 'Ações']}>{pending.map(item => <tr key={item.id}>
        <td><strong>{item.name}</strong></td><td>{item.email}</td><td>{item.job}</td><td>{item.identifier}</td><td>{dateLabel(item.requestedAt)}</td>
        <td><div className="actions"><button className="text-button" onClick={() => openProfile(item.id)}>Consultar</button><button disabled={busy} className="primary compact" onClick={() => act(item.id, 'approve')}>Aprovar</button><button disabled={busy} className="secondary compact" onClick={() => act(item.id, 'refuse')}>Recusar</button></div></td>
      </tr>)}</Table> : <Empty>Nenhuma solicitação pendente.</Empty>}
    </section>}
    <section className="panel"><div className="section-heading"><h2>{showAdmins ? 'Atribuição de perfil' : 'Usuários cadastrados'}</h2>
      {!showAdmins && <Select aria-label="Situação dos usuários" value={filter} onChange={event => setFilter(event.target.value)}><option value="">Todas as situações</option>{['active', 'invited', 'refused', 'revoked'].map(status => <option key={status} value={status}>{statusNames[status]}</option>)}</Select>}
    </div>{registered.length ? <Table headings={['Nome', 'Cargo', 'Identificador', 'Perfil', 'Situação', 'Ações']}>
      {registered.map(item => <tr key={item.id}><td><span className="account-cell"><span className="avatar" aria-hidden="true">{initials(item.name)}</span><span><strong>{item.name}</strong><small>{item.email}</small></span></span></td><td>{item.job}</td><td>{item.identifier}</td>
        <td>{user.role === 'super' && canManage(user, item) && item.status === 'active' ? <Select disabled={busy} aria-label={'Perfil de ' + item.name} value={item.role} onChange={event => act(item.id, event.target.value)}><option value="surveyor">{roles.surveyor}</option><option value="admin">{roles.admin}</option></Select> : roles[item.role]}</td>
        <td><Badge>{statusNames[item.status]}</Badge></td>
        <td><div className="actions account-actions"><button className="text-button" onClick={() => openProfile(item.id)}>Consultar</button>
          {canManage(user, item) && <button className="text-button" onClick={() => openProfile(item.id, true)}><Pencil size={15} aria-hidden="true" /> Editar<span className="sr-only"> {item.name}</span></button>}
          {canManage(user, item) && item.status === 'active' && <button disabled={busy} className="secondary compact" onClick={() => act(item.id, 'revoke')}>Revogar</button>}
          {canManage(user, item) && item.status === 'revoked' && <button disabled={busy} className="secondary compact" onClick={() => act(item.id, 'restore')}>Restaurar</button>}
          {canManage(user, item) && item.status === 'invited' && item.demoToken && <Link to={'/senha/' + item.demoToken}>Convite local</Link>}
        </div></td></tr>)}
    </Table> : <Empty icon={UsersRound}>Nenhum usuário nesta situação.</Empty>}</section>
    {viewed && <ProfileDialog key={viewed.id} record={viewed} startEditing={editSelected && canManage(user, viewed)} onClose={() => setSelected('')} save={canManage(user, viewed) ? async values => {
      await services.editUser(viewed.id, values)
      await refresh()
    } : undefined} />}
  </div>
}

export function Catalog({ kind, data, user, refresh }) {
  const ships = kind === 'ships'
  const title = ships ? 'Navios' : 'Portos'
  const singular = ships ? 'navio' : 'porto'
  const fields = ships ? shipFields : portFields
  const [selected, setSelected] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [page, setPage] = useState(1)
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
  const rows = data[kind].filter(item => Object.keys(fields).some(key => String(item[key] ?? '').toLowerCase().includes(search.trim().toLowerCase())))
  const pages = Math.max(1, Math.ceil(rows.length / 8))
  const current = Math.min(page, pages)
  function edit(item) { setEditing(item); setError('') }
  async function save(values, file) {
    await services.saveCatalog(kind, { ...editing, ...values }, file)
    await refresh()
    close()
    setMessage(ships ? 'Navio salvo.' : 'Porto salvo.')
  }
  async function remove() {
    try {
      await services.deleteCatalog(kind, deleting.id)
      await refresh()
      setDeleting(null)
      setMessage('Cadastro excluído.')
    } catch (failure) { setError(failure.message) }
  }
  async function download(record) {
    try {
      if (!services.hydrostatics) throw new Error('Arquivo indisponível.')
      const blob = await services.hydrostatics(record)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = record.hydrostatics.name
      anchor.click()
      setTimeout(() => URL.revokeObjectURL(url), 3000)
    } catch (failure) { setError(failure.message) }
  }
  const CatalogIcon = ships ? Ship : Anchor
  return <div className="catalog-page"><Heading icon={CatalogIcon} title={title} description={ships ? 'Gerencie as embarcações disponíveis para vistoria.' : 'Consulte os pontos de operação e suas localizações.'}>{editable && <button className="primary" onClick={() => edit({})}><Plus size={19} /> Cadastrar {singular}</button>}</Heading>
    <Alert type="success">{message}</Alert>
    <section className={'panel catalog-toolbar ' + (ships ? 'fleet-toolbar' : 'port-toolbar')}>
      <div><h2>{ships ? 'Cadastro de embarcações' : 'Rede de portos'}</h2><p>{data[kind].length} {ships ? 'navios cadastrados' : 'portos cadastrados'}</p></div>
      <Field label={'Buscar ' + singular}><span className="search"><Search size={18} /><input type="search" value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} placeholder={ships ? 'Nome, IMO ou bandeira' : 'Nome, código ou localização'} /></span></Field>
    </section>
    {rows.length ? <div className="registry-grid">{rows.slice((current - 1) * 8, current * 8).map(item => <article className={'panel registry-card ' + (ships ? 'ship-card' : 'port-card')} key={item.id}>
      <header><span className="catalog-icon"><CatalogIcon size={23} aria-hidden="true" /></span><div className="catalog-name"><h2>{item.name}</h2>{(ships ? item.imo : item.code) && <span className="record-code">{ships ? 'IMO ' + item.imo : item.code}</span>}</div></header>
      {ships ? <>
        <dl className="registry-details">{[['flag', 'Bandeira'], ['type', 'Tipo'], ...dimensions.map(key => [key, shipFields[key]])].filter(([key]) => item[key]).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{item[key]}</dd></div>)}</dl>
        {item.markings && <div className="registry-markings"><span>Marcação do calado</span><p>{item.markings}</p></div>}
        {item.hydrostatics?.name && <div className="registry-file"><FileText size={16} aria-hidden="true" /><span>Tabelas hidrostáticas · {item.hydrostatics.name}</span></div>}
      </> : item.location && <p className="port-location"><MapPin size={18} />{item.location}</p>}
      <footer className="actions"><button className="secondary compact" onClick={() => { setError(''); setSelected(item) }}>Consultar</button>
        {editable && <><button className="text-button" aria-label={'Editar ' + item.name} onClick={() => edit(item)}><Pencil size={16} /> Editar</button>
          <button className="icon-button delete-action" aria-label={'Excluir ' + item.name} onClick={() => { setDeleting(item); setError('') }}><Trash2 size={17} /></button></>}
      </footer>
    </article>)}</div> : <section className="panel"><Empty icon={CatalogIcon} action={search ? <button className="secondary" onClick={() => setSearch('')}>Limpar busca</button> : editable && <button className="primary" onClick={() => edit({})}>Cadastrar {singular}</button>}>{search ? 'Nenhum registro corresponde à busca.' : 'Ainda não há ' + title.toLowerCase() + ' cadastrados.'}</Empty></section>}
    {rows.length > 0 && <div className="pagination"><span>Página {current} de {pages} · {rows.length} registros</span><div className="actions"><button className="secondary" disabled={current === 1} onClick={() => setPage(current - 1)}>Anterior</button><button className="secondary" disabled={current === pages} onClick={() => setPage(current + 1)}>Próxima</button></div></div>}
    {selected && <Modal title={selected.name} onClose={() => setSelected(null)}><Alert type="error">{error}</Alert><dl className="facts">{Object.entries(fields).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{selected[key] || '—'}</dd></div>)}</dl>
      {selected.hydrostatics && <button className="secondary" onClick={() => download(selected)}>{selected.hydrostatics.name}</button>}
      {editable && <button className="secondary" onClick={() => { setDeleting(selected); setSelected(null) }}>Excluir cadastro</button>}
    </Modal>}
    {deleting && <Modal title={'Excluir ' + deleting.name + '?'} onClose={() => { setDeleting(null); setError('') }}><Alert type="error">{error}</Alert><p>Confirme a exclusão deste cadastro.</p><button className="primary" onClick={remove}>Confirmar exclusão</button></Modal>}
    {editing && <Modal title={(editing.id ? 'Editar ' : 'Cadastrar ') + singular} onClose={close}><CatalogForm fields={fields} record={editing} ships={ships} save={save} /></Modal>}
  </div>
}

function CatalogForm({ fields, record, ships, save }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ defaultValues: Object.fromEntries(Object.keys(fields).map(key => [key, record[key] ?? ''])) })
  const [failure, setFailure] = useState('')
  async function submit({ hydrostatics, ...values }) {
    try {
      const file = hydrostatics?.[0]
      if (file && (!file.size || file.size > 20 * 1024 ** 2)) throw new Error('O anexo precisa conter dados e ter até 20 MB.')
      await save(Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()])), file)
    } catch (error) { setFailure(error.message) }
  }
  return <form className="stack" onSubmit={handleSubmit(submit)} noValidate>
    <Alert type="error">{failure}</Alert>
    {Object.entries(fields).map(([key, label]) => <Field key={key} label={label} error={errors[key]?.message}><input maxLength={key === 'markings' ? 500 : 100} inputMode={dimensions.includes(key) ? 'decimal' : key === 'imo' ? 'numeric' : undefined} {...register(key, { validate: catalogRule(key) })} /></Field>)}
    {ships && <Field label="Tabelas hidrostáticas (até 20 MB)"><input type="file" {...register('hydrostatics')} /></Field>}
    <button className="primary" disabled={isSubmitting}>Salvar cadastro</button>
  </form>
}
