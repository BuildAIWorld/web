import { useEffect, useRef, useState } from 'react'
import { Ban, ChevronsRight } from 'lucide-react'
import type { MountWorld } from '../../app/scene'
import type { Locale } from '../../i18n'
import { messages } from '../../i18n'
import { atlasCopy } from './copy'
import { placeMarkers } from './markers'
import './atlas.css'
import './markers.css'

export function WorldMap({
  loadWorld,
  navigate,
  locale,
}: {
  loadWorld: () => Promise<MountWorld>
  navigate: (url: string) => void
  locale: Locale
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [markers, setMarkers] = useState<ReturnType<typeof placeMarkers>>()
  const [error, fail] = useState(false)
  const a = atlasCopy[locale],
    t = messages[locale]
  useEffect(() => {
    let disposed = false,
      cleanup: (() => void) | undefined
    loadWorld()
      .then((mount) => {
        if (!disposed && canvas.current)
          cleanup = mount(
            canvas.current,
            (...args) => setMarkers(placeMarkers(...args)),
            () => navigate('/vara'),
          )
      })
      .catch(() => {
        if (!disposed) fail(true)
      })
    return () => {
      disposed = true
      cleanup?.()
    }
  }, [loadWorld, navigate])
  return (
    <div className="atlas globe">
      <canvas ref={canvas} aria-label={a.choose} />
      {markers?.map(({ id, x, y, left, bottom, size, right }) => {
        const open = id === 'Vara'
        const elbow = right ? left : left + size
        const end = right ? left + size : left
        // Limit the SVG mask and glow to the wire's bounds on high-DPI screens.
        const wireLeft = Math.floor(Math.min(x, left)) - 36
        const wireTop = Math.floor(Math.min(y, bottom)) - 36
        const wireWidth = Math.ceil(Math.max(x, left + size)) - wireLeft + 36
        const wireHeight = Math.ceil(Math.max(y, bottom)) - wireTop + 36
        return (
          <div className="network-marker" data-open={open} key={id}>
            <svg
              className="network-wire"
              aria-hidden="true"
              style={{ left: wireLeft, top: wireTop, width: wireWidth, height: wireHeight }}
              viewBox={`${wireLeft} ${wireTop} ${wireWidth} ${wireHeight}`}
            >
              <defs>
                <mask
                  id={'reveal-' + id}
                  maskUnits="userSpaceOnUse"
                  x={wireLeft}
                  y={wireTop}
                  width={wireWidth}
                  height={wireHeight}
                >
                  <path className="trace" pathLength="1" d={`M${x} ${y} L${elbow} ${bottom}`} />
                  <path
                    className="trace baseline"
                    pathLength="1"
                    d={`M${elbow} ${bottom} H${end}`}
                  />
                </mask>
              </defs>
              <g mask={`url(#reveal-${id})`}>
                <path className="connector" d={`M${x} ${y} L${elbow} ${bottom}`} />
                <path d={`M${elbow} ${bottom} H${end}`} />
                <rect x={end - 2.5} y={bottom - 2.5} width="5" height="5" />
              </g>
              <g transform={`translate(${x} ${y})`}>
                <g className="beacon">
                  <circle r="10" className="target-ring" />
                  <circle r="5" />
                  {open && <circle r="14" className="radar" />}
                </g>
              </g>
            </svg>
            <div className="network-label" style={{ left, top: bottom, width: size }}>
              <strong>
                <img
                  src={`${import.meta.env.BASE_URL}networks/${id.toLowerCase()}.svg`}
                  alt=""
                  draggable={false}
                />
                {open && locale !== 'en' ? t.continent.replace('VARA', 'Vara') : id}
              </strong>
              {open ? (
                <button aria-label={a.visit} onClick={() => navigate('/vara')}>
                  {a.enter}
                  <ChevronsRight />
                </button>
              ) : (
                <span>
                  <Ban aria-hidden="true" />
                  {a.soon}
                </span>
              )}
            </div>
          </div>
        )
      })}
      {error && (
        <div className="loading" role="alert">
          {t.loadFailed}
          <button onClick={() => location.reload()}>{t.reload}</button>
        </div>
      )}
    </div>
  )
}
