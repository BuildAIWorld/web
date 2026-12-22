import { Button } from '../../ui/controls'
import { useEffect, useRef, useState } from 'react'
import {
  Ban,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Globe2,
  Map,
  Sprout,
  Sun,
  Moon,
  Leaf,
  Snowflake,
  Flower2,
  LockKeyhole,
} from 'lucide-react'
import { continents, eastern, overview } from '../../app/sceneGlobe'
import type { Region, MountWorld, WorldNavigation, WorldSky } from '../../app/scene'
import type { Locale } from '../../i18n'
import { messages } from '../../i18n'
import { atlasCopy, geography } from './copy'
import { placeMarkers } from './markers'
import './atlas.css'
import './markers.css'

export function WorldMap({
  loadWorld,
  navigate,
  locale,
  sky,
}: {
  loadWorld: () => Promise<MountWorld>
  navigate: (url: string) => void
  locale: Locale
  sky?: WorldSky
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [markers, setMarkers] = useState<ReturnType<typeof placeMarkers>>()
  const halo = useRef<HTMLDivElement>(null)
  const [arrival, setArrival] = useState<'loading' | 'rising' | 'ready' | 'error'>('loading')
  const interactive = arrival === 'rising' || arrival === 'ready'
  function settle() {
    if (arrival === 'rising') setArrival('ready')
  }
  const [sphere, switchMode] = useState(true)
  const [focus, setFocus] = useState<Region | undefined>('Vara')
  const [north, bearing] = useState(0)
  const nav = useRef<WorldNavigation>({
    diameter: () => halo.current?.offsetWidth ?? 0,
    firstFrame() {},
    failed() {},
    toggle() {},
    orient() {},
    step() {},
    changed: (on, angle, id) => {
      setFocus(id)
      switchMode(on)
      bearing(angle)
    },
  })
  nav.current.sky = sky
  const geo = geography[locale]
  const point = focus && continents[focus]
  const status = focus && sky && overview(focus, sky)
  const Season =
    status && { spring: Sprout, summer: Flower2, autumn: Leaf, winter: Snowflake }[status.season]
  const time = status
    ? [Math.floor(status.local / 3600000), Math.floor(status.local / 60000) % 60]
        .map((n) => String(n).padStart(2, '0'))
        .join(':')
    : '—'
  const a = atlasCopy[locale],
    t = messages[locale]
  useEffect(() => {
    let disposed = false,
      cleanup: (() => void) | undefined
    const navigation = { ...nav.current }
    nav.current = navigation
    navigation.firstFrame = () => {
      if (disposed) return
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      setArrival((phase) => (phase === 'loading' ? (reduced ? 'ready' : 'rising') : phase))
    }
    navigation.failed = () => {
      if (!disposed) setArrival('error')
    }
    loadWorld()
      .then((mount) => {
        if (!disposed && canvas.current)
          cleanup = mount(
            canvas.current,
            (...args) => setMarkers(placeMarkers(...args)),
            () => navigate('/vara'),
            navigation,
          )
      })
      .catch(navigation.failed)
    return () => {
      disposed = true
      cleanup?.()
    }
  }, [loadWorld, navigate])
  return (
    <div
      className="atlas globe"
      lang={locale}
      data-sphere={sphere}
      data-arrival={arrival}
      onPointerDownCapture={settle}
      onWheelCapture={settle}
      onKeyDownCapture={settle}
    >
      <div
        className="world-stage"
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) settle()
        }}
      >
        <div className="world-dawn" ref={halo} aria-hidden="true">
          <i />
        </div>
        <canvas ref={canvas} aria-label={a.choose} aria-busy={arrival === 'loading'} />
      </div>
      <div className="world-navigation">
        <Button
          disabled={!interactive}
          className="world-bearing"
          aria-label={a.world}
          onClick={() => nav.current.orient()}
        >
          <span style={{ transform: 'rotate(' + north + 'deg)' }}>
            <b>N</b>
            <i>E</i>
            <i>S</i>
            <i>W</i>
          </span>
        </Button>
        {!sphere && (
          <Button className="world-switch" onClick={() => nav.current.toggle()}>
            <Globe2 />
            {geo.globe}
          </Button>
        )}
      </div>
      {(sphere || sky) && (
        <div className="solar-clock">
          <span>
            {geo.time}
            <b>{time}</b>
          </span>
          <span>
            {geo.height}
            <b>{status?.height === undefined ? '—' : '#' + status.height.toLocaleString(locale)}</b>
          </span>
        </div>
      )}
      <section className="planet-info" inert={!sphere}>
        <div className="planet-title">
          <Button
            disabled={!interactive}
            aria-label={geo.previous}
            onClick={() => nav.current.step(-1)}
          >
            <ChevronLeft />
          </Button>
          <strong aria-live="polite" key={focus}>
            {focus && (
              <img
                src={import.meta.env.BASE_URL + 'networks/' + focus.toLowerCase() + '.svg'}
                alt=""
                draggable={false}
              />
            )}
            {focus ? geo[focus] : a.world}
          </strong>
          <Button disabled={!interactive} aria-label={geo.next} onClick={() => nav.current.step(1)}>
            <ChevronRight />
          </Button>
        </div>
        <div className="planet-state">
          {point && (
            <>
              <span>{point.north >= 0 ? geo.north : geo.south}</span>
              <span>{focus && eastern(focus) ? geo.east : geo.west}</span>
              {status && Season ? (
                <>
                  <span className={status.season}>
                    <Season />
                    {geo[status.season]}
                  </span>
                  <span className={status.day ? 'day' : 'night'}>
                    {status.day ? <Sun /> : <Moon />}
                    {status.day ? geo.day : geo.night}
                  </span>
                </>
              ) : (
                <>
                  <span>—</span>
                  <span>—</span>
                </>
              )}
            </>
          )}
        </div>
        {point && (
          <Button
            variant="primary"
            className="planet-action"
            disabled={!interactive || !point.open}
            onClick={() => nav.current.toggle()}
          >
            {point.open ? (
              <>
                <Map />
                {geo.view}
              </>
            ) : (
              <>
                <LockKeyhole />
                {geo.preview} · {geo.pending}
              </>
            )}
          </Button>
        )}
      </section>
      {!sphere &&
        markers?.map(({ id, x, y, left, bottom, size, right }) => {
          const open = continents[id].open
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
                    {geo.pending}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      {arrival === 'error' && (
        <div className="loading" role="alert">
          {t.loadFailed}
          <Button onClick={() => location.reload()}>{t.reload}</Button>
        </div>
      )}
    </div>
  )
}
