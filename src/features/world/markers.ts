import type { Region, RegionPoints } from '../../app/scene.js'

export function placeMarkers(
  points: RegionPoints,
  width: number,
  height: number,
  portrait: boolean,
) {
  const compact = width <= 740 || height <= 520
  const margin = compact ? 12 : 24
  const top = compact ? 68 : 104
  const labels: {
    id: Region
    x: number
    y: number
    left: number
    bottom: number
    size: number
    right: boolean
  }[] = []
  for (const id of ['Vara', 'Ethereum', 'BSC'] as const) {
    const { x, y } = points[id]
    if (x < 0 || y < 0 || x > width || y > height) continue
    const size = compact
      ? { Vara: 188, Ethereum: 179, BSC: 142 }[id]
      : { Vara: 243, Ethereum: 222, BSC: 170 }[id]
    const rise = id === 'Vara' ? (compact ? 44 : 54) : compact ? 32 : 39
    const reach = Math.min(112, height * 0.145)
    const up = portrait ? id === 'BSC' : id === 'Ethereum'
    const preferred = id === 'BSC' || (id === 'Vara' && portrait) ? -1 : 1
    const offset = compact ? 36 : Math.min(90, width * 0.065)
    // Prefer extending into open water. Flip direction near the viewport edges.
    const right = preferred > 0 ? x + offset + size + margin <= width : x - offset - size < margin
    const left = Math.max(
      margin,
      Math.min(width - size - margin, x + (right ? offset : -offset - size)),
    )
    const bottom = Math.max(top + rise, Math.min(height - margin, y + (up ? -1 : 1) * reach))
    const candidates = [
      bottom,
      Math.min(height - 104, Math.max((compact ? 118 : 148) + rise, bottom)),
      y + reach,
      y - reach,
      y + reach + rise,
      y - reach - rise,
      height - margin,
      height - 106,
      (compact ? 118 : 148) + rise,
      top + rise,
    ]
    const available = candidates.find(
      (b) =>
        b <= height - margin &&
        (b <= height - 98 || left + size < width - 205) &&
        (b - rise >= (compact ? 114 : 144) || left > 188) &&
        b >= top + rise &&
        labels.every(
          (other) =>
            left > other.left + other.size + 8 ||
            left + size + 8 < other.left ||
            b + 8 < other.bottom - (compact ? 44 : 54) ||
            b - rise - 8 > other.bottom,
        ),
    )
    if (available !== undefined) labels.push({ id, x, y, left, bottom: available, size, right })
  }
  return labels
}
