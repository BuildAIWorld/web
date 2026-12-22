import { MapTray } from '../../ui/layout'
import { CloseButton } from '../../ui/controls'
import { MapPin } from 'lucide-react'
import type { Plot, ResourceSite } from '@myaiworld/protocol'
import { key } from '@myaiworld/game-core'
import { messages, type Locale } from '../../i18n'
import { landCopy } from './copy'

export function PlotTray({
  plot,
  site,
  owner,
  locale,
  gather,
  reset,
}: {
  plot: Plot
  site?: ResourceSite
  owner: string
  locale: Locale
  gather?: () => void
  reset: () => void
}) {
  const t = landCopy[locale]
  const mine = plot.private && plot.discoverer === owner
  const title = mine ? t.mine : plot.private ? t.owned : t.public
  const terrain = plot.elevation <= 0 ? t.water : plot.elevation >= 3 ? t.ridge : t.plain
  const closed = site?.owner && site.share === null
  const empty = site?.wood === 0 && site.ore === 0
  const canOpen = site && (mine || (!closed && !empty))
  return (
    <MapTray
      key={key(plot)}
      detail={
        site && (
          <small>
            {t.initial} · {t.wood} {plot.wood} / {t.ore} {plot.ore}
          </small>
        )
      }
      className="tray plot-tray"
      aria-label={title + ' ' + key(plot)}
    >
      <div className="marker">
        <MapPin />
      </div>
      <div className="summary" aria-live="polite">
        <strong>
          {title} · {key(plot)} · {terrain}
        </strong>
        <small>
          {site ? (
            <>
              {t.left} · {t.wood} {site.wood} / {t.ore} {site.ore}
            </>
          ) : (
            t.unavailable
          )}
        </small>
        {site && (empty || closed || (site.owner && site.share !== null)) && (
          <small>{empty ? t.depleted : closed ? t.closed : t.share + ' ' + site.share + '%'}</small>
        )}
      </div>
      {canOpen && gather && (
        <button className="dark" onClick={gather}>
          {t.gather}
        </button>
      )}
      <CloseButton className="ghost" aria-label={messages[locale].back} onClick={reset} />
    </MapTray>
  )
}
