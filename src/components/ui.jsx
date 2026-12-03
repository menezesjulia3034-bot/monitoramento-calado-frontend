import React from 'react'
import { Anchor, ChevronDown, Inbox, LoaderCircle } from 'lucide-react'

export function Brand() {
  return <div className="brand"><span className="brand-mark"><Anchor size={22} aria-hidden="true" /></span><span><strong>DRAFTLINE</strong><small>VESSEL DRAFT MONITORING</small></span></div>
}

export function Heading({ title, description, children, icon: Icon }) {
  return <div className="page-heading"><div className="heading-copy">{Icon && <span className="heading-icon"><Icon size={24} aria-hidden="true" /></span>}<div><h1>{title}</h1>{description && <p>{description}</p>}</div></div>{children}</div>
}

export function Field({ label, children, wide, error }) {
  const id = React.useId()
  const validation = error ? { 'aria-invalid': true, 'aria-describedby': id + '-error' } : {}
  const control = children.type === 'span' ? React.cloneElement(children, {},
    React.Children.map(children.props.children, child =>
      React.isValidElement(child) && child.type === 'input' ? React.cloneElement(child, { id, ...validation }) : child
    )) : React.cloneElement(children, { id, ...validation })
  return <div className={wide ? 'field wide' : 'field'}><label htmlFor={id}>{label}</label>{control}{error && <small id={id + '-error'} className="field-error" role="alert">{error}</small>}</div>
}

export function Select({ children, ...props }) {
  return <span className="select"><select {...props}>{children}</select><ChevronDown size={16} aria-hidden="true" /></span>
}

export function Alert({ children, type = 'info' }) {
  return children ? <div className={'alert ' + type} role={type === 'error' ? 'alert' : 'status'}>{children}</div> : null
}

export function Badge({ children }) {
  const colors = { Assinada: 'green', Concluído: 'green', Ativo: 'green', Enviado: 'green', 'Validado localmente': 'green', 'Na fila': 'yellow', 'Assinatura local': 'blue', Processando: 'blue', 'Aguardando assinatura': 'yellow', Pendente: 'yellow', Inconclusivo: 'yellow', 'Aguardando ativação': 'yellow', Revogado: 'red', Recusado: 'red', Erro: 'red', Enviando: 'blue' }
  return <span className={'badge ' + (colors[children] || 'gray')}>{children}</span>
}

export function Empty({ children, icon: Icon = Inbox, action }) {
  return <div className="empty"><span className="empty-icon"><Icon size={23} aria-hidden="true" /></span><p>{children}</p>{action}</div>
}

export function Loading() {
  return <div className="empty" role="status"><LoaderCircle className="spin" size={20} /> Carregando…</div>
}

export function Table({ headings, children }) {
  return <div className="table-wrap"><table role="table"><thead role="rowgroup"><tr role="row">{headings.map(heading => <th key={heading} scope="col" role="columnheader">{heading}</th>)}</tr></thead><tbody role="rowgroup">
    {React.Children.map(children, row => React.cloneElement(row, { role: 'row' },
      React.Children.toArray(row.props.children).map((cell, index) => React.cloneElement(cell, { role: cell.type === 'th' ? 'rowheader' : 'cell', 'data-label': headings[index] }))))}
  </tbody></table></div>
}

export function Modal({ title, overlay, onClose, children }) {
  const ref = React.useRef()
  React.useEffect(() => { const dialog = ref.current; dialog.showModal(); return () => dialog.close() }, [])
  return <dialog ref={ref} aria-label={title} onCancel={onClose} className={overlay}><div className="panel-top"><h2>{title}</h2><button type="button" className="secondary" onClick={onClose}>Fechar</button></div>{children}</dialog>
}
