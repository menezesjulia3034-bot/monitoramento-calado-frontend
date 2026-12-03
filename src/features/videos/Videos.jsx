import React, { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Camera, FileVideo, ImagePlus, UploadCloud } from 'lucide-react'
import { Alert, Badge, Empty, Field, Heading, Loading, Modal, Select, Table } from '../../components/ui.jsx'
import { makeId, conditions, points, statuses } from '../../services/domain.js'
import { durationOf } from '../../services/media.js'
import { canUpload, deleteAttachment, localAttachments, mediaFor, mediaURL, saveLocalAttachment, uploadAttachment } from '../../services/attachments.js'
import { MissingSurvey } from '../surveys/Surveys.jsx'

const MAX_VIDEO = 150 * 1024 ** 2
const MAX_PHOTO = 20 * 1024 ** 2
const videoTypes = /\.(mp4|mov|webm|m4v)$/i
const captureChecklist = ['Pelo menos três marcas visíveis.', 'Câmera aproximadamente perpendicular ao casco.', 'Drone em voo pairado.', 'Gravação de 30 a 60 segundos.']
const imageTypes = /\.(png|jpe?g|webp|heic|heif)$/i

export function Videos({ data }) {
  const { id, condition } = useParams()
  const survey = data.surveys.find(item => item.id === id)
  if (!survey || !Object.hasOwn(conditions, condition)) return <MissingSurvey />
  return <VideoManager key={id + condition} id={id} condition={condition} editable={survey.status === statuses[0]} processing={survey.status === statuses[1]} />
}

