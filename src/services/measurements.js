const labels = {
  enviado: 'Enviado', na_fila: 'Na fila', processando: 'Processando', concluido: 'Concluído', inconclusivo: 'Inconclusivo', erro: 'Erro',
}

export function processingLabel(state) {
  return labels[state] || 'Aguardando atualização'
}

export function processingFinished(state) {
  return ['concluido', 'inconclusivo', 'erro'].includes(state)
}

export function measurementFor(source, condition, point) {
  const raw = source?.measurements?.[condition]?.[point]
  if (!raw) return null
  if (!Object.hasOwn(raw, 'calado_medio')) return raw
  return {
    mean: raw.calado_medio, uncertainty: raw.incerteza_expandida, coverageFactor: raw.k,
    frames: raw.n_frames, effective: raw.n_efetivo, windowSeconds: raw.janela_s,
    frameRate: raw.fps, validPercent: raw.frames_validos_pct, state: raw.estado,
    version: raw.modelo_versao, execution: raw.modo_execucao, hash: raw.hash_video,
    sea: raw.estado_do_mar,
    series: raw.serie?.map(item => ({ time: item.tempo_s, draft: item.calado, band: [item.calado - raw.incerteza_expandida, item.calado + raw.incerteza_expandida] })),
    histogram: raw.histograma?.map(item => ({ bin: item.faixa, count: item.frequencia })),
  }
}

export function hasDocument(survey, demo) {
  return Boolean(survey.document?.pdfUrl || (demo && (survey.document?.demo || survey.signature?.demo)))
}
