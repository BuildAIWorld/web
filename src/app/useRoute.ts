import { useCallback, useEffect, useState } from 'react'
import { parseRoute, countryPath } from './routes'

export function useRoute() {
  const [path, set] = useState(location.pathname)
  useEffect(() => {
    const onPop = () => set(location.pathname)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const navigate = useCallback((url: string, replace = false) => {
    if (location.pathname === url) return
    if (replace) history.replaceState(null, '', url)
    else history.pushState(null, '', url)
    set(url)
  }, [])
  const route = parseRoute(path)
  const locate = useCallback(
    (id?: string) => {
      const { country, plot } = parseRoute(location.pathname)
      if (country) navigate(countryPath(country, id), !!plot)
    },
    [navigate],
  )
  return { path, route, navigate, locate }
}
