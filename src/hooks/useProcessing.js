import { useEffect, useState } from 'react'
import { services } from '../services/index.js'
import { processingFinished } from '../services/measurements.js'

export function useProcessing(id, refresh) {
  const [state, setState] = useState({ data: null, error: '' })
  useEffect(() => {
    const controller = new AbortController()
    let timer
    async function poll() {
      try {
        const data = await services.processing(id, controller.signal)
        if (controller.signal.aborted) return
        setState({ data, error: '' })
        if (processingFinished(data.estado)) {
          if (services.mode === 'api') void refresh()
          return
        }
      } catch (error) {
        if (controller.signal.aborted) return
        setState(old => ({ ...old, error: error.message }))
      }
      timer = setTimeout(poll, 5000)
    }
    void poll()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [id, refresh])
  return state
}
