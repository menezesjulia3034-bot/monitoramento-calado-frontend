import React, { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Alert, Brand, Field } from '../ui.jsx'
import { services } from '../services/index.js'

export function Access({ mode = 'login', onLogin, onPasswordSet }) {
  const { token } = useParams()
  const navigate = useNavigate()
  const { register, handleSubmit, formState: { isSubmitting } } = useForm()
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [link, setLink] = useState(null)
  const login = mode === 'login'
  const request = mode === 'request'
  const reset = mode === 'reset'
  const title = login ? 'Acesse sua conta' : request ? 'Solicitar acesso' : reset ? 'Definir senha' : 'Recuperar senha'

  async function submit(values) {
    setError('')
    try {
      if (login) {
        await services.login(values.email, values.password)
        onLogin()
        navigate('/inicio', { replace: true })
      } else if (request) {
        await services.requestAccess(values)
        setSent(true)
      } else if (reset) {
        await services.setPassword(token, values.password)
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
    {login && <div className="maritime"><Brand /><div><p className="auth-caption">Monitoramento de calado</p><h1>Precision in<br />every measurement.</h1></div></div>}
    <div className="access-side"><section className="access-form">
      {!login && <Brand />}
      <span className="access-icon">{request ? <ShieldCheck size={25} /> : <LockKeyhole size={25} />}</span>
      <h2>{title}</h2>
      <p>{login ? 'Entre com suas credenciais para acessar o sistema.' : request ? 'Um administrador vai analisar o pedido. Após a liberação, você poderá definir sua senha pelo convite.' : reset ? 'Escolha uma senha com pelo menos oito caracteres.' : 'Informe o e-mail associado à sua conta.'}</p>
      <Alert type="error">{error}</Alert>
      {sent ? <><Alert type="success">{request ? 'Solicitação enviada. Sua conta depende de aprovação.' : reset ? 'Senha definida. Você já pode entrar.' : 'Solicitação registrada. No modo local, nenhum e-mail é enviado.'}</Alert>{link && <Link to={'/senha/' + link}>Abrir link local de recuperação</Link>}</> :
        <form onSubmit={handleSubmit(submit)} className="stack">
          {request && <Field label="Nome completo"><input autoComplete="name" required {...register('name')} /></Field>}
          {!reset && <Field label="E-mail"><input type="email" autoComplete="email" placeholder="nome@empresa.com" required {...register('email')} /></Field>}
          {request && <><Field label="Cargo"><input required {...register('job')} /></Field><Field label="Identificador"><input required placeholder="Matrícula, CPF ou código único" {...register('identifier')} /></Field></>}
          {(login || reset) && <Field label="Senha"><span className="password"><input type={show ? 'text' : 'password'} autoComplete={reset ? 'new-password' : 'current-password'} minLength={reset ? 8 : undefined} placeholder="Digite sua senha" required {...register('password')} /><button type="button" aria-label={show ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShow(!show)}>{show ? <EyeOff size={19} /> : <Eye size={19} />}</button></span></Field>}
          {login && <Link to="/recuperar" className="reset-link">Esqueci minha senha</Link>}
          <button disabled={isSubmitting} className="primary">{isSubmitting ? 'Aguarde…' : login ? 'Entrar' : request ? 'Enviar solicitação' : reset ? 'Salvar senha' : 'Solicitar recuperação'}</button>
        </form>}
      <div className="access-footer">{login ? <>Precisa de acesso? <Link to="/solicitar">Solicitar acesso</Link></> : <Link to="/login">Voltar ao login</Link>}</div>
      <details className="demo-access"><summary>Ambiente demonstrativo</summary>{login ? <><p>Senha das contas iniciais: <strong>Draftline2026</strong></p><ul><li>Superadministrador: super@draftline.demo</li><li>Administrador: admin@draftline.demo</li><li>Medição: medicao@draftline.demo</li></ul></> : <p>Os dados ficam neste navegador. Os links de convite e recuperação são locais.</p>}</details>
    </section></div>
  </main>
}
