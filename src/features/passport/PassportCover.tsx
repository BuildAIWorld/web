import { useRef } from 'react'
import type { Country, PlayerSession } from '@myaiworld/protocol'
import type { Locale } from '../../i18n'
import type { PassportArt } from '../../../../assets/system/templates/passport/artwork'
import { copy } from './copy'
import { Autograph } from './Autograph'
import './binding.css'

export function PassportCover({
  country,
  art,
  player,
  open,
}: {
  country: Country
  art?: PassportArt
  player: PlayerSession
  open: boolean
}) {
  const book = country.passport
  return (
    <div className="binding">
      <div className="jacket" aria-hidden="true">
        {art ? (
          <img draggable={false} src={art.cover} alt="" />
        ) : (
          <span>
            {country.name}
            <br />
            PASSPORT
            <br />
            {player.network.toUpperCase()} Network
          </span>
        )}
      </div>
      <div className="upper-page" aria-hidden={!open}>
        <div className="scene">{art && <img src={art.landscape} alt="" />}</div>
        <div className="sign-page">
          <div className="hand">
            {book ? <Autograph owner={book.owner} name={book.name} /> : <b>—</b>}
            <span>HOLDER’S SIGNATURE</span>
          </div>
          {book && art && (
            <img src={art.seal} className="official" alt={country.name + ' · Issued'} />
          )}
        </div>
      </div>
    </div>
  )
}

export function PassportTurn({
  name,
  open,
  id,
  locale,
  setOpen,
}: {
  name: string
  open: boolean
  id: string
  locale: Locale
  setOpen: (value: boolean) => void
}) {
  const t = copy[locale]
  const start = useRef<{ x: number; y: number } | undefined>(undefined)
  const swiped = useRef(false)
  return (
    <button
      type="button"
      className="turn-page"
      aria-expanded={open}
      aria-controls={id + '-pages'}
      aria-label={name + ' · ' + (open ? t.closeBook : t.openBook)}
      onPointerDown={(e) => {
        if (!e.isPrimary) return
        swiped.current = false
        start.current = { x: e.clientX, y: e.clientY }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerCancel={() => {
        start.current = undefined
      }}
      onPointerUp={(e) => {
        if (!start.current || !e.isPrimary) return
        const dx = e.clientX - start.current.x
        const dy = e.clientY - start.current.y
        start.current = undefined
        if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy)) {
          swiped.current = true
          setOpen(dx < 0)
        }
      }}
      onClick={(e) => {
        if (!swiped.current || e.detail === 0) setOpen(!open)
        swiped.current = false
      }}
    />
  )
}
