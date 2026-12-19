import { memo } from 'react'

// Stable topographic lines, independent of the map and its regular chain updates.
function contours(count: number, aspect: number) {
  return Array.from({ length: count }, (_, i) => {
    const amplitude = 1 - Math.exp(-0.18 * (i + 1))
    const points = Array.from({ length: 112 }, (_, j) => {
      const t = (2 * Math.PI * j) / 112
      const ripple =
        9 * Math.sin(2 * t + 0.6 + i * 0.12) +
        7 * Math.sin(t * 3 - 0.3 + i * 0.06) +
        4 * Math.cos(5 * t + i * 0.29) +
        3.6 * Math.sin(7 * t - i * 0.1) +
        2 * Math.sin(11 * t + 0.07 * i)
      const r = 11 + i * 5.4 + amplitude * ripple
      return (r * aspect * Math.cos(t)).toFixed(1) + ',' + (r * 0.84 * Math.sin(t)).toFixed(1)
    })
    const major = i % 5 === 2
    return (
      <polygon
        key={i}
        points={points.join(' ')}
        strokeWidth={major ? 1 : 0.6}
        opacity={major ? 0.93 : 0.74}
      />
    )
  })
}

export const ResidentCover = memo(function ResidentCover() {
  return (
    <div className="resident-cover" aria-hidden="true">
      <svg viewBox="0 0 414 235" preserveAspectRatio="none" fill="none" stroke="currentColor">
        <g transform="translate(21 121) rotate(-35)">{contours(25, 1.23)}</g>
        <g transform="translate(347 21) rotate(-33)">{contours(22, 1.19)}</g>
        <g transform="translate(280 209) rotate(28)">{contours(9, 1.12)}</g>
      </svg>
    </div>
  )
})
