import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'
import { withDefaults } from './defaults'

const SiteContext = createContext(null)

export function SiteProvider({ children }) {
  const [site, setSite] = useState({ settings: null, categories: [], loading: true, error: false })
  const reload = useCallback(() => {
    setSite((prev) => ({ ...prev, loading: true, error: false }))
    return api.settings()
      .then((d) => setSite({ ...d, settings: withDefaults(d.settings), loading: false, error: false }))
      .catch(() => setSite((prev) => ({ ...prev, loading: false, error: true })))
  }, [])
  useEffect(() => { reload() }, [reload])
  return <SiteContext.Provider value={{ ...site, reload }}>{children}</SiteContext.Provider>
}

export const useSite = () => useContext(SiteContext)
