import { Button } from '../../ui/controls'
import { InlineNotice } from '../../ui/feedback'
import { Disclosure, StatusBadge } from '../../ui/display'
import { direct } from '../../app/direct'
import { travelCopy } from './travel'
import { useState } from 'react'
import {
  BadgeCheck,
  BookUser,
  ChevronDown,
  FileBadge,
  LocateFixed,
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
          {residentCopy[locale].block} #{person.height}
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
  locale,
  plot,
  home,
}: {
  person: Resident
  locale: Locale
  plot?: GenesisSnapshot['plots'][number]
  home: () => void
}) {
  const [expanded, expand] = useState(false)
  const b = birthCopy[locale],
    c = residentCopy[locale]
  const date = new Date(Number(person.time))
  const day = date.toLocaleDateString(locale, { year: 'numeric', month: '2-digit', day: '2-digit' })
  const id = serial(person.serial)
  const { x, z } = worldPoint(person.tile)
  return (
    <section className="birth-card" data-expanded={expanded}>
      <button
        className={expanded ? 'certhead' : 'resident-summary'}
        aria-expanded={expanded}
        onClick={() => expand(!expanded)}
      >
        {expanded ? (
          <>
            <FileBadge />
            <b>{c.certificate}</b>
            {locale !== 'en' && <small>BIRTH CERTIFICATE</small>}
            <span className="push">VARA</span>
          </>
        ) : (
          <>
            <span className="brief">
              <b dir="auto">{person.name}</b>
              <span className="serial">{id}</span>
              <span className="born-at">
                {c.birthBlock} #{person.height} <time dateTime={date.toISOString()}>{day}</time>
              </span>
            </span>
          </>
        )}
        <ChevronDown />
      </button>
      <div className={expanded ? 'hero' : 'headshot'}>
        <div
          className={expanded ? 'figure' : 'resident-avatar'}
          title={expanded ? b.drag : undefined}
        >
          <Portrait
            model={person.model}
            locale={locale}
            stage="idle"
            view={expanded ? 'full' : 'closeup'}
          />
        </div>
        {expanded && (
          <div className="bio">
            <div className="name">
              <b dir="auto">{person.name}</b>
              <span aria-label={b.gender}>{b.options[person.gender]}</span>
            </div>
            <div className="serial">
              <CopyValue label={id} locale={locale} value={id} full />
            </div>
            <div className="date">{c.time}</div>
            <time dateTime={date.toISOString()}>
              {day}　{date.toLocaleTimeString(locale, { hour12: false })}
            </time>
          </div>
        )}
      </div>
      {expanded && (
        <>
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
        </>
      )}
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
  const t = messages[locale],
    b = birthCopy[locale],
    c = residentCopy[locale]
  const expires = new Date(player.expiresAt)
  const offline = failed || chain === null
  return (
    <>
      {person && <ResidentCover />}
      <h2 id="dialog-title">{b.profile}</h2>
      {offline && <p role="status">{ceremony[locale].offline}</p>}
      {person ? (
        <Identity
          person={person}
          locale={locale}
          plot={live.s.plots.find((p) => p.id === person.tile)}
          home={() => {
            const p = worldPoint(person.tile)
            close()
            game.navigate('/vara/land/' + p.x + '/' + p.z + '/walk', !!game.route.plot)
          }}
        />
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
      <div className="resident-body">
        {person && live.s.position && (
          <div className="funds" style={{ display: 'grid', gap: 4 }}>
            <b>
              {travelCopy(locale).here} · #{live.s.position.id}
            </b>
            <span>
              {c.currentWallet} · v{person.controllerVersion?.toString()}
            </span>
            <span>
              {c.block} #{live.s.position.updated} · v{live.s.position.revision}
            </span>
          </div>
        )}
        {person && <Nationality locale={locale} />}
        {live?.s.owner && (
          <ResidentTransfer
            key={'transfer:' + live.s.owner}
            {...{ live, wallet, locale, offline }}
          />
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
          <button
            className="push"
            disabled={wallet.busy}
            onClick={async () => {
              if (await wallet.logout()) close()
            }}
          >
            <LogOut />
            {direct ? t.disconnect : t.logout}
          </button>
        </div>
      </div>
    </>
  )
}
