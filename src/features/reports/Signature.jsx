import React, { useRef, useState } from 'react'
import { Alert, Field } from '../../components/ui.jsx'
import { services } from '../../services/index.js'

export function SignatureForm({ surveyId, refresh }) {
  const canvas = useRef(null)
  const pointer = useRef(null)
  const [drawn, setDrawn] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  function point(event) {
    const { left, top, width, height } = canvas.current.getBoundingClientRect()
    return [(event.clientX - left) * canvas.current.width / width, (event.clientY - top) * canvas.current.height / height]
  }
  function start(event) {
    if (busy || pointer.current != null || event.button !== 0) return
    pointer.current = event.pointerId
    canvas.current.setPointerCapture(event.pointerId)
    const context = canvas.current.getContext('2d')
    context.beginPath()
    context.moveTo(...point(event))
    context.lineWidth = 4
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.strokeStyle = '#10243F'
  }
  function draw(event) {
    if (pointer.current !== event.pointerId) return
    const context = canvas.current.getContext('2d')
    context.lineTo(...point(event))
    context.stroke()
    setDrawn(true)
  }
  function finish(event) {
    if (pointer.current === event.pointerId) pointer.current = null
  }
  async function submit(event) {
    event.preventDefault()
    if (busy || !drawn || !accepted) return
    const password = new FormData(event.currentTarget).get('password')
    setBusy(true)
    setError('')
    try {
      await services.sign(surveyId, { password, drawing: canvas.current.toDataURL('image/png'), accepted })
      await refresh()
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  return <form className="stack print-hide signature-form" onSubmit={submit}>
    <Alert type="error">{error}</Alert>
    <p>{services.mode === 'demo' ? 'A assinatura será registrada localmente. Confirme sua identidade com a senha da conta.' : 'Confirme sua identidade com a senha da conta.'}</p>
    <Field label="Senha da conta"><input type="password" name="password" autoComplete="current-password" required /></Field>
    <div className="signature-paper"><span>Desenhe com dedo, caneta ou mouse</span><canvas ref={canvas} width={650} height={250} aria-label="Área para desenhar a assinatura" onPointerDown={start} onPointerMove={draw} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>Área para desenhar a assinatura.</canvas></div>
    <button type="button" className="secondary" disabled={!drawn || busy} onClick={() => { canvas.current.getContext('2d').clearRect(0, 0, 650, 250); setDrawn(false) }}>Limpar assinatura</button>
    <label className="capture-check"><input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} /> Li o relatório e aceito assinar seu conteúdo.</label>
    <button className="primary" disabled={!drawn || !accepted || busy}>{busy ? 'Confirmando…' : services.mode === 'demo' ? 'Confirmar assinatura local' : 'Confirmar assinatura'}</button>
  </form>
}
