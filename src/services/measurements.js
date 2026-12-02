// The service adapter must supply validated readings from the processing module.
// Missing results stay unavailable in local mode.
export function measurementFor(survey, condition, point) {
  return survey.measurements?.[condition]?.[point] || null
}
