import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Pencil, UserRound } from 'lucide-react'
import { Alert, Badge, Field, Modal } from '../../components/ui.jsx'
import { dateLabel, roles } from '../../services/domain.js'
import { profileFields } from '../../utils/validation.js'

export const accountStatuses = { pending: 'Pendente', active: 'Ativo', revoked: 'Revogado', refused: 'Recusado', invited: 'Aguardando ativação' }

export function initials(name) {
  return (name || '').trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0] || '').join('').toLocaleUpperCase('pt-BR')
}

export function ProfileDialog({ record, onClose, save, personal = false, startEditing = false }) {
  const [editing, setEditing] = useState(startEditing)
  const [message, setMessage] = useState('')
  return <Modal title={personal ? 'Meu perfil' : 'Dados do usuário'} overlay="profile-dialog" onClose={onClose}>
    <div className="profile-card"><span className="avatar">{initials(record.name) || <UserRound size={20} />}</span><div>
      <strong>{record.name}</strong><p>{roles[record.role]}</p>
    </div><Badge>{accountStatuses[record.status]}</Badge></div>
    <Alert type="success">{message}</Alert>
    {editing ? <ProfileForm record={record} cancel={() => setEditing(false)} save={async values => {
      await save(values)
      setEditing(false)
      setMessage('Dados atualizados.')
    }} /> : <>
      <dl className="facts profile-facts">
        <div><dt>E-mail de acesso</dt><dd>{record.email || '—'}</dd></div>
        <div><dt>Cargo profissional</dt><dd>{record.job || '—'}</dd></div>
        <div><dt>Identificador</dt><dd>{record.identifier || '—'}</dd></div>
        {record.requestedAt && <div><dt>Solicitação em</dt><dd>{dateLabel(record.requestedAt)}</dd></div>}
      </dl>
      {save && <button className="secondary" onClick={() => { setMessage(''); setEditing(true) }}><Pencil size={16} /> Editar dados</button>}
    </>}
  </Modal>
}

function ProfileForm({ record, save, cancel }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    defaultValues: Object.fromEntries(Object.keys(profileFields).map(key => [key, record[key] || ''])),
  })
  const [error, setError] = useState('')
  async function submit(values) {
    setError('')
    try { await save(values) }
    catch (failure) { setError(failure.message) }
  }
  return <form className="stack" onSubmit={handleSubmit(submit)} noValidate>
    <Alert type="error">{error}</Alert>
    {Object.entries(profileFields).map(([key, label]) => <Field key={key} label={label} error={errors[key]?.message}>
      <input maxLength={120} autoComplete={key === 'name' ? 'name' : key === 'job' ? 'organization-title' : 'off'}
        {...register(key, { validate: value => Boolean(value.trim()) || 'Preencha este campo.' })} />
    </Field>)}
    <div className="actions"><button type="submit" className="primary" disabled={isSubmitting}>{isSubmitting ? 'Salvando…' : 'Salvar dados'}</button><button type="button" className="secondary" onClick={cancel} disabled={isSubmitting}>Cancelar</button></div>
  </form>
}
