import { direct, routePath } from './direct'
import { useCallback, useEffect, useState } from 'react'
import { parseRoute, countryPath } from './routes'

const currentPath = () => routePath(location.pathname, location.hash)
export function useRoute() {
  const [path, set] = useState(currentPath())
  useEffect(() => {
    const onPop = () => set(currentPath())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const navigate = useCallback((url: string, replace = false) => {
    if (currentPath() === url) return
    const next = direct ? '#' + url : url
    if (replace) history.replaceState(null, '', next)
    else history.pushState(null, '', next)
    set(url)
  }, [])
  const route = parseRoute(path)
  const locate = useCallback(
    (id?: string) => {
      const { country, plot } = parseRoute(currentPath())
      if (country) navigate(countryPath(country, id), !!plot)
    },
    [navigate],
  )
  return { path, route, navigate, locate }
}
