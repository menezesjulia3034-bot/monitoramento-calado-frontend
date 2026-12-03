import React, { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Download, FileSpreadsheet, FileText, PenLine, Printer } from 'lucide-react'
import { Alert, Modal } from '../../components/ui.jsx'
import { services } from '../../services/index.js'
import { statuses } from '../../services/domain.js'
import { hasDocument } from '../../services/measurements.js'
import { demoPDF, downloadBlob, exportWorkbook } from '../../utils/documents.js'
import { SignatureForm } from './Signature.jsx'
import { TechnicalDocument } from './TechnicalDocument.jsx'
import { MissingSurvey } from '../surveys/Surveys.jsx'

export function Report({ data, refresh }) {
  const { id } = useParams()
  const survey = data.surveys.find(item => item.id === id)
  const demo = services.mode === 'demo'
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const cachedPDF = useRef(null)
  useEffect(() => () => { if (preview.startsWith('blob:')) URL.revokeObjectURL(preview) }, [preview])
  if (!survey || !hasDocument(survey, demo)) return <MissingSurvey />
  const filename = id + (demo ? '-demonstracao.pdf' : '.pdf')

  function documentPDF() {
    if (cachedPDF.current?.survey === survey && cachedPDF.current?.data === data) return cachedPDF.current.promise
    const promise = demo ? demoPDF(survey, data) : fetch(survey.document.pdfUrl).then(response => {
      if (!response.ok) throw new Error('O PDF está indisponível no servidor.')
      return response.blob()
    })
    cachedPDF.current = { survey, data, promise }
    promise.catch(() => {
      if (cachedPDF.current?.promise === promise) cachedPDF.current = null
    })
    return promise
  }

  async function exportDocument(action) {
    const viewer = action === 'print' ? window.open('', '_blank') : null
    if (action === 'print' && !viewer) {
      setError('Permita abrir o PDF em outra aba para acessar a opção de impressão do visualizador.')
      return
    }
    if (viewer) viewer.opener = null
    setBusy(true)
    setError('')
    try {
      if (action === 'xlsx') {
        await exportWorkbook(survey, data, demo)
        return
      }
      const pdf = await documentPDF()
      if (viewer) {
        if (viewer.closed) return
        const url = URL.createObjectURL(pdf)
        viewer.location.replace(url)
        const release = window.setInterval(() => {
          if (!viewer.closed) return
          URL.revokeObjectURL(url)
          window.clearInterval(release)
        }, 1000)
      } else if (action === 'preview') setPreview(URL.createObjectURL(pdf))
      else downloadBlob(pdf, filename)
    } catch (failure) {
      viewer?.close()
      setError(failure.message)
    } finally { setBusy(false) }
  }
  const canSign = survey.status === statuses[2] && !survey.signature
  return <div className="report report-workspace">
    <nav className="report-breadcrumb print-hide" aria-label="Localização do relatório"><Link to="/relatorios">Relatórios</Link><span aria-hidden="true">/</span><span aria-current="page">{survey.id}</span></nav>
    <Alert type="error">{error}</Alert>
    {preview && <Modal title="Pré-visualização do relatório" overlay="pdf-modal" onClose={() => setPreview('')}>
      <iframe title="PDF do relatório" src={preview} /><a className="secondary" href={preview} download={filename}>Baixar relatório</a>
    </Modal>}
    <div className="report-layout">
      <aside className="report-tools print-hide" aria-label="Ações e navegação do documento">
        <div className="report-tool-block">
          <h2>Documento</h2>
          <button className="primary" disabled={busy} onClick={() => exportDocument('preview')}><FileText size={18} /> Pré-visualizar PDF</button>
          <button className="text-button" disabled={busy} onClick={() => exportDocument('pdf')}><Download size={18} /> Baixar PDF</button>
          <button className="text-button" disabled={busy} onClick={() => exportDocument('xlsx')}><FileSpreadsheet size={18} /> Exportar planilha</button>
          <button className="text-button" disabled={busy} onClick={() => exportDocument('print')}><Printer size={18} /> Imprimir PDF</button>
          {canSign && <button className="text-button" onClick={() => document.getElementById('confirmar-assinatura')?.scrollIntoView({ block: 'start' })}><PenLine size={18} /> Assinar relatório</button>}
        </div>
        <nav className="report-tool-block report-sections" aria-label="Seções do documento">
          <h2>Neste relatório</h2>
          {Object.entries({ identificacao: 'Identificação', consolidacao: 'Consolidação', medicoes: 'Condições e medições', assinatura: 'Responsabilidade e assinatura' }).map(([target, label]) => <button key={target} className="text-button" onClick={() => document.getElementById(target)?.scrollIntoView({ block: 'start' })}>{label}</button>)}
          <Link className="text-button" to={'/vistorias/' + id}>Voltar à vistoria</Link>
        </nav>
      </aside>
      <div className="report-reading">
        <TechnicalDocument key={id} data={data} survey={survey} demo={demo} />
        {canSign && <section className="panel signature-panel print-hide" id="confirmar-assinatura"><h2><PenLine size={20} /> Confirmar assinatura</h2>
          <SignatureForm surveyId={id} refresh={refresh} />
        </section>}
      </div>
    </div>
  </div>
}
