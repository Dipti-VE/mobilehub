import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'
import { withDefaults } from './defaults'

const SiteContext = createContext(null)

export function SiteProvider({ children }) {
  const [site, setSite] = useState({ settings: null, categories: [] })
  const reload = useCallback(
    () => api.settings().then((d) => setSite({ ...d, settings: withDefaults(d.settings) })).catch(() => {}),
    [],
  )
  useEffect(() => { reload() }, [reload])
  return <SiteContext.Provider value={{ ...site, reload }}>{children}</SiteContext.Provider>
}

export const useSite = () => useContext(SiteContext)
