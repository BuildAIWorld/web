import { Button, IconButton } from '../../ui/controls'
import { InlineNotice } from '../../ui/feedback'
import { Disclosure, KeyValueList, StatusBadge } from '../../ui/display'
import { direct } from '../../app/direct'
import { genesisCopy } from './copy'
import { useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Settings,
  ChevronRight,
  ArrowRightLeft,
  Backpack,
  TreePine,
  Pickaxe,
  BadgeCheck,
  BookUser,
  ChevronDown,
  FileBadge,
  LocateFixed,
  MapPin,
  Box,
  LogOut,
  ShieldCheck,
  UserRoundPlus,
  Wallet,
} from 'lucide-react'
import type { PlayerSession } from '@myaiworld/protocol'
import { worldPoint, type GenesisSnapshot } from '@myaiworld/vara/wallet'
import type { Game } from '../../app/useGame'
import { messages, type Locale } from '../../i18n'
import { Balance } from '../auth/Balance'
import { Reconnect } from '../auth/WalletStatus'
import { walletName } from '../auth/session'
import { AccountAddress } from '../auth/WalletChoices'
import { Portrait, serial } from './Birth'
import { BirthplaceThumbnail, Panorama } from '@myaiworld/assets/interface.js'
import { birthCopy } from './birthCopy'
import { ceremony } from './ceremonyCopy'
import { guide } from './mapGuide'
import { residentCopy } from './residentCopy'
import type { useGenesis } from './useGenesis'
import { ResidentCover } from './ResidentCover'
import { ResidentTransfer } from './ResidentTransfer'
import { transferCopy } from './transferCopy'
import './resident.css'

type Resident = NonNullable<GenesisSnapshot['person']>
type Props = {
  game: Game
  world: ReturnType<typeof useGenesis>
  player: PlayerSession
  locale: Locale
  close: () => void
  create: () => void
}

function CopyValue(props: Parameters<typeof AccountAddress>[0]) {
  return (
    <span className="copy-value">
      <AccountAddress {...props} />
    </span>
  )
}

function Proof({ person, locale }: { person: Resident; locale: Locale }) {
  const b = birthCopy[locale]
  const c = residentCopy[locale]
  const records = [
    [c.signer + ' · Vara', person.birthAddress],
    [c.accountId + ' · HEX', person.birthSigner],
    [transferCopy[locale].collection, person.collection],
    [b.program, person.birthProgram],
    [b.world, person.program],
    [b.message, person.message],
    ...(person.residentId ? [[b.profile + ' · ID', person.residentId] as const] : []),
  ] as const
  return (
    <Disclosure className="proof">
      <summary>
        <BadgeCheck />
        {b.record}
        <span className="push mono">
          {c.block} #{person.height.toLocaleString(locale)}
        </span>
        <ChevronDown />
      </summary>
      <div className="detail">
        {records.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <CopyValue value={value} label={label} locale={locale} full />
          </div>
        ))}
      </div>
    </Disclosure>
  )
}

function Identity({
  person,
  address,
  locale,
  plot,
  home,
}: {
  person: Resident
  address: string
  locale: Locale
  plot?: GenesisSnapshot['plots'][number]
  home: () => void
}) {
  const b = birthCopy[locale],
    c = residentCopy[locale]
  const date = new Date(Number(person.time))
  const day = date.toLocaleDateString(locale, { year: 'numeric', month: '2-digit', day: '2-digit' })
  const id = serial(person.serial)
  const { x, z } = worldPoint(person.tile)
  return (
    <section className="birth-card">
      <h3 className="certhead">
        <FileBadge aria-hidden="true" />
        <b>{c.certificate}</b>
        {locale !== 'en' && <small>BIRTH CERTIFICATE</small>}
        <span className="push">VARA</span>
      </h3>
      <div className="hero">
        <div className="figure" title={b.drag}>
          <Portrait model={person.model} locale={locale} stage="idle" view="full" />
        </div>
        <div className="bio">
          <div className="name">
            <b dir="auto">{person.name}</b>
            <span aria-label={b.gender}>{b.options[person.gender]}</span>
          </div>
          <div className="serial">
            <CopyValue label={id} locale={locale} value={id} full />
          </div>
          <div className="profile-wallet">
            <Wallet aria-hidden="true" />
            <CopyValue label={c.currentWallet} locale={locale} value={address} />
          </div>
          <div className="date">{c.time}</div>
          <time dateTime={date.toISOString()}>
            {day}　{date.toLocaleTimeString(locale, { hour12: false })}
          </time>
        </div>
      </div>
      <div className="birth-plot">
        {plot && <BirthplaceThumbnail plot={plot} />}
        <div>
          <b>
            {b.place} <span className="mono">#{person.tile}</span>
          </b>
          <span className="coords mono">
            X {x}　Z {z}
          </span>
        </div>
        <button className="go push" onClick={home}>
          <LocateFixed />
          {b.back}
        </button>
      </div>
      <Proof person={person} locale={locale} />
    </section>
  )
}

