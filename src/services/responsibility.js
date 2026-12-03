export const missingResponsible = 'Responsável não informado'
export const missingJob = 'Cargo não informado'

export function professionalRecord(user) {
  return { id: user.id, name: user.name?.trim(), job: user.job?.trim(), identifier: user.identifier?.trim() }
}

export function surveyProfessional(survey, candidates = []) {
  if (!survey.responsibleId) return null
  const snapshot = survey.responsibleSnapshot?.id === survey.responsibleId ? survey.responsibleSnapshot : null
  const current = candidates.find(item => item.id === survey.responsibleId)
  const professional = survey.status === 'Rascunho' ? current || snapshot : snapshot
  return professional?.name ? professional : null
}

export function professionalFacts(survey, candidates, includeIdentifier = false) {
  const professional = surveyProfessional(survey, candidates)
  return [
    ['Responsável pela vistoria', professional?.name || missingResponsible],
    ['Cargo do responsável', professional?.job || missingJob],
    ...(includeIdentifier && professional?.identifier ? [['Identificador do responsável', professional.identifier]] : []),
  ]
}
