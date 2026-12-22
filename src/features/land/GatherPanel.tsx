import { Field, AmountField, SegmentedControl } from '../../ui/fields'
import { KeyValueList } from '../../ui/display'
import { SigningStatus } from '../auth/WalletChoices'
import { InlineNotice, EmptyState } from '../../ui/feedback'
import { OptionButton, Select } from '../../ui/controls'
import { Reconnect } from '../auth/WalletStatus'
import { useState } from 'react'
import { ArrowLeft, Wallet } from 'lucide-react'
import { key } from '@myaiworld/game-core'
import type { GatherAction, GatherQuote, ResourceSite } from '@myaiworld/protocol'
import type { useGame } from '../../app/useGame'
import { messages, type Locale } from '../../i18n'
import { copy } from '../passport/copy'
import { landCopy } from './copy'

type Game = ReturnType<typeof useGame>
type Props = {
  initial: string
  live: NonNullable<Game['land']['live']>
  wallet: Game['wallet']
  locale: Locale
  back: () => void
}
export function GatherPanel({ initial, live, wallet, locale, back }: Props) {
  const t = landCopy[locale],
    common = messages[locale]
  const { state, client } = live
  const { stock, owner } = state
  const [selected, select] = useState(initial)
  const [action, choose] = useState<GatherAction>(() =>
    stock?.sites.find((p) => key(p) === initial)?.wood === 0 ? 'ore' : 'wood',
  )
  const [value, setValue] = useState('1')
  const [phase, stage] = useState<'loading' | 'signing' | 'waiting' | 'failed' | 'confirmed'>()
  const [offer, setOffer] = useState<{ quote: GatherQuote; site: ResourceSite }>()
  const busy = phase === 'loading' || phase === 'signing' || phase === 'waiting'
  const sites = stock?.sites ?? []
  const site = sites.find((p) => key(p) === selected)
  const mine = site?.owner === owner
  const collecting = action === 'wood' || action === 'ore'
  const n = Number(value)
  const max = collecting ? Math.min(10, site?.[action] ?? 0) : 99
  const allowed = site && (!site.owner || mine || site.share !== null)
  const valid = collecting
    ? allowed && n >= 1 && n <= max
    : mine && value !== '' && n >= 0 && n <= max
  const title = (p: ResourceSite) => (!p.owner ? t.public : p.owner === owner ? t.mine : t.owned)
  const label = (a: GatherAction) => (a === 'close' ? t.closeSite : t[a])
  function change(a: GatherAction, p: ResourceSite) {
    choose(a)
    setValue(a === 'open' ? String(p.share ?? 20) : a === 'close' ? '0' : '1')
    stage(undefined)
  }
  async function review() {
    if (!site || !valid || !Number.isInteger(n)) return
    stage('loading')
    try {
      const quote = await client.gather(site, action, n)
      setOffer({ site, quote })
      stage(undefined)
    } catch {
      stage('failed')
    }
  }
  async function submit() {
    if (!wallet.connection || !offer) return
    stage('signing')
    try {
      await offer.quote.submit(wallet.connection, () => stage('waiting'))
      stage('confirmed')
      live.sync()
    } catch {
      stage('failed')
    }
    setOffer(undefined)
  }
  return (
    <div className="land gather">
      <h2 id="dialog-title">{t.gather}</h2>
      {!stock ? (
        <InlineNotice tone="error">{t.unavailable}</InlineNotice>
      ) : (
        <>
          <div className="round">
            <strong>{t.inventory}</strong>
            <span>
              {t.wood} {stock.inventory.wood} · {t.ore} {stock.inventory.ore}
            </span>
          </div>
          {!sites.length ? (
            <EmptyState>{t.noSites}</EmptyState>
          ) : (
            <>
              <Field label={t.survey}>
                <Select
                  value={selected}
                  disabled={busy || !!offer}
                  onChange={(e) => {
                    const p = sites.find((p) => key(p) === e.target.value)
                    if (p) {
                      select(key(p))
                      change(p.wood ? 'wood' : 'ore', p)
                    }
                  }}
                >
                  <option value="" disabled>
                    —
                  </option>
                  {sites.map((p) => (
                    <option key={key(p)} value={key(p)}>
                      {key(p)} · {title(p)} · {t.wood} {p.wood} / {t.ore} {p.ore}
                    </option>
                  ))}
                </Select>
              </Field>
              {site && (
                <>
                  <KeyValueList>
                    <dt>{t.left}</dt>
                    <dd>
                      {t.wood} {site.wood} · {t.ore} {site.ore}
                    </dd>
                    {site.owner && (
                      <>
                        <dt>{t.share}</dt>
                        <dd>{site.share === null ? t.closed : site.share + '%'}</dd>
                      </>
                    )}
                  </KeyValueList>
                  {!offer && allowed && (
                    <>
                      <SegmentedControl className="actions" label={t.gather}>
                        {(['wood', 'ore', 'open', 'close'] as const).map((a) => {
                          const resource = a === 'wood' || a === 'ore'
                          if (!resource && (!mine || (a === 'close' && site.share === null)))
                            return null
                          return (
                            <OptionButton
                              inline
                              key={a}
                              disabled={busy || (resource && !site[a])}
                              aria-pressed={action === a}
                              onClick={() => change(a, site)}
                            >
                              {label(a)}
                            </OptionButton>
                          )
                        })}
                      </SegmentedControl>
                      {collecting && max === 0 && (
                        <p role="status">
                          {label(action)} · {t.left} 0
                        </p>
                      )}
                      {action !== 'close' && max > 0 && (
                        <Field
                          label={collecting ? t.amount + ' (1–' + max + ')' : t.share + ' (0–99%)'}
                        >
                          <AmountField
                            type="number"
                            min={collecting ? 1 : 0}
                            max={max}
                            step={1}
                            disabled={busy}
                            value={value}
                            onChange={(e) => {
                              setValue(e.target.value)
                              stage(undefined)
                            }}
                          />
                        </Field>
                      )}
                      {max > 0 && (
                        <OptionButton
                          className="dark"
                          disabled={busy || !valid || !Number.isInteger(n)}
                          onClick={review}
                        >
                          {t.reviewAction}
                        </OptionButton>
                      )}
                    </>
                  )}
                  {offer && (
                    <>
                      <div className="order">
                        {label(action)} {action === 'close' ? '' : collecting ? n : n + '%'}
                      </div>
                      <KeyValueList>
                        {collecting && (
                          <>
                            <dt>{t.collector}</dt>
                            <dd>{offer.quote.collector}</dd>
                            <dt>{t.proprietor}</dt>
                            <dd>{offer.quote.proprietor}</dd>
                          </>
                        )}
                        <dt>{t.gas}</dt>
                        <dd>
                          ≈ {offer.quote.networkReserve} {state.fees.symbol}
                        </dd>
                      </KeyValueList>
                      {!busy &&
                        (offer.site.version !== site.version ? (
                          <InlineNotice tone="error">{t.error}</InlineNotice>
                        ) : !offer.quote.canPay ? (
                          <InlineNotice tone="error">{t.low}</InlineNotice>
                        ) : wallet.connection ? (
                          <OptionButton className="dark" onClick={submit}>
                            <Wallet />
                            {t.confirm}
                          </OptionButton>
                        ) : (
                          <Reconnect {...{ wallet, locale }} />
                        ))}
                    </>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
      {phase && (
        <SigningStatus
          tone={phase === 'failed' ? 'error' : phase === 'confirmed' ? 'success' : 'pending'}
        >
          {phase === 'failed' ? t.error : phase === 'signing' ? common.signing : t[phase]}
        </SigningStatus>
      )}
      <OptionButton
        className="ghost"
        disabled={busy}
        onClick={() => (offer ? setOffer(undefined) : back())}
      >
        <ArrowLeft />
        {offer ? copy[locale].edit : t.live}
      </OptionButton>
    </div>
  )
}
