import { useState } from 'react'
import { ArrowLeft, MapPin, RefreshCw, Wallet } from 'lucide-react'
import type { LandQuote, Plot } from '@myaiworld/protocol'
import { key } from '@myaiworld/game-core'
import type { useGame } from '../../app/useGame'
import { messages, type Locale } from '../../i18n'
import { copy } from '../passport/copy'
import { landCopy } from './copy'
import { Holdings } from './Holdings'
import { GatherPanel } from './GatherPanel'
import './land.css'

export function LandPanel({
  game,
  locale,
  close,
  initial,
  section: initialSection,
}: {
  game: ReturnType<typeof useGame>
  locale: Locale
  close: () => void
  initial?: string
  section?: 'mine' | 'gather'
}) {
  const t = landCopy[locale],
    common = messages[locale]
  const { land, world, wallet, selection, clear, toggle } = game
  const live = land.live
  const [section, show] = useState<'land' | 'mine' | 'gather'>(
    initialSection ?? (initial ? 'gather' : 'land'),
  )
  const [parcel, selectParcel] = useState(initial ?? '')
  const [quote, setQuote] = useState<{ offer: LandQuote; round: number; cells: string }>()
  const [phase, stage] = useState<'loading' | 'signing' | 'joining' | 'failed'>()
  const busy = !!phase && phase !== 'failed'
  if (!live || !world || land.error)
    return (
      <>
        <h2 id="dialog-title">{t.live}</h2>
        {land.error ? (
          <>
            <p role="alert">{t.error}</p>
            <button className="dark option" onClick={land.refresh}>
              {common.refresh}
            </button>
          </>
        ) : (
          <p role="status">{t.loading}</p>
        )}
        <button
          className="ghost option"
          onClick={() => {
            game.navigate('/vara')
            close()
          }}
        >
          {common.continent}
        </button>
      </>
    )
  function locate(id: string) {
    game.locate(id)
    close()
  }
  function gather(id: string) {
    selectParcel(id)
    show('gather')
  }
  if (section === 'mine')
    return (
      <Holdings
        locate={locate}
        state={live.state}
        locale={locale}
        back={() => show('land')}
        gather={gather}
      />
    )
  if (section === 'gather')
    return (
      <GatherPanel
        initial={parcel}
        live={live}
        wallet={wallet}
        locale={locale}
        back={() => show('land')}
      />
    )
  const { state: s, client } = live
  const { privateCell, publicCell, symbol } = s.fees
  const pending = s.pending.length > 0
  const full = s.deadline > 0 && s.block >= s.deadline
  const remaining = s.deadline ? s.deadline - s.block : s.window
  const selected = world.frontier.filter((c) => selection.includes(key(c)))
  const cells = selected.map(key).join(' · ')
  const offer = quote?.round === s.round && quote.cells === cells ? quote.offer : undefined
  const last = s.last
  const plotInfo = (p: Plot) =>
    [
      p.private ? t.owned : t.public,
      p.elevation <= 0 ? t.water : p.elevation >= 3 ? t.ridge : t.plain,
      t.initial,
      t.wood + ' ' + p.wood,
      t.ore + ' ' + p.ore,
    ].join(' · ')
  async function review() {
    stage('loading')
    try {
      setQuote({ round: s.round, cells, offer: await client.quote(s.round, selected) })
      stage(undefined)
    } catch {
      stage('failed')
    }
  }
  async function sign() {
    if (!offer || !wallet.connection) return
    stage('signing')
    try {
      await offer.submit(wallet.connection, () => stage('joining'))
      clear()
      setQuote(undefined)
      stage(undefined)
      land.refresh()
    } catch {
      setQuote(undefined)
      stage('failed')
    }
  }
  return (
    <div className="land">
      <h2 id="dialog-title">{offer ? t.review : t.live}</h2>
      <div className="round">
        <strong>
          {world.country.name} · {t.round} {s.round}
        </strong>
        <span>
          {full ? t.settling : s.deadline ? t.close + ' #' + s.deadline : s.window + ' ' + t.blocks}
        </span>
      </div>
      {!offer && (
        <div className="land-tools">
          <button className="option" disabled={busy} onClick={() => show('mine')}>
            {t.mine}
          </button>
          <button className="option" disabled={busy} onClick={() => gather('')}>
            {t.gather}
          </button>
        </div>
      )}
      {pending ? (
        <div className="registered">
          <strong>
            {t.pending} · {s.pending.map(key).join(' / ')}
          </strong>
          <progress max={s.window} value={Math.max(0, s.window - remaining)} />
          <small>
            {Math.max(0, remaining)} {t.blocks} · {s.pending.length * privateCell} {symbol}
          </small>
        </div>
      ) : (
        !full && (
          <>
            {!offer ? (
              <>
                <p>
                  {t.territory} {s.width} × {s.height} · {s.batch} {t.slots}
                </p>
                <div className="cells">
                  {world.frontier.map((c) => (
                    <button
                      key={key(c)}
                      aria-pressed={selection.includes(key(c))}
                      disabled={
                        busy || (!selection.includes(key(c)) && selection.length >= s.batch)
                      }
                      onClick={() => toggle(key(c))}
                    >
                      {key(c)}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="order">{cells}</p>
            )}
            <dl>
              <dt>{common.rates}</dt>
              <dd>
                {privateCell} / {publicCell} {symbol}
              </dd>
              <dt>
                {common.limit} · {selected.length}
              </dt>
              <dd>
                {selected.length * privateCell} {symbol}
              </dd>
              {offer && (
                <>
                  <dt>{t.gas}</dt>
                  <dd>
                    ≈ {offer.networkReserve} {symbol}
                  </dd>
                </>
              )}
            </dl>
            <small>{t.note}</small>
            {phase === 'failed' ? (
              <>
                <p role="alert">{t.error}</p>
                <button
                  className="option"
                  onClick={() => {
                    stage(undefined)
                    land.refresh()
                  }}
                >
                  <RefreshCw />
                  {common.refresh}
                </button>
              </>
            ) : !offer ? (
              <button className="option dark" disabled={busy || !selected.length} onClick={review}>
                {t.review}
              </button>
            ) : !offer.canPay ? (
              <p role="alert">{t.low}</p>
            ) : wallet.connection ? (
              <button className="option dark" disabled={busy} onClick={sign}>
                <Wallet />
                {t.sign}
              </button>
            ) : (
              <>
                {wallet.names.length ? (
                  wallet.names.map((name) => (
                    <button
                      className="option"
                      key={name}
                      disabled={wallet.busy}
                      onClick={() => wallet.choose(name)}
                    >
                      {name}
                    </button>
                  ))
                ) : (
                  <p>{common.noWallet}</p>
                )}
                {wallet.error && <p role="alert">{common[wallet.error]}</p>}
              </>
            )}
            {offer && (
              <button className="ghost option" disabled={busy} onClick={() => setQuote(undefined)}>
                <ArrowLeft />
                {copy[locale].edit}
              </button>
            )}
          </>
        )
      )}
      {phase && phase !== 'failed' && (
        <p role="status">{phase === 'signing' ? common.signing : t[phase]}</p>
      )}
      {last && !offer && !pending && (
        <div className="receipt">
          <strong>
            {t.receipt} · #{last.round}
          </strong>
          {last.cells.map((cell) => {
            const p = s.plots.find((row) => key(row) === key(cell) && row.round === last.round)
            return (
              <div key={key(cell)}>
                <b>{key(cell)}</b>
                <span>{!p ? t.expired : p.discoverer === s.owner ? plotInfo(p) : t.lost}</span>
              </div>
            )
          })}
          <strong>
            {t.paid} {last.charged} · {t.refund} {last.cells.length * privateCell - last.charged}{' '}
            {symbol}
          </strong>
        </div>
      )}
      {!offer && (
        <details>
          <summary>
            {t.survey} · {s.plots.length}
          </summary>
          <p>
            {t.remaining} · {t.wood} {s.unassigned.wood} · {t.ore} {s.unassigned.ore}
          </p>
          {s.plots.map((p) => (
            <div className="plot" key={key(p)}>
              <button
                className="map-link"
                aria-label={t.locate + ' ' + key(p)}
                title={t.locate}
                onClick={() => locate(key(p))}
              >
                <MapPin />
              </button>
              <b>{key(p)}</b> {plotInfo(p)}
              <small title={p.discoverer}>
                #{p.round} · {p.discoverer.slice(0, 10)}…{p.discoverer.slice(-6)}
              </small>
            </div>
          ))}
        </details>
      )}
      {!offer && (
        <button
          className="ghost option"
          disabled={busy}
          onClick={() => {
            game.navigate('/vara')
            close()
          }}
        >
          {common.continent}
        </button>
      )}
    </div>
  )
}
