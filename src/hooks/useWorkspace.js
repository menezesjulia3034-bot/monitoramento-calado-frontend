import { useCallback, useEffect, useRef, useState } from 'react'
import { services } from '../services/index.js'

export function useWorkspace() {
  const [state, setState] = useState({ user: null, data: null, error: '', loading: true })
  const revision = useRef(0)
  const refresh = useCallback(async () => {
    const version = ++revision.current
    let user = null
    try {
      user = await services.currentUser()
      const data = user ? await services.snapshot() : null
      if (version === revision.current) setState({ user, data, error: '', loading: false })
    } catch (error) {
      if (version === revision.current) setState({ user, data: null, error: error.message, loading: false })
    }
  }, [])
  useEffect(() => {
    void refresh()
    const listener = event => { if (!event.key || event.key.startsWith('draftline.')) void refresh() }
    if (services.mode === 'demo') window.addEventListener('storage', listener)
    return () => {
      revision.current++
      window.removeEventListener('storage', listener)
    }
  }, [refresh])
  return { ...state, refresh }
}
