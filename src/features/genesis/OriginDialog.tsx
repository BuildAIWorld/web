import { useRef, useLayoutEffect } from 'react'
import {
  ArrowRight,
  Pickaxe,
  TreePine,
  Check,
  Compass,
  MapPin,
  MountainSnow,
  Sprout,
  Trees,
  X,
} from 'lucide-react'
import { isBirthplace, worldPoint } from '@myaiworld/vara/wallet'
import { messages, type Locale } from '../../i18n'
import { ceremony } from './ceremonyCopy'
import { genesisCopy } from './copy'
import { sample, type Plot } from './atlasData'
import { guide } from './mapGuide'
import './origins.css'

type Props = {
  locale: Locale
  centers: number[]
  population: number[]
  plots: ReadonlyMap<number, Plot>
  current?: number
  help: boolean
  close: () => void
  browse: () => void
  jump: (id: number) => void
}
export function OriginDialog({
  locale,
  centers,
  population,
  plots,
  current,
  help,
  close,
  browse,
  jump,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const g = guide[locale],
    c = ceremony[locale],
    l = genesisCopy[locale]
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  useLayoutEffect(() => {
    const element = dialog.current!
    const selected = element.querySelector<HTMLButtonElement>('[aria-pressed=true]')
    const target = selected ?? element.querySelector<HTMLButtonElement>('.origin-dismiss')
    target?.focus({ preventScroll: true })
    selected?.scrollIntoView({ block: 'nearest' })
  }, [help])
  return (
    <dialog
      ref={dialog}
      className="origin-dialog"
      data-help={help}
      aria-labelledby="origin-title"
      aria-describedby="origin-description"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="origin-content">
        <div className="origin-top">
          {help ? <MapPin /> : <Compass />}
          <h2 id="origin-title">{help ? g.help : g.origins}</h2>
          {!help && <b>{centers.length}</b>}
          <button className="origin-dismiss" aria-label={messages[locale].close} onClick={close}>
            <X size={18} />
          </button>
        </div>
        <p id="origin-description">{help ? g.intro : c.info}</p>
        {help ? (
          <>
            <ol>
              <li>{g.choose}</li>
              <li>{g.register}</li>
            </ol>
            <button className="wild-go" onClick={browse}>
              <Compass size={17} />
              {g.origins}
              <ArrowRight size={16} />
            </button>
          </>
        ) : (
          <div className="origin-grid">
            {centers.map((id, index) => {
              const { x, z } = worldPoint(id)
              const p = plots.get(id)
              const nearby = sample(plots, id)
              const available = nearby.filter(({ plot }) => isBirthplace(plot)).length
              const wood = nearby.reduce((n, { plot }) => n + plot.wood, 0)
              const ore = nearby.reduce((n, { plot }) => n + plot.ore, 0)
              const kind = p && p.elevation >= 3 ? 'peak' : p && p.wood >= 14 ? 'forest' : 'grass'
              const Icon = kind === 'peak' ? MountainSnow : kind === 'forest' ? Trees : Sprout
              return (
                <button
                  key={id}
                  type="button"
                  data-kind={kind}
                  aria-pressed={current === id}
                  onClick={() => jump(id)}
                >
                  <span className="origin-name">
                    <Icon size={18} />
                    {g.origin} {String(index + 1).padStart(2, '0')}
                    {current === id && <Check size={14} />}
                  </span>
                  <span className="origin-coords">
                    <span>{g.coords}</span>
                    <span>
                      <i>X</i> {x}
                    </span>
                    <span>
                      <i>Z</i> {z}
                    </span>
                  </span>
                  <span className="origin-inventory">
                    <span title={l.wood}>
                      <TreePine size={13} aria-label={l.wood} />
                      {wood}
                    </span>
                    <span title={l.ore}>
                      <Pickaxe size={13} aria-label={l.ore} />
                      {ore}
                    </span>
                  </span>
                  <span className="origin-counts">
                    <span>
                      {c.born} {population[index]}
                    </span>
                    <span>
                      {c.available} {available}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </dialog>
  )
}
