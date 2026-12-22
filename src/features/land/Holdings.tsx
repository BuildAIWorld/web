import { ChoiceGroup } from '../../ui/fields'
import { KeyValueList } from '../../ui/display'
import { InlineNotice, EmptyState } from '../../ui/feedback'
import { Button, OptionButton } from '../../ui/controls'
import { useState } from 'react'
import { ArrowLeft, MapPin } from 'lucide-react'
import { holdings, key } from '@myaiworld/game-core'
import type { LandSnapshot, Plot } from '@myaiworld/protocol'
import type { Locale } from '../../i18n'
import { landCopy } from './copy'

function Shape({ plots, active }: { plots: Plot[]; active: string }) {
  const xs = plots.map((p) => p.x),
    zs = plots.map((p) => p.z)
  const left = Math.min(...xs),
    top = Math.min(...zs)
  const width = Math.max(...xs) - left + 1,
    height = Math.max(...zs) - top + 1
  return (
    <svg className="parcel-shape" aria-hidden="true" viewBox={[left, top, width, height].join(' ')}>
      {plots.map((p) => (
        <rect
          key={key(p)}
          x={p.x + 0.025}
          y={p.z + 0.025}
          width={0.95}
          height={0.95}
          rx={0.08}
          fill={key(p) === active ? '#ffbe48' : '#238472'}
        />
      ))}
    </svg>
  )
}

export function Holdings({
  state,
  locale,
  back,
  gather,
  locate,
}: {
  state: LandSnapshot
  locale: Locale
  back: () => void
  gather: (id: string) => void
  locate: (id: string) => void
}) {
  const t = landCopy[locale]
  const groups = holdings(state)
  const [active, set] = useState('')
  const group = groups.find((g) => g.some((p) => key(p) === active)) ?? groups[0]
  const plot = group?.find((p) => key(p) === active) ?? group?.[0]
  const site = plot && state.stock?.sites.find((s) => key(s) === key(plot))
  return (
    <div className="land holdings">
      <h2 id="dialog-title">
        {t.mine} · {groups.flat().length}
      </h2>
      {!plot || !group ? (
        <EmptyState>{t.emptyLand}</EmptyState>
      ) : (
        <>
          <div className="round">
            <strong>
              {t.previewGroup} · {group.length}
            </strong>
            <span>{key(plot)}</span>
          </div>
          <Shape plots={group} active={key(plot)} />
          <ChoiceGroup className="cells" label={t.mine}>
            {groups.flat().map((p) => (
              <Button key={key(p)} aria-pressed={key(p) === key(plot)} onClick={() => set(key(p))}>
                {key(p)}
              </Button>
            ))}
          </ChoiceGroup>
          <KeyValueList>
            <dt>
              {t.round} {plot.round}
            </dt>
            <dd>{plot.elevation <= 0 ? t.water : plot.elevation >= 3 ? t.ridge : t.plain}</dd>
            <dt>{t.initial}</dt>
            <dd>
              {t.wood} {plot.wood} · {t.ore} {plot.ore}
            </dd>
            {site && (
              <>
                <dt>{t.left}</dt>
                <dd>
                  {t.wood} {site.wood} · {t.ore} {site.ore}
                </dd>
                <dt>{t.share}</dt>
                <dd>{site.share === null ? t.closed : site.share + '%'}</dd>
              </>
            )}
          </KeyValueList>
          <small>{t.edges}</small>
          <OptionButton onClick={() => locate(key(plot))}>
            <MapPin />
            {t.locate}
          </OptionButton>
          {site ? (
            <OptionButton className="dark" onClick={() => gather(key(plot))}>
              {t.gather}
            </OptionButton>
          ) : (
            <InlineNotice tone="error">{t.unavailable}</InlineNotice>
          )}
        </>
      )}
      <OptionButton className="ghost" onClick={back}>
        <ArrowLeft />
        {t.live}
      </OptionButton>
    </div>
  )
}