function VideoManager({ id, condition, editable, processing }) {
  const [checks, setChecks] = useState([])
  const [files, setFiles] = useState([])
  const [point, setPoint] = useState('0')
  const [sea, setSea] = useState('')
  const [error, setError] = useState('')
  const [invalid, setInvalid] = useState([])
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [preview, setPreview] = useState(null)
  const [recording, setRecording] = useState(false)
  const [progress, setProgress] = useState({})
  const queue = useRef(new Map())
  const input = useRef()
  const camera = useRef()
  const photos = useRef()

  useEffect(() => {
    let active = true
    const currentQueue = queue.current
    mediaFor(id).then(items => { if (active) setFiles(items.filter(item => item.condition === condition)) })
      .catch(() => { if (active) setError('Não foi possível abrir os anexos da vistoria.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false; currentQueue.forEach(transfer => { transfer.cancelled = true; transfer.task?.cancel() }); currentQueue.clear() }
  }, [id, condition])

  async function pick(selection, kind, recordedDuration) {
    if (!editable || adding) return
    setAdding(true)
    setError('')
    const batchPoint = Number(point)
    const batchSea = sea
    try {
      for (const file of selection) {
        let duration = null
        try {
          const video = kind === 'video'
          if (!(video ? videoTypes : imageTypes).test(file.name)) throw new Error('Formato não aceito.')
          if (!file.size || file.size > (video ? MAX_VIDEO : MAX_PHOTO)) throw new Error(video ? 'O vídeo deve ter até 150 MB e conter dados.' : 'A foto deve ter até 20 MB e conter dados.')
          if (video) {
            duration = await durationOf(file, recordedDuration)
            if (duration < 30 || duration > 60) throw new Error('Duração fora do intervalo de 30 a 60 s.')
          }
          const item = { id: makeId(), surveyId: id, condition, name: file.name, file, point: batchPoint, sea: batchSea, duration, kind, status: 'Selecionado' }
          const stored = localAttachments ? await saveLocalAttachment(item) : item
          setFiles(old => [...old, stored])
        } catch (failure) {
          setInvalid(old => [...old, { id: makeId(), name: file.name, point: batchPoint, duration, reason: failure?.message || 'Não foi possível preparar o arquivo.' }])
        }
      }
    } finally {
      setAdding(false)
    }
  }

  async function persist(item, values) {
    const updated = { ...item, ...values }
    const stored = localAttachments ? await saveLocalAttachment(updated) : updated
    setFiles(old => old.map(entry => entry.id === item.id ? stored : entry))
    return stored
  }

  async function send(item) {
    if (queue.current.has(item.id)) return
    if (item.kind === 'video' && item.sea === '') { setError('Selecione o estado do mar do vídeo antes de enviar.'); return }
    if (item.kind === 'video' && checks.length !== captureChecklist.length && !(item.checklist?.length === captureChecklist.length && item.checklist.every(Boolean))) {
      setError('Confirme todos os itens do checklist antes de enviar o vídeo.')
      return
    }
    const transfer = {}
    queue.current.set(item.id, transfer)
    setError('')
    const checked = { ...item, checklist: item.checklist?.length ? item.checklist : (item.kind === 'video' ? captureChecklist.map(() => true) : []) }
    try {
      if (localAttachments) {
        await persist(checked, { status: 'Validado localmente' })
      } else {
        setProgress(old => ({ ...old, [item.id]: 0 }))
        const uploaded = await uploadAttachment(checked, transfer, percentage => setProgress(old => ({ ...old, [item.id]: percentage })))
        setFiles(old => old.map(entry => entry.id === item.id ? uploaded : entry))
      }
    } catch (failure) {
      if (!transfer.cancelled) setError(failure.message || 'Falha ao enviar. Tente reenviar.')
      setFiles(old => old.map(entry => entry.id === item.id ? { ...checked, status: transfer.cancelled ? 'Aguardando envio' : 'Erro' } : entry))
    } finally {
      queue.current.delete(item.id)
      clearProgress(item.id)
    }
  }

  function clearProgress(fileId) {
    setProgress(old => { const next = { ...old }; delete next[fileId]; return next })
  }

  function cancel(item) {
    const transfer = queue.current.get(item.id)
    if (!transfer || transfer.finalizing) return
    transfer.cancelled = true
    transfer.task?.cancel()
  }

  async function remove(item) {
    try { if (localAttachments || !item.file) await deleteAttachment(item); setFiles(old => old.filter(entry => entry.id !== item.id)) }
    catch { setError('Não foi possível remover o arquivo.') }
  }

  async function update(item, values) {
    try { await persist(item, values) }
    catch { setError('Não foi possível alterar a associação do arquivo.') }
  }

  const back = '/vistorias/' + id + '?etapa=' + (condition === 'arrival' ? 1 : 2)
  const chooser = type => event => { void pick(Array.from(event.target.files), type); event.target.value = '' }
  return <div className="evidence-page">
    <Heading icon={UploadCloud} title={'Vídeos da condição de ' + conditions[condition].toLowerCase()} description={id}><Link className="secondary" to={back}>Voltar à vistoria</Link></Heading>
    {!canUpload && <Alert>Firebase Storage indisponível. Você ainda pode selecionar e conferir os arquivos.</Alert>}
    <Alert type="error">{error}</Alert>
    {editable && <div className="upload-grid">
      <section className="panel recording-guide"><Camera size={25} aria-hidden="true" /><h2>Checklist de captura</h2><p>{checks.length} de {captureChecklist.length} itens conferidos</p><ul className="guidelines">{captureChecklist.map((label, index) => <li key={label}><label className="capture-check"><input type="checkbox" checked={checks.includes(index)} onChange={event => setChecks(old => event.target.checked ? [...old, index] : old.filter(value => value !== index))} />{label}</label></li>)}</ul></section>
      <section className="panel capture-panel">
        <h2>Adicionar evidências</h2><div className="fields">
          <Field label="Ponto de leitura"><Select value={point} onChange={event => setPoint(event.target.value)}>{points.map((name, i) => <option key={name} value={i}>{name}</option>)}</Select></Field>
          <Field label="Estado do mar (Beaufort)"><SeaSelect value={sea} onChange={event => setSea(event.target.value)} /></Field>
        </div>
        <div className={dragging ? "drop-zone dragging" : "drop-zone"} onDragOver={event => { event.preventDefault(); setDragging(true) }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false) }} onDrop={event => { event.preventDefault(); setDragging(false); const items = Array.from(event.dataTransfer.files); void pick(items, 'video') }}>
          <span className="upload-symbol"><UploadCloud size={30} aria-hidden="true" /></span><strong>Arraste o vídeo aqui</strong>
          <p className="muted">MP4, MOV, WEBM ou M4V · até 150 MB</p>
          <div className="actions"><button className="primary" disabled={adding || loading} onClick={() => input.current.click()}><FileVideo size={18} /> Selecionar vídeo</button><button className="secondary" disabled={adding || loading} onClick={() => {
            if (matchMedia('(pointer: coarse)').matches || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) camera.current.click()
            else setRecording(true)
          }}><Camera size={18} /> Gravar com a câmera</button><button className="secondary" disabled={adding || loading} onClick={() => photos.current.click()}><ImagePlus size={18} /> Anexar fotos</button></div>
          <input ref={input} type="file" accept="video/*,.mov,.m4v" multiple hidden onChange={chooser('video')} />
          <input ref={camera} type="file" accept="video/*" capture="environment" hidden onChange={chooser('video')} />
          <input ref={photos} type="file" accept="image/*,.heic,.heif" multiple hidden onChange={chooser('photo')} />
        </div>
        {adding && <Loading />}
      </section>
    </div>}
    <section className="panel evidence-register"><div className="section-heading"><h2>Arquivos desta condição</h2><p className="completion-count">{files.filter(item => item.kind === 'video').length} vídeos · {files.filter(item => item.kind === 'photo').length} fotos</p></div>
      {loading ? <Loading /> : !files.length && !invalid.length ? <Empty>Nenhum arquivo vinculado a esta condição.</Empty> :
        <Table headings={['Arquivo', 'Ponto de leitura', 'Beaufort', 'Validação', 'Envio', 'Ações']}>
          {files.map(item => {
            const sending = progress[item.id] !== undefined
            const completed = ['Enviado', 'Validado localmente'].includes(item.status)
            const alter = editable && !sending && !completed
            return <tr key={item.id}><td><button className="text-button filename" onClick={() => setPreview(item)}>{item.name}</button></td>
              <td>{alter ? <Select aria-label={'Ponto de ' + item.name} value={item.point} onChange={event => update(item, { point: Number(event.target.value) })}>{points.map((name, index) => <option key={name} value={index}>{name}</option>)}</Select> : points[item.point]}</td>
              <td>{item.kind === 'photo' ? '—' : alter ? <SeaSelect aria-label={'Beaufort de ' + item.name} value={item.sea} onChange={event => update(item, { sea: event.target.value })} /> : item.sea}</td>
              <td>{item.kind === 'video' ? item.duration.toFixed(1) + ' s · válido' : 'Foto válida'}</td>
              <td>{sending ? <div className="transfer"><Badge>Enviando</Badge><span>{progress[item.id]}%</span><progress aria-label={'Progresso de ' + item.name} value={progress[item.id]} max="100" /></div> : <Badge>{processing && item.kind === 'video' && item.status === 'Enviado' ? 'Processando' : item.status}</Badge>}</td>
              <td><div className="actions">{sending ? <button className="secondary compact" onClick={() => cancel(item)}>Cancelar</button> : editable && <>{!completed && <button className="primary compact" disabled={!canUpload} onClick={() => send(item)}>{localAttachments ? 'Validar anexo local' : ['Erro','Aguardando envio'].includes(item.status) ? 'Reenviar' : 'Enviar'}</button>}<button className="secondary compact" onClick={() => remove(item)}>Remover</button></>}</div></td></tr>
          })}
          {invalid.map(item => <tr key={item.id}><td className="filename">{item.name}</td><td>{points[item.point]}</td><td>—</td><td>{item.duration == null ? '' : item.duration.toFixed(1) + ' s · '}{item.reason}</td><td><Badge>Erro</Badge></td><td><button className="secondary compact" onClick={() => setInvalid(old => old.filter(row => row.id !== item.id))}>Remover</button></td></tr>)}
        </Table>}
    </section>
    {editable && <div className="page-actions"><Link className="secondary" to={back}>Voltar à vistoria</Link><Link className="primary" to={back}>Concluir vídeos</Link></div>}
    {recording && <Modal title="Gravar com a câmera" onClose={() => setRecording(false)}><CameraRecorder onRecorded={(file, duration) => {
      setRecording(false)
      void pick([file], 'video', duration)
    }} onSelect={() => { setRecording(false); input.current.click() }} /></Modal>}
    {preview && <Modal title={preview.name} overlay="media-dialog" onClose={() => setPreview(null)}><MediaPreview item={preview} /></Modal>}
  </div>
}

function SeaSelect(props) {
  return <Select {...props}><option value="">Selecione a força (0–12)</option>{Array.from({ length: 13 }, (_, index) => <option value={String(index)} key={index}>{index === 0 ? '0 · Calmaria' : index}</option>)}</Select>
}

function MediaPreview({ item }) {
  const [url, setUrl] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let active = true
    let source
    mediaURL(item).then(value => {
      source = value
      if (active) setUrl(value)
      else URL.revokeObjectURL(value)
    }).catch(() => { if (active) setError(true) })
    return () => { active = false; if (source) URL.revokeObjectURL(source) }
  }, [item])
  if (error && !url) return <Alert type="error">Não foi possível abrir o arquivo.</Alert>
  if (!url) return <Loading />
  if (error) return <><Alert>O navegador não consegue pré-visualizar este formato.</Alert><a download={item.name} href={url}>Baixar arquivo original</a></>
  return item.kind === 'video' ? <video src={url} controls playsInline onError={() => setError(true)} /> : <img src={url} alt={item.name} onError={() => setError(true)} />
}

