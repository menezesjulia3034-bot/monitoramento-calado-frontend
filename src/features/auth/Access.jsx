import React, { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Alert, Brand, Field } from '../../components/ui.jsx'
import { services } from '../../services/index.js'

export function Access({ mode = 'login', onLogin, onPasswordSet, initialError }) {
  const { token } = useParams()
  const actionCode = new URLSearchParams(window.location.search).get('oobCode')
  const navigate = useNavigate()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm()
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [link, setLink] = useState(null)
  const demo = import.meta.env.VITE_DATA_MODE === 'demo'
  const login = mode === 'login'
  const request = mode === 'request'
  const reset = mode === 'reset'
  const title = login ? 'Acesse sua conta' : request ? 'Solicitar acesso' : reset ? 'Definir senha' : 'Recuperar senha'

  async function submit(values) {
    setError('')
    try {
      if (login) {
        await services.login(values.email, values.password)
        await onLogin()
        navigate('/inicio', { replace: true })
      } else if (request) {
        await services.requestAccess(values)
        setSent(true)
      } else if (reset) {
        await services.setPassword(actionCode || token, values.password)
        onPasswordSet?.()
        setSent(true)
      } else {
        setLink(await services.recovery(values.email))
        setSent(true)
      }
    } catch (failure) {
      setError(failure.message)
    }
  }

  return <main className={'access ' + (login ? 'split' : 'single')}>
    {login && <div className="maritime"><Brand /><div><p className="auth-caption">Monitoramento de calado</p><h1>Vistorias marítimas<br />e medição de calado.</h1></div></div>}
    <div className="access-side"><section className="access-form">
      {!login && <Brand />}
      <span className="access-icon">{request ? <ShieldCheck size={25} /> : <LockKeyhole size={25} />}</span>
      <h2>{title}</h2>
      <p>{login ? 'Entre com suas credenciais para acessar o sistema.' : request ? 'Um administrador vai analisar o pedido. Após a liberação, você poderá definir sua senha pelo convite.' : reset ? 'Escolha uma senha com pelo menos oito caracteres.' : 'Informe o e-mail associado à sua conta.'}</p>
      <Alert type="error">{error || initialError || (login && !services.configured ? 'Configure o Firebase Auth e o endereço da API para acessar o ambiente operacional.' : '')}</Alert>
      {sent ? <><Alert type="success">{request ? 'Solicitação enviada. Sua conta depende de aprovação.' : reset ? 'Senha definida. Você já pode entrar.' : demo ? 'Solicitação registrada. Abra o link local quando ele estiver disponível.' : 'Se a conta estiver habilitada, você receberá instruções por e-mail.'}</Alert>{link && <Link to={'/senha/' + link}>Abrir link local de recuperação</Link>}</> :
        <form onSubmit={handleSubmit(submit)} className="stack">
          {request && <Field label="Nome completo" error={errors.name?.message}><input autoComplete="name" required {...register('name', { validate: value => Boolean(value.trim()) || 'Preencha este campo.' })} /></Field>}
          {!reset && <Field label="E-mail"><input type="email" autoComplete="email" placeholder="nome@empresa.com" required {...register('email')} /></Field>}
          {request && <><Field label="Cargo" error={errors.job?.message}><input required {...register('job', { validate: value => Boolean(value.trim()) || 'Preencha este campo.' })} /></Field><Field label="Identificador" error={errors.identifier?.message}><input required placeholder="Matrícula, CPF ou código único" {...register('identifier', { validate: value => Boolean(value.trim()) || 'Preencha este campo.' })} /></Field></>}
          {(login || reset) && <Field label="Senha"><span className="password"><input type={show ? 'text' : 'password'} autoComplete={reset ? 'new-password' : 'current-password'} minLength={reset ? 8 : undefined} placeholder="Digite sua senha" required {...register('password')} /><button type="button" aria-label={show ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShow(!show)}>{show ? <EyeOff size={19} /> : <Eye size={19} />}</button></span></Field>}
          {login && <Link to="/recuperar" className="reset-link">Esqueci minha senha</Link>}
          <button disabled={isSubmitting} className="primary">{isSubmitting ? 'Aguarde…' : login ? 'Entrar' : request ? 'Enviar solicitação' : reset ? 'Salvar senha' : 'Solicitar recuperação'}</button>
        </form>}
      <div className="access-footer">{login ? <>Precisa de acesso? <Link to="/solicitar">Solicitar acesso</Link></> : actionCode ? <a href={window.location.pathname + '#/login'}>Voltar ao login</a> : <Link to="/login">Voltar ao login</Link>}</div>
    </section></div>
  </main>
}
