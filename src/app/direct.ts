// Only the dedicated standalone game. The public Pages preview stays offline.
export const direct = import.meta.env?.MODE === 'direct'
export const staticBase = import.meta.env?.BASE_URL ?? '/'
export function routePath(pathname: string, hash: string, standalone = direct) {
  if (!standalone) return pathname
  const path = hash.slice(1)
  return /^\/vara(?:\/land\/-?\d{1,6}\/-?\d{1,6}(?:\/walk)?)?\/?$/.test(path) ? path : '/'
}
