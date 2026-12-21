import { useEffect, useId, useState } from 'react'
import { BadgeCheck, ChevronLeft, ChevronRight } from 'lucide-react'
import type { Country, PassportClient, PlayerSession, PublicProfile } from '@myaiworld/protocol'
import type { Locale } from '../../i18n'
import { copy } from './copy'
import { designFor, birthplace } from './catalog'
import { artwork } from '../../../../assets/system/templates/passport/artwork'
import { PassportPages } from './PassportPages'
import { PassportTurn } from './PassportCover'
import { PassportProof } from './PassportProof'
import './folio.css'

export function PassportBook({
  country,
  countries,
  profile,
  player,
  locale,
  client,
  newlyIssued,
}: {
  country: Country
  countries: Country[]
  profile: PublicProfile
  player: PlayerSession
  locale: Locale
  client: PassportClient
  newlyIssued: boolean
}) {
  const book = country.passport,
    t = copy[locale]
  const birth = birthplace(countries)
  const design = designFor(player.network, country)
  const art = design && artwork[design]
  const id = useId()
  // Open the historical RPC reader on demand and retain its result for this dialog.
  const [view, show] = useState<'initial' | 'record' | 'book'>('initial')
  const evidence = view === 'record'
  const [open, setOpen] = useState(!book)
  const showName = !profile.bio && (!book || Array.from(profile.name).length > 8)

  useEffect(() => {
    if (!newlyIssued) return
    const timer = window.setTimeout(() => setOpen(true), 450)
    return () => window.clearTimeout(timer)
  }, [newlyIssued])

  return (
    <div className="folio" data-design={design}>
      <div hidden={evidence}>
        <div className="binder" data-open={open}>
          <PassportPages {...{ country, profile, birth, player, art, open, id }} />
          {book && <PassportTurn {...{ open, id, locale, setOpen }} name={country.name} />}
        </div>
        {(showName || profile.bio) && (
          <div className="caption" aria-hidden={!open}>
            <div>
              {showName ? (
                <div className="full-name">
                  <bdi>{profile.name}</bdi>
                </div>
              ) : (
                <blockquote className="biography" aria-label="Biography">
                  <bdi>{profile.bio}</bdi>
                  <cite>
                    — <bdi>{profile.name}</bdi>
                  </cite>
                </blockquote>
              )}
            </div>
          </div>
        )}
      </div>
      {book && (
        <>
          <div id={id + '-record'} hidden={!evidence}>
            {view !== 'initial' && (
              <PassportProof {...{ country, birth, player, locale, client }} />
            )}
          </div>
          <div className="book-actions">
            <span>
              <BadgeCheck aria-hidden="true" />
              {t.finalized}
            </span>
            <button
              type="button"
              aria-expanded={evidence}
              aria-controls={id + '-record'}
              onClick={() => show(evidence ? 'book' : 'record')}
            >
              {evidence ? (
                <>
                  <ChevronLeft />
                  {t.viewPassport}
                </>
              ) : (
                <>
                  {t.viewProof}
                  <ChevronRight />
                </>
              )}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
