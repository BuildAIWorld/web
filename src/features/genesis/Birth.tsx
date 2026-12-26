import { Field, ChoiceGroup, SegmentedControl } from '../../ui/fields'
import { Dialog } from '../../ui/dialog'
import { CloseButton, Button, Checkbox, Input, OptionButton, Select } from '../../ui/controls'
import { direct } from '../../app/direct'
import { Reconnect } from '../auth/WalletStatus'
import { useEffect, useRef, useState } from 'react'
import {
  UserRound,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  LayoutGrid,
  Check,
  Blocks,
} from 'lucide-react'
import {
  validBirth,
  isBirthplace,
  worldPoint,
  type GenesisSnapshot,
  type GenesisClient,
  type Appearance,
} from '@myaiworld/vara/game'
import type { Game } from '../../app/useGame'
import { loadPortrait, type PortraitView } from '../../app/scenePortrait'
import { messages, type Locale } from '../../i18n'
import { BirthplaceThumbnail } from '@myaiworld/assets/interface.js'
import { birthCopy } from './birthCopy'
import { genesisCopy, quoteNotice } from './copy'
import { useQuoteScope } from './useGenesis'
import { ceremony } from './ceremonyCopy'
import { feeAmount, feeSplit } from './fees'
import { travelCopy } from './travel'
import './birth.css'
import './ceremony.css'

export type Draft = Appearance & { tile: number }
export const serial = (n: number) => 'VARA-' + String(n).padStart(12, '0')

