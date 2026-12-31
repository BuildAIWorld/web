import { Dialog } from '../../ui/dialog'
import { Button, CloseButton } from '../../ui/controls'
import { useRef, useLayoutEffect, type CSSProperties } from 'react'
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
} from 'lucide-react'
import { isBirthplace, worldPoint } from '@myaiworld/vara/game'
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

function originColumns(count: number) {
  if (count <= 1) return 1
  let columns = Math.min(4, Math.ceil(Math.sqrt(count)))
  let bestDifference = Infinity
  for (let cols = 2; cols <= 4; cols++) {
    if (count % cols !== 0) continue
    const difference = Math.abs(cols - count / cols)
    // Prefer the wider layout when two exact fits are transposes.
    if (difference <= bestDifference) {
      columns = cols
      bestDifference = difference
    }
  }
  return columns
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
    const selected = element.querySelector<HTMLButtonElement>('[aria-pressed=true]')
    const target = selected ?? element.querySelector<HTMLButtonElement>('.origin-dismiss')
    target?.focus({ preventScroll: true })
    selected?.scrollIntoView({ block: 'nearest' })
  }, [help])
  return (
    <Dialog
      open
      dismissOutside
      onRequestClose={close}
      dialogRef={dialog}
      className="ui-ocean origin-dialog"
      data-help={help}
      aria-labelledby="origin-title"
      aria-describedby="origin-description"
    >
      <div className="origin-content">
        <div className="origin-top">
          {help ? <MapPin /> : <Compass />}
          <h2 id="origin-title">{help ? g.help : g.origins}</h2>
          {!help && <b>{centers.length}</b>}
          <CloseButton
            className="origin-dismiss"
            aria-label={messages[locale].close}
            onClick={close}
          />
        </div>
        <p id="origin-description">{help ? g.intro : c.info}</p>
        {help ? (
          <>
            <ol>
              <li>{g.choose}</li>
              <li>{g.register}</li>
            </ol>
            <Button variant="primary" className="wild-go" onClick={browse}>
              <Compass size={17} />
              {g.origins}
              <ArrowRight size={16} />
            </Button>
          </>
        ) : (
          <div
            className="origin-grid"
            style={{ '--origin-columns': originColumns(centers.length) } as CSSProperties}
          >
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
                      {p ? wood : '—'}
                    </span>
                    <span title={l.ore}>
                      <Pickaxe size={13} aria-label={l.ore} />
                      {p ? ore : '—'}
                    </span>
                  </span>
                  <span className="origin-counts">
                    <span>
                      {c.born} {population[index]}
                    </span>
                    <span>
                      {c.available} {p ? available : '—'}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </Dialog>
  )
}
