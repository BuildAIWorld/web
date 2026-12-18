import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  LockKeyhole,
  Globe2,
  RotateCcw,
  Plus,
  Minus,
  Compass,
  ChevronRight,
  BookUser,
  LoaderCircle,
} from 'lucide-react'
import type { Game } from '../../app/useGame'
import type { Locale } from '../../i18n'
import { messages } from '../../i18n'
import { cameraView, parseRoute, countryPath } from '../../app/routes'
import { landCopy } from '../land/copy'
import { copy } from '../passport/copy'
import { atlasCopy, serial } from './copy'
import './atlas.css'

import type { MountAtlas } from '../../app/scene'
type Stage = ReturnType<MountAtlas>
export function Atlas({
  game,
  locale,
  apply,
  navigate,
  loadAtlas,
}: {
  game?: Game
  navigate: Game['navigate']
  loadAtlas: Game['loadAtlas']
  locale: Locale
  apply?: (country: string) => void
}) {
  const home = !game
  const config = game?.config
  const failed = game?.atlas.failed
  const [recent] = useState(() => {
    if (!home) return
    try {
      return parseRoute(localStorage.getItem('myaiworld.lastVisit') ?? '').country
    } catch {
      return undefined
    }
  })
  const t = messages[locale],
    a = atlasCopy[locale],
    p = copy[locale]
  const canvas = useRef<HTMLCanvasElement>(null)
  const [error, fail] = useState(false)
  const [stage, set] = useState<Stage>()
  const countries = game?.atlas.countries ?? []
  const ids = home ? 'vara,ethereum,bsc' : countries.map((c) => c.id).join(',')
  const storage = 'myaiworld.chart.' + (config?.environment ?? 'world')
  useEffect(() => {
    let disposed = false,
      instance: Stage | undefined
    set(undefined)
    fail(false)
    if (!ids || (!home && !config && !failed)) return
    loadAtlas()
      .then((mountAtlas) => {
        if (disposed || !canvas.current) return
        const targets = Array.from(
          canvas.current.parentElement!.querySelectorAll<HTMLElement>('[data-region]'),
        ).map((el) => ({
          id: el.dataset.region!,
          locked: el.hasAttribute('data-locked'),
          bounds: () => el.getBoundingClientRect(),
        }))
        let view
        try {
          view = cameraView(sessionStorage.getItem(storage))
        } catch {}
        instance = mountAtlas(
          canvas.current,
          targets,
          (id) => navigate(home ? '/vara' : '/vara/' + id),
          view,
          (v) => {
            try {
              sessionStorage.setItem(storage, JSON.stringify(v))
            } catch {}
          },
        )
        set(instance)
      })
      .catch(() => {
        if (!disposed) fail(true)
      })
    return () => {
      disposed = true
      instance?.dispose()
    }
  }, [ids, home, navigate, storage, failed, loadAtlas])
  const issue = failed ? a.offline : config && config.environment !== 'dev' ? a.unsupported : null
  return (
    <div className={'atlas ' + (home ? 'globe' : 'nations')}>
      <canvas ref={canvas} aria-label={home ? a.choose : p.pick} />
      <aside>
        <div className="eyebrow">
          <Globe2 />
          {home ? a.world : t.continent}
        </div>
        <h1>{home ? a.choose : p.pick}</h1>
        <div className="chart-help">
          <Compass />
          {a.rotate}
          {!home && config && ' · ' + config.symbol}
        </div>
      </aside>
      {home ? (
        <>
          {['Ethereum', 'BSC'].map((id) => (
            <div key={id} data-region={id.toLowerCase()} data-locked="">
              <div className="veil">
                <LockKeyhole />
                {id}
                <small>{a.soon}</small>
              </div>
            </div>
          ))}
          <div data-region="vara">
            <button className="destination" onClick={() => navigate('/vara')}>
              <span>
                <strong>Vara</strong>
              </span>
              <b>
                {a.visit}
                <ArrowRight />
              </b>
            </button>
          </div>
          {recent && (
            <button className="resume" onClick={() => navigate(countryPath(recent))}>
              <RotateCcw />
              <span>
                {a.resume}
                <strong>
                  {recent[0]?.toUpperCase()}
                  {recent.slice(1)}
                </strong>
              </span>
              <ChevronRight />
            </button>
          )}
        </>
      ) : (
        countries.map((c) => (
          <div data-region={c.id} key={c.id}>
            <div className="nation-card">
              <div className="nation-title">
                <strong>{c.name}</strong> <small>{c.token}</small>
              </div>
              <small>{c.id === 'aurora' ? p.aurora : p.solara}</small>
              <div className="stats">
                {c.explored !== undefined && (
                  <span>
                    {a.plots} {c.explored}/{c.total}
                  </span>
                )}
                {c.owned !== undefined && (
                  <span>
                    {landCopy[locale].mine} {c.owned}
                  </span>
                )}
              </div>
              <div className="entry">
                <button className="dark" onClick={() => navigate(countryPath(c.id))}>
                  {a.browse} <ArrowRight />
                </button>
                <button onClick={() => apply?.(c.id)}>
                  <BookUser />
                  <span>
                    {c.passport ? serial(c.passport.serial) : a.apply}
                    {!c.passport && (
                      <small>
                        {c.price} {c.nativeSymbol}
                      </small>
                    )}
                  </span>
                </button>
              </div>
            </div>
          </div>
        ))
      )}
      {((!home && !countries.length) || error) && (
        <div className="loading" role="status">
          {issue ??
            (error ? (
              t.loadFailed
            ) : (
              <>
                <LoaderCircle className="spin" />
                {p.loading}
              </>
            ))}
          {(failed || error) && (
            <button onClick={() => (error ? location.reload() : game?.retry())}>{t.reload}</button>
          )}
        </div>
      )}
      <nav aria-label={t.controls}>
        <button aria-label={t.reset} onClick={() => stage?.reset()}>
          <RotateCcw />
        </button>
        <div className="zoom">
          <button aria-label={t.zoomIn} onClick={() => stage?.scale(1.12)}>
            <Plus />
          </button>
          <button aria-label={t.zoomOut} onClick={() => stage?.scale(1 / 1.12)}>
            <Minus />
          </button>
        </div>
      </nav>
    </div>
  )
}
