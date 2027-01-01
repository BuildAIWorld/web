export const styles = ['natural', 'relief', 'ink', 'contour'] as const
export type AtlasStyle = (typeof styles)[number]

const key = 'myaiworld.atlas.style'
let current: AtlasStyle | undefined
export function preferredStyle(): AtlasStyle {
  if (current) return current
  try {
    const saved = localStorage.getItem(key)
    return styles.find((s) => s === saved) ?? 'natural'
  } catch {
    return 'natural'
  }
}
export function rememberStyle(style: AtlasStyle) {
  current = style
  try {
    localStorage.setItem(key, style)
  } catch {
    /* Storage may be disabled. */
  }
}