type Stage = 'idle' | 'forming' | 'born'
export function Portrait({
  model,
  locale,
  stage,
  view = 'birth',
}: {
  view?: PortraitView
  model: number
  locale: Locale
  stage: Stage
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const current = useRef(model)
  const framing = useRef(view)
  const state = useRef(stage)
  state.current = stage
  const [error, fail] = useState(false)
  const scene = useRef<
    ReturnType<Awaited<ReturnType<typeof loadPortrait>>['portrait']> | undefined
  >(undefined)
  useEffect(() => {
    let disposed = false
    void loadPortrait()
      .then(({ portrait }) => {
        if (!disposed && ref.current) {
          scene.current = portrait(ref.current, framing.current)
          scene.current.show(current.current)
          scene.current.stage(state.current)
        }
      })
      .catch(() => {
        if (!disposed) fail(true)
      })
    return () => {
      disposed = true
      scene.current?.dispose()
      scene.current = undefined
    }
  }, [])
  useEffect(() => {
    current.current = model
    scene.current?.show(model)
  }, [model])
  useEffect(() => {
    scene.current?.stage(stage)
  }, [stage, model])
  useEffect(() => {
    framing.current = view
    scene.current?.frame(view)
  }, [view])
  if (error && view === 'closeup') return <ResidentAvatar model={model} />
  return error ? (
    <span>{genesisCopy[locale].sceneError}</span>
  ) : (
    <canvas ref={ref} aria-label={birthCopy[locale].model + ' ' + model} />
  )
}

function usePortraitSheet() {
  const [sheet, setSheet] = useState<string>()
  const [error, fail] = useState(false)
  useEffect(() => {
    let active = true
    loadPortrait()
      .then((m) => m.portraitSheet())
      .then((url) => {
        if (active) setSheet(url)
      })
      .catch(() => {
        if (active) fail(true)
      })
    return () => {
      active = false
    }
  }, [])
  return { sheet, error }
}
function sprite(sheet: string, i: number) {
  return {
    backgroundImage: 'url(' + sheet + ')',
    backgroundPosition: (i % 6) * 20 + '% ' + (Math.floor(i / 6) * 100) / 3 + '%',
  }
}

export function ResidentAvatar({ model }: { model: number }) {
  const { sheet, error } = usePortraitSheet()
  return (
    <span className="resident-avatar" aria-hidden="true">
      {error ? <UserRound /> : sheet && <span style={sprite(sheet, model - 1)} />}
    </span>
  )
}
function Gallery({
  model,
  locale,
  choose,
}: {
  model: number
  locale: Locale
  choose: (id: number) => void
}) {
  const { sheet, error } = usePortraitSheet()
  const c = ceremony[locale]
  return (
    <div className="model-book">
      <h2 id="birth-title">{c.gallery}</h2>
      {error ? (
        <p>{c.galleryError}</p>
      ) : (
        <ChoiceGroup label={c.gallery} className="model-grid" aria-busy={!sheet}>
          {Array.from({ length: 24 }, (_, i) => (
            <Button
              key={i}
              aria-pressed={model === i + 1}
              aria-label={birthCopy[locale].model + ' ' + (i + 1)}
              onClick={() => choose(i + 1)}
            >
              <span style={sheet ? sprite(sheet, i) : undefined} />
              <small>{String(i + 1).padStart(2, '0')}</small>
              {model === i + 1 && <Check size={14} />}
            </Button>
          ))}
        </ChoiceGroup>
      )}
    </div>
  )
}
type Phase = 'edit' | 'quoting' | 'signature' | 'submitted' | 'finalized' | 'delayed'
type Props = {
  s: GenesisSnapshot
  offline: boolean
  client: GenesisClient
  wallet: Game['wallet']
  locale: Locale
  forming: (tile: number) => void
  initial: Draft
  close: () => void
  connect: (draft: Draft) => void
  enter: (tile: number) => void
}
export function Birth({
  s,
  offline,
  client,
  wallet,
  locale,
  initial,
  close,
  connect,
  enter,
  forming: begin,
}: Props) {
  const b = birthCopy[locale],
    t = messages[locale],
    l = genesisCopy[locale]
  const [draft, set] = useState(initial)
  const quoteScope = useQuoteScope(client, s, offline)
  const c = ceremony[locale]
  const [gallery, book] = useState(false)
  const [phase, setPhase] = useState<Phase>('edit')
  const [slow, delay] = useState(false)
  const signing = phase !== 'edit' && phase !== 'quoting'
  const pending = phase !== 'edit'
  const [nonce, track] = useState<string>()
  const [startBlock, start] = useState(0)
  const [error, say] = useState('')
  const [review, offer] = useState<Awaited<ReturnType<GenesisClient['quote']>>>()
  const [acceptedQuote, accept] = useState<string>()
  const person = s.person
  const { name, model, gender, tile } = person ?? draft
  const selected = s.plots.find((p) => p.id === tile)
  const allowed = !!s.capabilities?.birth && !!selected && isBirthplace(selected)
  const places = s.plots.filter(isBirthplace)
  const confirmed = !!person
  const forming = signing && phase !== 'signature' && !person
  const stage: Stage = confirmed ? 'born' : forming ? 'forming' : 'idle'
  const reviewing = !!review && !pending && allowed && !person
  const recover = () => {
    setPhase('edit')
    offer(undefined)
    track(undefined)
  }
  useEffect(() => {
    if ((!allowed || offline) && !pending) offer(undefined)
  }, [allowed, pending, offline])
  useEffect(() => {
    // An unsigned quote closes over the original RPC connection.
    offer(undefined)
  }, [client, s.protocol?.rules.version, s.nextRuleBlock])
  useEffect(() => {
    if (!forming) return
    delay(false)
    const timer = setTimeout(() => delay(true), 30000)
    return () => clearTimeout(timer)
  }, [forming])
  useEffect(() => {
    if (!forming || !nonce) return
    let cancelled = false
    void client
      .receipt(nonce)
      .then((result) => {
        if (!cancelled && result?.action === 6 && result.state === 0) {
          recover()
          say(c.rejected)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [phase === 'delayed' ? s.block : 0, phase, nonce, forming])
  const update = (patch: Partial<Draft>) => {
    set({ ...draft, ...patch })
    offer(undefined)
    say('')
  }
  useEffect(() => {
    if (!confirmed || !person) return
    const timer = setTimeout(
      () => enter(person.tile),
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 900 : 2300,
    )
    return () => clearTimeout(timer)
  }, [confirmed, person?.serial])
  async function register() {
    if (!wallet.player || !wallet.connection || !s.owner) return connect(draft)
    if (pending || !allowed || offline) return
    say('')
    let broadcast = false
    try {
      if (!review?.canPay) {
        accept(undefined)
        setPhase('quoting')
        const check = quoteScope()
        const next = await client.quote('birth', [tile], s.round, draft, s)
        check()
        offer(next)
        setPhase('edit')
        return
      }
      if (acceptedQuote !== review.nonce) return
      track(review.nonce)
      start(s.block)
      setPhase('signature')
      await review.submit(wallet.connection, (state) => {
        if (!broadcast) begin(tile)
        broadcast = true
        setPhase(state)
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      if (
        broadcast &&
        !['QUOTE_REFUND', 'REJECTED', 'PAYMENT_FAILED', 'NOT_QUEUED'].includes(message)
      ) {
        setPhase('delayed')
        return
      }
      recover()
      say(
        message === 'REJECTED'
          ? c.rejected
          : /cancel|denied|reject/i.test(message)
            ? c.cancelled
            : (quoteNotice(l, err) ?? l.failed),
      )
    }
  }
  const dismiss = () => {
    if (gallery) book(false)
    else if (!pending || slow || phase === 'delayed') close()
  }
  const summary = (
    <div className="birth-summary">
      <div>
        <span>{b.name}</span>
        <b>{name}</b>
      </div>
      <div>
        <span>
          {b.model} · {b.gender}
        </span>
        <b>
          #{model} · {b.options[gender]}
        </b>
      </div>
      <div>
        <span>{b.place}</span>
        {selected && (
          <b className="birth-location">
            <BirthplaceThumbnail plot={selected} />
            <span className="birth-plot-id">
              {l.plot} #{selected.id}
            </span>
            <span>
              X {selected.x}　Z {selected.z}
            </span>
          </b>
        )}
      </div>
      <div>
        <span>{c.fee}</span>
        <b>{feeAmount(locale, review?.value)}</b>
      </div>
      <small>{feeSplit(locale, s.protocol?.rules, 'birth', review?.value, s.birthShare)}</small>
      <div>
        <span>{c.reserved}</span>
        <b>{feeAmount(locale, review?.reserve)}</b>
      </div>
      <div>
        <span>{travelCopy(locale).total}</span>
        <b>{feeAmount(locale, review?.maximum)}</b>
      </div>
      <small>{c.locked}</small>
    </div>
  )
  return (
    <Dialog
      open
      onRequestClose={dismiss}
      className="birth"
      data-stage={stage}
      data-gallery={gallery}
      aria-labelledby="birth-title"
    >
      <CloseButton
        className="birth-close"
        type="button"
        onClick={dismiss}
        disabled={pending && !slow && phase !== 'delayed'}
        aria-label={t.close}
      />
      {gallery && (
        <Gallery
          model={model}
          locale={locale}
          choose={(id) => {
            update({ model: id })
            book(false)
          }}
        />
      )}
      <div className="birth-grid" hidden={gallery}>
        <section className="birth-stage">
          <small>VARA　 /　 GENESIS</small>
          <Portrait model={model} locale={locale} stage={stage} />
          {stage !== 'idle' && <div className="birth-beam" aria-hidden="true" />}
          <div className="birth-rotate">
            {!person && !pending && !reviewing && (
              <Button
                disabled={pending}
                aria-label={b.model + ' ' + (((model + 22) % 24) + 1)}
                onClick={() => update({ model: ((model + 22) % 24) + 1 })}
              >
                <ChevronLeft />
              </Button>
            )}
            <b>
              {b.model}　{String(model).padStart(2, '0')} <em>/ 24</em>
            </b>
            {!person && !pending && !reviewing && (
              <Button
                disabled={pending}
                aria-label={b.model + ' ' + ((model % 24) + 1)}
                onClick={() => update({ model: (model % 24) + 1 })}
              >
                <ChevronRight />
              </Button>
            )}
          </div>
          {!person && !pending && !reviewing ? (
            <Button className="gallery-open" onClick={() => book(true)}>
              <LayoutGrid size={15} />
              {c.gallery}
            </Button>
          ) : (
            <span>{b.drag}</span>
          )}
        </section>
        <section className="birth-info">
          <h2 id={gallery ? undefined : 'birth-title'}>
            {confirmed ? c.recorded : reviewing ? c.review : b.create}
          </h2>
          {offline && !confirmed && <small role="alert">{c.offline}</small>}
          {confirmed && person ? (
            <div className="birth-certificate" role="status">
              <strong>{person.name}</strong>
              <b>{serial(person.serial)}</b>
              <span>
                {b.place}　X {worldPoint(person.tile).x}　Z {worldPoint(person.tile).z}
              </span>
              <time>
                #{person.height} · {new Date(Number(person.time)).toLocaleString(locale)}
              </time>
              <span>{c.story}</span>
            </div>
          ) : signing ? (
            <div className="birth-chain" role="status">
              <strong>{name}</strong>
              <span>{c[phase]}</span>
              <div className="birth-height">
                <Blocks size={18} />
                {c.height} <b key={s.block}>#{s.block}</b>
              </div>
              <div className="birth-steps">
                {(['signature', 'submitted', 'finalized'] as const).map((state, i) => (
                  <i
                    key={state}
                    className={
                      phase === 'delayed'
                        ? ''
                        : i <= ['signature', 'submitted', 'finalized'].indexOf(phase)
                          ? 'lit'
                          : ''
                    }
                  />
                ))}
              </div>
              {forming && (
                <small>
                  {b.waiting}　#{startBlock} → #{s.block}
                </small>
              )}
              {slow && phase !== 'delayed' && <small>{c.delayed}</small>}
            </div>
          ) : reviewing && review ? (
            <div className="birth-review">
              {summary}
              <small>{b.note}</small>
              {review.canPay ? (
                <label className="birth-consent">
                  <Checkbox
                    required
                    checked={acceptedQuote === review.nonce}
                    onChange={(e) => accept(e.target.checked ? review.nonce : undefined)}
                  />
                  <span>{b.confirm}</span>
                </label>
              ) : (
                <span role="alert">{l.low}</span>
              )}
              <div>
                <Button onClick={() => offer(undefined)}>{c.edit}</Button>
                <Button
                  className="wild-go"
                  disabled={
                    offline ||
                    !s.capabilities?.birth ||
                    (review.canPay && acceptedQuote !== review.nonce)
                  }
                  onClick={() => void register()}
                >
                  {review.canPay ? b.sign : c.retry}
                </Button>
              </div>
            </div>
          ) : (
            <fieldset disabled={pending}>
              <Field label={b.place}>
                <Select
                  value={allowed ? tile : ''}
                  onChange={(e) => update({ tile: Number(e.target.value) })}
                >
                  {!allowed && (
                    <option value="" disabled>
                      {b.select}
                    </option>
                  )}
                  {places.map((p) => (
                    <option value={p.id} key={p.id}>
                      X {p.x}　Z {p.z}　 ·　{l.ground}　#{p.id}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={b.name} error={name && !validBirth(draft) ? c.invalidName : undefined}>
                <Input
                  autoComplete="off"
                  placeholder={b.hint}
                  value={name}
                  onChange={(e) => update({ name: e.target.value })}
                  aria-invalid={!!name && !validBirth(draft)}
                />
              </Field>
              <SegmentedControl className="birth-gender" label={b.gender}>
                {b.options.map((v, i) => (
                  <OptionButton
                    inline
                    key={v}
                    aria-pressed={i === gender}
                    onClick={() => update({ gender: i })}
                  >
                    {v}
                  </OptionButton>
                ))}
              </SegmentedControl>
              <small>
                {b.note}
                <br />
                {c.fee} {feeAmount(locale, s.birthFee)} · {c.locked}
                <br />
                {feeSplit(locale, s.protocol?.rules, 'birth', s.birthFee, s.birthShare)}
              </small>
              {(!allowed || error) && (
                <span role="alert">
                  {!s.capabilities?.birth ? l.unavailable : !allowed ? b.invalid : error}
                </span>
              )}
              {wallet.player && !wallet.connection ? (
                <Reconnect {...{ wallet, locale }} />
              ) : (
                <Button
                  className="wild-go"
                  disabled={offline || !allowed || !!(s.owner && !validBirth(draft))}
                  onClick={() => void register()}
                >
                  <Sparkles size={17} />
                  {pending
                    ? c.quoting
                    : !s.owner
                      ? wallet.account
                        ? direct
                          ? t.connect
                          : t.signIn
                        : t.connect
                      : c.review}
                </Button>
              )}
            </fieldset>
          )}
        </section>
      </div>
    </Dialog>
  )
}

export function BirthArrival({
  person,
  x,
  z,
  locale,
}: {
  person: Pick<NonNullable<GenesisSnapshot['person']>, 'name' | 'serial' | 'height' | 'time'>
  x: number
  z: number
  locale: Locale
}) {
  const c = ceremony[locale]
  const born = new Date(Number(person.time))
  return (
    <div className="birth-arrival" role="status">
      <div className="arrival-identity">
        <span>
          <img src={import.meta.env.BASE_URL + 'networks/vara.svg'} width="18" height="18" alt="" />
          {c.continent}
        </span>
        <bdi data-long={person.name.length > 12 || undefined}>{person.name}</bdi>
        <strong>{serial(person.serial)}</strong>
      </div>
      <div className="arrival-record">
        <span>
          {c.birthBlock} #{person.height.toLocaleString(locale)}
        </span>
        <span>
          {c.coordinates}　X {x}　Y {z}
        </span>
        <time dateTime={born.toISOString()}>{born.toLocaleString(locale)}</time>
        <em>{c.story}</em>
      </div>
    </div>
  )
}