function CameraRecorder({ onRecorded, onSelect }) {
  const video = useRef(null)
  const stream = useRef(null)
  const recorder = useRef(null)
  const timer = useRef(null)
  const stopRecording = useRef(null)
  const active = useRef(true)
  const [state, setState] = useState('idle')
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => () => {
    active.current = false
    clearInterval(timer.current)
    if (recorder.current?.state === 'recording') recorder.current.stop()
    stream.current?.getTracks().forEach(track => track.stop())
  }, [])

  async function start() {
    setState('opening')
    setError('')
    try {
      const capture = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      if (!active.current) { capture.getTracks().forEach(track => track.stop()); return }
      stream.current = capture
      video.current.srcObject = capture
      const instance = new MediaRecorder(capture)
      const chunks = []
      instance.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      let began
      let elapsed
      const finish = () => {
        if (instance.state !== 'recording') return
        elapsed = (performance.now() - began) / 1000
        clearInterval(timer.current)
        instance.stop()
      }
      instance.onstop = () => {
        capture.getTracks().forEach(track => track.stop())
        if (!active.current) return
        if (!chunks.length) { setState('idle'); setError('A câmera não retornou um vídeo.'); return }
        const type = instance.mimeType || chunks[0].type
        const extension = type.includes('mp4') ? 'mp4' : 'webm'
        onRecorded(new File(chunks, 'gravacao-' + Date.now() + '.' + extension, { type }), elapsed)
      }
      recorder.current = instance
      instance.start()
      began = performance.now()
      timer.current = setInterval(() => {
        const time = (performance.now() - began) / 1000
        setSeconds(Math.min(60, Math.floor(time)))
        if (time >= 59.8) finish()
      }, 150)
      stopRecording.current = finish
      setState('recording')
    } catch {
      stream.current?.getTracks().forEach(track => track.stop())
      if (active.current) { setState('idle'); setError('Não foi possível acessar a câmera. Verifique a permissão ou selecione um arquivo.') }
    }
  }
  return <div className="stack">
    <Alert type="error">{error}</Alert>
    <video ref={video} autoPlay muted playsInline hidden={state !== 'recording'} />
    <p>{state === 'recording' ? 'Gravando · ' + seconds + ' s' : 'Grave pelo menos 30 segundos. A gravação para ao atingir 60 segundos.'}</p>
    <div className="actions">
      {state === 'recording' ? <button className="primary" disabled={seconds < 30} onClick={() => stopRecording.current?.()}>Concluir gravação</button> :
        <><button className="primary" disabled={state === 'opening'} onClick={start}>{state === 'opening' ? 'Abrindo câmera…' : 'Iniciar gravação'}</button><button className="secondary" onClick={onSelect}>Selecionar arquivo</button></>}
    </div>
  </div>
}
