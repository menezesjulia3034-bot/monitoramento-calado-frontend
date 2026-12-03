import { jsPDF } from 'jspdf'
import { missingJob, professionalFacts } from '../services/responsibility.js'
import { processingLabel } from '../services/measurements.js'
import { points, resultAlert } from '../services/domain.js'

const navy = '#10243F'
const blue = '#244C80'
const accent = '#3985D8'
const ink = '#202B38'
const muted = '#465D79'
const rule = '#DCE5EF'
const tint = '#EFF5FB'
const left = 17
const right = 193
const width = right - left
const bottom = 273
const lineHeight = 4.3
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })
const datetime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const format = value => value == null || value === '' ? '—' : typeof value === 'number' ? number.format(value) : String(value)
const formatDate = value => value && Number.isFinite(Date.parse(value)) ? datetime.format(new Date(value)) : format(value)

export async function renderInspectionPDF({ record, sections, consolidation, readings }) {
  const logoResponse = await fetch(import.meta.env.BASE_URL + 'draftline-icon.png')
  if (!logoResponse.ok) throw new Error('A marca institucional não pôde ser carregada para o PDF.')
  const logo = new Uint8Array(await logoResponse.arrayBuffer())
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  const code = record.document?.id || record.id
  pdf.setProperties({ title: 'Relatório de vistoria de calado · ' + code, author: 'DRAFTLINE', subject: 'Relatório técnico de referência' })
  let y

  function type(size, color = ink, style = 'normal') {
    pdf.setFont('helvetica', style)
    pdf.setFontSize(size)
    pdf.setTextColor(color)
  }

  function horizontal(x, targetY, end, color = rule) {
    pdf.setDrawColor(color)
    pdf.setLineWidth(.24)
    pdf.line(x, targetY, end, targetY)
  }

  function pageHeader() {
    pdf.addImage(logo, 'PNG', left, 12, 10, 10, 'draftline-logo')
    type(15, navy, 'bold')
    pdf.text('DRAFTLINE', left + 13, 16.5)
    type(7.3, muted)
    pdf.text('VESSEL DRAFT MONITORING', left + 13, 21)
    type(8, blue, 'bold')
    pdf.text('RELATÓRIO TÉCNICO', right, 16, { align: 'right' })
    type(8, muted)
    pdf.text(String(code), right, 21, { align: 'right', maxWidth: 72 })
    horizontal(left, 26, right)
    y = 32
  }

  function newPage() {
    pdf.addPage()
    pageHeader()
  }

  function reserve(height) {
    if (y + height > bottom) newPage()
  }

  function title(text, sub = false) {
    type(sub ? 10 : 14, sub ? blue : navy, 'bold')
    pdf.text(text, left, y + (sub ? 3.9 : 5))
    y += sub ? 8 : 10
  }

  function paragraph(text, color = ink) {
    type(9.5, color)
    const lines = pdf.splitTextToSize(format(text), width)
    for (const line of lines) {
      reserve(lineHeight)
      type(9.5, color)
      pdf.text(line, left, y + 3.3)
      y += lineHeight
    }
    y += 3
  }

  function table(headings, rows, widths, { numeric = [], heading = '', after = 5 } = {}) {
    const padding = 2.4
    const headerHeight = 8
    const topSpace = 2.4
    const plan = (row, header) => row.map((value, index) => {
      type(header ? 8 : 9.2, ink, header ? 'bold' : 'normal')
      return pdf.splitTextToSize(format(value), widths[index] - padding * 2)
    })
    const headerLines = headings ? plan(headings, true) : null
    const rowPlan = rows.map(row => plan(row, false))
    const headerSize = headerLines ? Math.max(headerHeight, Math.max(...headerLines.map(lines => lines.length)) * lineHeight + topSpace) : 0
    const rowSize = row => Math.max(6.5, Math.max(...row.map(lines => lines.length)) * lineHeight + topSpace)
    const labelSize = heading ? 8 : 0

    function renderRow(row, height, header, alternate) {
      if (header || alternate) {
        pdf.setFillColor(header ? blue : tint)
        pdf.rect(left, y, width, height, 'F')
      }
      let x = left
      for (const [index, lines] of row.entries()) {
        const alignedRight = numeric.includes(index)
        type(header ? 8 : 9.2, header ? '#FFFFFF' : ink, header || index === 0 ? 'bold' : 'normal')
        const baseline = y + (height - lines.length * lineHeight) / 2 + 3.25
        lines.forEach((line, idx) => pdf.text(line, alignedRight ? x + widths[index] - padding : x + padding, baseline + idx * lineHeight, { align: alignedRight ? 'right' : 'left' }))
        x += widths[index]
      }
      y += height
    }

    function open(continued) {
      if (heading) title(heading + (continued ? ' · continuação' : ''), true)
      if (headerLines) renderRow(headerLines, headerSize, true, false)
    }

    reserve(labelSize + headerSize + (rowPlan[0] ? Math.min(rowSize(rowPlan[0]), 27) : 0))
    open(false)
    const minHeight = labelSize + headerSize + lineHeight + topSpace
    for (const [index, row] of rowPlan.entries()) {
      let remaining = row
      let starting = true
      while (remaining.some(lines => lines.length > 0)) {
        const complete = rowSize(remaining)
        if (y + complete > bottom && complete + minHeight <= bottom - 32 && starting) {
          newPage()
          open(true)
        }
        const capacity = Math.floor((bottom - y - topSpace) / lineHeight)
        if (capacity < 1) {
          newPage()
          open(true)
          continue
        }
        const chunk = remaining.map(lines => lines.slice(0, capacity))
        renderRow(chunk, rowSize(chunk), false, index % 2 === 1)
        remaining = remaining.map(lines => lines.slice(capacity))
        starting = false
        if (remaining.some(lines => lines.length > 0)) {
          newPage()
          open(true)
        }
      }
    }
    horizontal(left, y, right)
    y += after
  }

  function facts(rows, columns = 3) {
    const gap = 7
    const span = (width - (columns - 1) * gap) / columns
    for (let offset = 0; offset < rows.length; offset += columns) {
      const group = rows.slice(offset, offset + columns).map(([label, value]) => {
        type(10, ink, 'bold')
        return { label, lines: pdf.splitTextToSize(format(value), span) }
      })
      let continued = false
      while (group.some(({ lines }) => lines.length > 0)) {
        const max = Math.max(...group.map(item => item.lines.length))
        if (!continued && y + 7 + max * lineHeight > bottom && max * lineHeight < 190) newPage()
        reserve(12)
        const capacity = Math.max(1, Math.floor((bottom - y - 7) / lineHeight))
        const linesUsed = Math.min(max, capacity)
        group.forEach(({ label, lines }, index) => {
          if (!lines.length) return
          const x = left + index * (span + gap)
          type(8, muted)
          pdf.text(label, x, y + 2.8)
          type(10, ink, 'bold')
          lines.splice(0, capacity).forEach((line, idx) => pdf.text(line, x, y + 7 + idx * lineHeight))
        })
        y += 8 + linesUsed * lineHeight
        continued = true
      }
    }
  }

  function consolidationStrip() {
    reserve(34)
    title('Consolidação de referência')
    pdf.setFillColor(tint)
    pdf.rect(left, y, width, 18, 'F')
    consolidation.forEach(([label, value], index) => {
      const x = left + 4 + index * width / 3
      type(8, muted)
      pdf.text(label, x, y + 5.5)
      type(15, navy, 'bold')
      pdf.text(format(value), x, y + 13)
    })
    y += 24
  }

  function plot(dataset, x, top, size, histogram = false) {
    const height = 43
    const x0 = x + 11
    const x1 = x + size - 3
    const y0 = top + 13
    const y1 = top + 34
    const values = histogram ? dataset.map(item => item.count) : dataset.flatMap(item => [item.draft, ...(item.band || [])]).filter(Number.isFinite)
    const minimum = histogram ? 0 : Math.min(...values)
    const maximum = Math.max(...values)
    const span = maximum - minimum
    const min = span ? minimum : histogram ? 0 : minimum - .01
    const max = span ? maximum : histogram ? 1 : maximum + .01
    const times = histogram ? [] : dataset.map(item => item.time)
    const start = histogram ? 0 : Math.min(...times)
    const end = histogram ? dataset.length : Math.max(...times)
    const projectY = value => y1 - (value - min) / (max - min) * (y1 - y0)
    const projectX = time => start === end ? (x0 + x1) / 2 : x0 + (time - start) / (end - start) * (x1 - x0)

    type(9.3, navy, 'bold')
    pdf.text(histogram ? 'Histograma de leituras' : 'Série temporal do calado', x, top + 3.5)
    type(7, muted)
    pdf.text(histogram ? 'Frames' : 'Calado (m)', x, top + 9)
    for (let step = 0; step <= 2; step++) {
      const value = min + (max - min) * step / 2
      const targetY = projectY(value)
      horizontal(x0, targetY, x1)
      type(6.8, muted)
      pdf.text(histogram ? String(Math.round(value)) : number.format(value), x0 - 1.4, targetY + .8, { align: 'right' })
    }
    if (histogram) {
      const bar = (x1 - x0) / dataset.length
      pdf.setFillColor(accent)
      dataset.forEach((item, index) => {
        const barHeight = y1 - projectY(item.count)
        pdf.rect(x0 + (index + .12) * bar, y1 - barHeight, bar * .76, barHeight, 'F')
      })
      const indices = [...new Set([0, Math.round((dataset.length - 1) / 2), dataset.length - 1])]
      type(6.4, muted)
      indices.forEach(index => pdf.text(format(dataset[index].bin), x0 + (index + .5) * bar, y1 + 3.5, { align: 'center', maxWidth: size / 4 }))
    } else {
      const band = dataset.every(item => item.band?.length === 2 && item.band.every(Number.isFinite))
      if (band && dataset.length > 1) {
        const polygon = [...dataset.map(item => [projectX(item.time), projectY(item.band[1])]), ...dataset.slice().reverse().map(item => [projectX(item.time), projectY(item.band[0])])]
        const [firstX, firstY] = polygon[0]
        pdf.setFillColor('#CFE2F7')
        pdf.lines(polygon.slice(1).map(([px, py], index) => [px - polygon[index][0], py - polygon[index][1]]), firstX, firstY, [1, 1], 'F', true)
      }
      pdf.setDrawColor(blue)
      pdf.setFillColor(blue)
      pdf.setLineWidth(.55)
      dataset.forEach((item, index) => {
        const px = projectX(item.time)
        const py = projectY(item.draft)
        if (index === 0) pdf.circle(px, py, .65, 'F')
        else pdf.line(projectX(dataset[index - 1].time), projectY(dataset[index - 1].draft), px, py)
      })
      type(7, muted)
      if (start === end) pdf.text(number.format(start), (x0 + x1) / 2, y1 + 3.5, { align: 'center' })
      else {
        pdf.text(number.format(start), x0, y1 + 3.5)
        pdf.text(number.format(end), x1, y1 + 3.5, { align: 'right' })
      }
      if (band && dataset.length > 1) pdf.text('Faixa azul: ±U', x1, top + 9, { align: 'right' })
    }
    type(7, muted)
    pdf.text(histogram ? 'Calado (m)' : 'Tempo (s)', (x0 + x1) / 2, top + height, { align: 'center' })
  }

  function measurementBlock(label, point, result) {
    const series = (result.series || []).filter(item => Number.isFinite(item.time) && Number.isFinite(item.draft))
    const histogram = (result.histogram || []).filter(item => Number.isFinite(item.count) && item.count >= 0)
    const charts = Number(Boolean(series.length)) + Number(Boolean(histogram.length))
    const warning = resultAlert(result)
    const stats = [
      ['Estado', result.state && processingLabel(result.state)], ['Fator k', result.coverageFactor], ['Frames (N)', result.frames],
      ['Frames efetivos (N_ef)', result.effective], ['Janela (s)', result.windowSeconds], ['Taxa (fps)', result.frameRate],
      ['Frames válidos (%)', result.validPercent], ['Beaufort', result.sea], ['Confiança (%)', result.confidence],
      ['Versão do modelo', result.version], ['Modo de execução', result.execution],
    ].filter(([, value]) => value != null && value !== '')
    const columns = 2
    const gap = 8
    const size = (width - gap) / columns
    const rows = []
    for (let index = 0; index < stats.length; index += columns) {
      const group = stats.slice(index, index + columns).map(([name, value]) => {
        type(8.4, ink, 'bold')
        return { name, value: pdf.splitTextToSize(format(value), size - 42) }
      })
      rows.push({ group, height: Math.max(6, ...group.map(item => item.value.length * 4 + 2)) })
    }
    type(8.2)
    const hashes = result.hash ? pdf.splitTextToSize(result.hash, width - 33) : []
    const warnings = warning ? pdf.splitTextToSize(warning, width) : []
    const blockHeight = (charts ? 46 : 0) + 13 + rows.reduce((sum, row) => sum + row.height, 0) + hashes.length * 4 + warnings.length * 4.3
    reserve(Math.min(blockHeight, bottom - 32))
    title(label + ' · ' + point, true)
    if (charts) {
      const plotWidth = charts === 2 ? size : width
      if (series.length) plot(series, left, y, plotWidth)
      if (histogram.length) plot(histogram, series.length ? left + size + gap : left, y, plotWidth, true)
      y += 46
    }
    for (const { group, height } of rows) {
      reserve(height)
      for (const [index, item] of group.entries()) {
        const x = left + index * (size + gap)
        type(8, muted)
        pdf.text(item.name, x, y + 3.3)
        type(8.4, ink, 'bold')
        item.value.forEach((value, idx) => pdf.text(value, x + 40, y + 3.3 + idx * 4))
      }
      y += height
    }
    if (hashes.length) {
      reserve(4 * hashes.length + 2)
      type(8, muted)
      pdf.text('SHA-256 do vídeo', left, y + 3.3)
      type(8.2, ink)
      hashes.forEach((hash, index) => pdf.text(hash, left + 31, y + 3.3 + index * 4))
      y += 4 * hashes.length + 2
    }
    if (warning) paragraph(warning, '#765411')
    horizontal(left, y, right)
    y += 5
  }

  pageHeader()
  pdf.setFillColor(navy)
  pdf.rect(left, y, width, 27, 'F')
  type(20, '#FFFFFF', 'bold')
  pdf.text('Relatório de vistoria de calado', left + 5, y + 11)
  type(9, '#DCE5EF')
  pdf.text('Documento de referência · dados simulados', left + 5, y + 20)
  y += 34
  const [ship, port, inspection] = sections
  const notes = inspection[1].find(([label]) => label === 'Observações')?.[1]
  title(inspection[0])
  facts(inspection[1].filter(([label]) => label !== 'Observações').map(([label, value]) => [label, label === 'Data e hora' ? formatDate(value) : value]))
  for (const [label, rows] of [ship, port]) {
    table(null, rows, [59, 117], { heading: label })
  }
  consolidationStrip()

  for (const condition of readings) {
    const conditionName = 'Condição de ' + condition.label.toLowerCase()
    const pointsRows = condition.rows.slice(1, points.length + 1)
    reserve(66)
    title(conditionName)
    table(['Ponto de leitura', 'Registrado (m)', 'Referência (m)', 'U (m)', 'Manual (m)'], pointsRows, [51, 34, 34, 23, 34], {
      numeric: [1, 2, 3, 4],
    })
    table(['Descrição', 'Valor'], condition.rows.slice(points.length + 2), [131, 45], { heading: condition.label + ' · densidade e quantidades a bordo', numeric: [1] })
    if (condition.results.length) {
      reserve(18)
      for (const { point, result } of condition.results) measurementBlock(condition.label, point, result)
    }
  }

  const signature = record.signature
  const conclusion = record.document?.conclusion
  if (!notes && !conclusion) {
    reserve(signature?.drawing ? 104 : 53)
    title('Observações e conclusão')
    facts([['Observações da vistoria', null], ['Conclusão registrada', null]], 2)
  } else {
    const endHeight = signature?.drawing ? 93 : 60
    type(9.5)
    const noteLines = pdf.splitTextToSize(format(notes), width)
    reserve(18 + Math.min(noteLines.length, 6) * lineHeight + (noteLines.length < 6 ? endHeight : 0))
    title('Observações e conclusão')
    title('Observações da vistoria', true)
    for (const [index, line] of noteLines.entries()) {
      const remaining = (noteLines.length - index) * lineHeight
      const fitsNext = remaining + endHeight + 8 <= bottom - 32
      if (y + lineHeight > bottom || (fitsNext && remaining <= 48 && y + remaining + endHeight > bottom)) {
        newPage()
        title('Observações da vistoria · continuação', true)
      }
      type(9.5)
      pdf.text(line, left, y + 3.3)
      y += lineHeight
    }
    y += 4
    reserve(endHeight)
    title('Conclusão registrada', true)
    paragraph(conclusion)
  }
  title('Responsabilidade e assinatura')
  facts([
    ...professionalFacts(record),
    ['Signatário local', signature?.name],
    ...(signature ? [['Cargo do signatário', signature.job || missingJob]] : []),
    ['Data e hora da assinatura', formatDate(signature?.date)],
  ])
  if (signature?.hash) facts([['SHA-256 da assinatura', signature.hash]], 1)
  if (signature?.drawing) {
    const { width: pixelsWide, height: pixelsHigh } = pdf.getImageProperties(signature.drawing)
    const scale = Math.min(95 / pixelsWide, 28 / pixelsHigh)
    const height = pixelsHigh * scale
    reserve(height + 8)
    pdf.addImage(signature.drawing, 'PNG', left, y, pixelsWide * scale, height)
    y += height + 1
    horizontal(left, y, left + 95)
  }

  const pages = pdf.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page)
    horizontal(left, 280, right)
    type(8, muted)
    pdf.text('DRAFTLINE · ' + code, left, 286)
    pdf.text('Página ' + page + ' de ' + pages, right, 286, { align: 'right' })
  }
  return pdf.output('blob')
}
