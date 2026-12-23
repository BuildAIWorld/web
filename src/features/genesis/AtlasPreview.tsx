import { atlasSymbols, cover } from '@myaiworld/assets/models.js'
import { titleState } from '@myaiworld/game-core'
import { CloseButton } from '../../ui/controls'
import { useRef, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Rotate3D } from 'lucide-react'
import { sample, type Point, type Plot } from './atlasData'
import { loadRelief, type Relief } from '../../app/sceneTerrain'
import { messages, type Locale } from '../../i18n'
import { genesisCopy } from './copy'
import './atlas.css'

const marks = ['mine', 'owned', 'public', 'listed'] as const

export function AtlasLegend({ locale }: { locale: Locale }) {
  const l = genesisCopy[locale]
  return (
    <ul className="atlas-legend" aria-label={l.legend}>
      {marks.map((mark) => (
        <li key={mark}>
          <svg viewBox="0 0 32 32" aria-hidden="true" strokeWidth={2} strokeLinejoin="round">
            {atlasSymbols[mark].map(([d, fill, stroke]) => (
              <path key={d} d={d} fill={fill} stroke={stroke} />
            ))}
          </svg>
          <span>
            {l.landKey[mark]}
            {mark !== 'listed' && <i style={{ background: cover('#a3cf6a', mark) }} />}
          </span>
        </li>
      ))}
    </ul>
  )
}

type Props = {
  plots: Map<number, Plot>
  tile: Plot
  viewer?: string
  block: number
  origin?: Point
  locale: Locale
  close: () => void
}
export function AtlasPreview({ plots, tile, viewer, block, origin, locale, close }: Props) {
  const panel = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const l = genesisCopy[locale]
  const [ready, present] = useState(false)
  const [error, fail] = useState(false)
  const [renderer, setRenderer] = useState<Relief>()
  const tiles = useMemo(
    () =>
      sample(plots, tile.id).map((row) => ({
        ...row,
        tenure: titleState(row.plot, block, viewer),
      })),
    [plots, tile.id, viewer, block],
  )
  // Only the transition from no preview to a preview mounts this panel.
  useLayoutEffect(() => {
    if (
      !ready ||
      !origin ||
      !panel.current ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const r = panel.current.getBoundingClientRect()
    const dx = origin.x - r.left - r.width / 2,
      dy = origin.z - r.top - r.height / 2
    const animation = panel.current.animate(
      [
        {
          transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.05) rotate(-8deg)',
          opacity: 0.25,
        },
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
      ],
      { duration: 500, easing: 'cubic-bezier(.19,.75,.18,1)' },
    )
    return () => animation.cancel()
  }, [ready])
  useEffect(() => {
    let disposed = false,
      view: Relief | undefined
    loadRelief()
      .then(({ relief }) => {
        if (disposed || !canvas.current) return
        view = relief(canvas.current, () => {
          if (!disposed) present(true)
        })
        setRenderer(view)
      })
      .catch(() => {
        if (!disposed) fail(true)
      })
    return () => {
      disposed = true
      view?.dispose()
    }
  }, [])
  useEffect(() => {
    renderer?.show(tiles)
  }, [renderer, tiles])
  return (
    <aside
      className="atlas-preview"
      ref={panel}
      style={{ visibility: ready || error ? 'visible' : 'hidden' }}
    >
      <div>
        <b>{l[titleState(tile, block, viewer)]}</b>
        <CloseButton onClick={close} aria-label={messages[locale].close} />
      </div>
      <div>
        <small>{tile.elevation <= 0 ? l.water : tile.elevation >= 3 ? l.ridge : l.ground}</small>
        <code>
          X {tile.x}　Z {tile.z}
        </code>
      </div>
      <canvas ref={canvas} aria-label={l.rotate} />
      {error && <span>{l.sceneError}</span>}
      <div>
        <small>
          {l.explored} · {tiles.length}
        </small>
        <small>
          <Rotate3D size={15} /> {l.rotate}
        </small>
      </div>
    </aside>
  )
}
