import React, { useState } from 'react'
import { ChartNoAxesCombined, Crosshair, Eye, EyeOff, LoaderCircle, LockKeyhole, LogIn, Mail, ShieldCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { Alert, Field } from '../../components/ui.jsx'
import { services } from '../../services/index.js'
import './login.css'

const logo = import.meta.env.BASE_URL + 'draftline-icon.png'
const benefits = [
  [Crosshair, 'Precisão nos dados'],
  [ShieldCheck, 'Segurança nas operações'],
  [ChartNoAxesCombined, 'Operação mais eficiente'],
]

export function Login({ onLogin, initialError }) {
  const navigate = useNavigate()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ defaultValues: { remember: true } })
  const [showPassword, setShowPassword] = useState(false)
  const [action, setAction] = useState('standard')
  const [error, setError] = useState('')

  async function submit(values, event) {
    const entry = event.nativeEvent.submitter?.value || 'standard'
    setAction(entry)
    setError('')
    try {
      await services.login(values.email, values.password, { remember: values.remember, administrative: entry === 'administrative' })
      await onLogin()
      navigate('/inicio', { replace: true })
    } catch (failure) {
      setError(failure.message)
    }
  }

  return <main className="login-page">
    <div className="login-current" aria-hidden="true" />
    <section className="login-intro" aria-labelledby="login-promise">
      <div className="login-brand"><img src={logo} alt="" width="64" height="64" /><div><strong>DRAFTLINE</strong><span>VESSEL DRAFT MONITORING</span></div></div>
      <div className="login-promise">
        <p className="login-headline" id="login-promise">Precisão em<br />cada <em>medição.</em></p>
        <p>Monitoramento de calado com tecnologia, segurança e confiabilidade.</p>
      </div>
      <ul className="login-benefits">
        {benefits.map(([Icon, label]) => <li key={label}><Icon size={28} aria-hidden="true" /><span>{label}.</span></li>)}
      </ul>
    </section>

    <section className="login-card" aria-labelledby="login-title">
      <div className="login-emblem" aria-hidden="true"><img src={logo} alt="" width="46" height="46" /></div>
      <h1 id="login-title">Acesse sua conta</h1>
      <p className="login-caption">Entre com suas credenciais para acessar o sistema.</p>
      <Alert type="error">{error || initialError || (!services.configured ? 'Configure o Firebase Auth e o endereço da API para acessar o ambiente operacional.' : '')}</Alert>
      <form className="login-fields" onSubmit={handleSubmit(submit, () => setError(''))} noValidate>
        <Field label="E-mail" error={errors.email?.message}>
          <span className="login-control">
            <Mail aria-hidden="true" size={20} />
            <input type="email" autoComplete="username" placeholder="nome@empresa.com" required
              {...register('email', { required: 'Informe seu e-mail.', validate: value => /^[^\s@]+@[^\s@]+$/.test(value.trim()) || 'Informe um e-mail válido.' })} />
          </span>
        </Field>
        <Field label="Senha" error={errors.password?.message}>
          <span className="login-control login-password">
            <LockKeyhole aria-hidden="true" size={20} />
            <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Digite sua senha" required
              {...register('password', { required: 'Informe sua senha.' })} />
            <button type="button" className="login-reveal" aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShowPassword(value => !value)}>
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </span>
        </Field>
        <div className="login-options">
          <label><input type="checkbox" {...register('remember')} /> Lembrar meu acesso</label>
          <Link to="/recuperar">Esqueceu sua senha?</Link>
        </div>
        <button type="submit" value="standard" className="primary login-submit" disabled={isSubmitting}>
          {isSubmitting && action === 'standard' ? <><LoaderCircle className="spin" size={20} /> Entrando…</> : <><LogIn size={20} aria-hidden="true" /> Entrar</>}
        </button>
        <div className="login-divider">ou</div>
        <button type="submit" value="administrative" className="secondary login-admin" disabled={isSubmitting}>
          {isSubmitting && action === 'administrative' ? <><LoaderCircle className="spin" size={19} /> Verificando acesso…</> : <><ShieldCheck size={19} aria-hidden="true" /> Acesso administrativo</>}
        </button>
      </form>
      <Link className="login-request" to="/solicitar"><Mail size={17} aria-hidden="true" /> Solicitar acesso</Link>
    </section>
  </main>
}