function Nationality({ locale }: { locale: Locale }) {
  const c = residentCopy[locale]
  return (
    <Disclosure className="nationality">
      <summary>
        <BookUser />
        {c.nationality}
        <span className="push">{c.none}</span>
        <ChevronDown />
      </summary>
      <p>{c.help}</p>
    </Disclosure>
  )
}

export function ResidentPanel({ game, player, world, locale, create, close }: Props) {
  const { wallet, chain } = game
  const { live, failed } = world
  const person = live?.s.person
  const items = genesisCopy[locale]
  const t = messages[locale],
    b = birthCopy[locale],
    c = residentCopy[locale]
  const expires = new Date(player.expiresAt)
  const offline = failed || chain === null
  const labels = transferCopy[locale]
  const [page, show] = useState<'wallet' | 'settings' | 'profile' | 'transfer'>('wallet')
  const [busy, setBusy] = useState(false)
  const [parent, setParent] = useState<'wallet' | 'settings'>('wallet')
  function openDetail(next: 'profile' | 'transfer') {
    setParent(page === 'wallet' ? 'wallet' : 'settings')
    show(next)
  }
  const title = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    if ((page === 'profile' && !person) || (page === 'transfer' && !live?.s.owner)) {
      setBusy(false)
      show('wallet')
    }
  }, [page, person, live?.s.owner])
  const previous = useRef(page)
  useLayoutEffect(() => {
    if (previous.current === page) return
    previous.current = page
    title.current?.closest('dialog')?.scrollTo(0, 0)
    title.current?.focus({ preventScroll: true })
  }, [page])
  const transfers = live?.s.transfers
  const pending = transfers?.outgoing
    ? labels.outgoing
    : !person && transfers?.incoming.length
      ? labels.incoming
      : null
  const heading = {
    wallet: labels.wallet,
    settings: labels.settings,
    profile: b.profile,
    transfer: person ? labels.title : labels.receive,
  }
  return (
    <>
      {person && <ResidentCover />}
      <div className="wallet-heading">
        {page !== 'wallet' && (
          <IconButton
            className="wallet-back"
            aria-label={labels.back}
            disabled={busy}
            onClick={() => show(page === 'settings' ? 'wallet' : parent)}
          >
            <ArrowLeft />
          </IconButton>
        )}
        <h2 id="dialog-title" tabIndex={-1} ref={title}>
          {heading[page]}
        </h2>
        {page === 'wallet' && (
          <IconButton
            className="wallet-settings"
            aria-label={labels.settings}
            onClick={() => show('settings')}
          >
            <Settings />
          </IconButton>
        )}
      </div>
      {offline && <p role="status">{ceremony[locale].offline}</p>}
      {page === 'wallet' && (
        <>
          {person ? (
            <button className="wallet-identity" onClick={() => openDetail('profile')}>
              <span className="resident-avatar">
                <Portrait model={person.model} locale={locale} stage="idle" view="closeup" />
              </span>
              <b dir="auto">{person.name}</b>
              <span className="serial">{serial(person.serial)}</span>
              <ChevronRight />
            </button>
          ) : (
            !offline &&
            (live?.s.owner ? (
              <div className="birth-card new-resident">
                {live.s.transfers.minted ? (
                  <p>{transferCopy[locale].empty}</p>
                ) : (
                  <>
                    <Panorama />
                    <b>{c.unborn}</b>
                    <p>{guide[locale].start}</p>
                  </>
                )}
                {!live.s.transfers.minted && wallet.connection && (
                  <Button variant="primary" onClick={create}>
                    <UserRoundPlus />
                    {b.create}
                  </Button>
                )}
              </div>
            ) : (
              <InlineNotice tone="pending">{t.connecting}</InlineNotice>
            ))
          )}
          <div className="resident-body wallet-home">
            {pending && (
              <Button
                className="wallet-row pending-transfer"
                onClick={() => openDetail('transfer')}
              >
                <ArrowRightLeft />
                {pending}
                <ChevronRight className="push" />
              </Button>
            )}
            <div className="funds">
              <div className="funds-title">
                <Wallet />
                {c.balance}
                <StatusBadge className="push" ready={!!wallet.connection}>
                  {wallet.connection
                    ? wallet.provider
                      ? walletName(wallet.provider) + ' ' + c.connected
                      : t.walletReady
                    : wallet.reconnecting
                      ? t.reconnecting
                      : t.walletMissing}
                </StatusBadge>
              </div>
              {chain ? (
                <Balance locale={locale} player={player} symbol={chain.symbol} />
              ) : (
                <p>{t.offline}</p>
              )}
              <div className="current-wallet">
                <span>{c.currentWallet}</span>
                <CopyValue value={player.address} label={c.currentWallet} locale={locale} />
              </div>
              {!wallet.connection && <Reconnect wallet={wallet} locale={locale} />}
              {wallet.connection && wallet.error && (
                <InlineNotice tone="error">{t[wallet.error]}</InlineNotice>
              )}
            </div>
            {live?.s.owner && person && (
              <div className="funds">
                <div className="funds-title">
                  <Backpack /> {items.inventory}
                </div>
                <div className="resident-inventory">
                  <span>
                    <TreePine /> {items.wood} <b>{live.s.wood}</b>
                  </span>
                  <span>
                    <Pickaxe /> {items.ore} <b>{live.s.ore}</b>
                  </span>
                </div>
              </div>
            )}
          </div>
        </>
      )}
      {page === 'settings' && (
        <div className="resident-body wallet-menu">
          {person && (
            <>
              <Button className="wallet-row" onClick={() => openDetail('profile')}>
                <FileBadge />
                {b.profile}
                <ChevronRight className="push" />
              </Button>
              <Nationality locale={locale} />
            </>
          )}
          <div className="wallet-security">
            <ShieldCheck />
            {labels.security}
          </div>
          {live?.s.owner && (person || pending) && (
            <Button className="wallet-row wallet-transfer" onClick={() => openDetail('transfer')}>
              <ArrowRightLeft />
              {heading.transfer}
              <ChevronRight className="push" />
            </Button>
          )}
          <Button
            className="wallet-row disconnect"
            disabled={wallet.busy}
            onClick={async () => {
              if (await wallet.logout()) close()
            }}
          >
            <LogOut />
            {direct ? t.disconnect : t.logout}
          </Button>
          <div className="session-foot">
            <b>
              <ShieldCheck />
              {direct ? t.walletReady : t.signedIn}
            </b>
            {!direct && (
              <span>
                {c.until}{' '}
                <time dateTime={expires.toISOString()} title={expires.toLocaleString(locale)}>
                  {expires.toLocaleString(locale, {
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  })}
                </time>
              </span>
            )}
          </div>
        </div>
      )}
      {page === 'profile' && person && (
        <>
          <Identity
            person={person}
            address={player.address}
            locale={locale}
            plot={live.s.plots.find((p) => p.id === person.tile)}
            home={() => {
              const p = worldPoint(person.tile)
              close()
              game.navigate('/vara/land/' + p.x + '/' + p.z + '/walk', !!game.route.plot)
            }}
          />
          {live.s.position && (
            <KeyValueList className="resident-position">
              <div>
                <dt>
                  <MapPin aria-hidden="true" />
                  {c.onChainPlot}
                </dt>
                <dd>#{live.s.position.id}</dd>
              </div>
              <div>
                <dt>
                  <Box aria-hidden="true" />
                  {c.positionBlock}
                </dt>
                <dd>#{live.s.position.updated.toLocaleString(locale)}</dd>
              </div>
              <div className="version">
                <dt>{c.positionVersion}</dt>
                <dd>v{live.s.position.revision}</dd>
              </div>
              <div className="version">
                <dt>{c.controlVersion}</dt>
                <dd>{person.controllerVersion == null ? '—' : 'v' + person.controllerVersion}</dd>
              </div>
            </KeyValueList>
          )}
        </>
      )}
      {page === 'transfer' && live?.s.owner && (
        <div className="resident-body">
          <ResidentTransfer
            key={'transfer:' + live.s.owner}
            {...{ live, wallet, locale, offline }}
            onBusy={setBusy}
          />
        </div>
      )}
    </>
  )
}
