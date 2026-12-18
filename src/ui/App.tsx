import { useEffect, useRef, useState } from 'react'
import { Wallet, X, RefreshCw, ChevronDown, ChevronRight } from 'lucide-react'
import { LandPanel } from '../features/land/LandPanel'
import { landCopy } from '../features/land/copy'
import { Portrait } from '../features/passport/Portrait'
import { PassportPanel } from '../features/passport/PassportPanel'
import { AccountPanel } from '../features/auth/AccountPanel'
import { accountCopy } from '../features/auth/copy'
import { WalletPanel } from '../features/auth/WalletPanel'
import type { Game } from '../app/useGame'
import { names, type Locale } from '../i18n'
import { useLanguage } from '../i18n/useLanguage'
import { Country, type Action } from './Country'
import './style.css'
import { Atlas } from '../features/world/Atlas'
import { atlasCopy, serial, shortAddress } from '../features/world/copy'

const flags: Record<Locale, string> = {
  'zh-Hans': '🇨🇳',
  'zh-Hant': '🇹🇼',
  ja: '🇯🇵',
  en: '🇺🇸',
  ko: '🇰🇷',
}
function Language({ locale, choice, t, change }: ReturnType<typeof useLanguage>) {
  return (
    <label className="language" title={t.language}>
      <b className="flag" aria-hidden="true">
        {flags[locale]}
      </b>
      <span>{names[locale]}</span>
      <ChevronDown aria-hidden="true" />
      <select aria-label={t.language} value={choice} onChange={(e) => change(e.target.value)}>
        <option value="auto">🌐 {t.auto}</option>
        {Object.entries(names).map(([id, label]) => (
          <option lang={id} key={id} value={id}>
            {flags[id as Locale]} {label}
          </option>
        ))}
      </select>
    </label>
  )
}
export function WorldHome({ navigate, loadAtlas }: Pick<Game, 'navigate' | 'loadAtlas'>) {
  const language = useLanguage()
  return (
    <main>
      <Atlas navigate={navigate} loadAtlas={loadAtlas} locale={language.locale} />
      <header>
        <div className="brand">
          <img src="/logo.svg" width="36" alt="" />
          MyAIWorld
        </div>
        <Language {...language} />
      </header>
    </main>
  )
}
export function App({ game }: { game: Game }) {
  const language = useLanguage()
  const { t, locale } = language
  const { chain, config, account, wallet, land, atlas, route, navigate, reconnect } = game
  const a = atlasCopy[locale],
    labels = landCopy[locale]
  const [panel, show] = useState<Action | 'wallet' | 'passport' | 'network' | null>(null)
  const [initial, choose] = useState<string>()
  const dialog = useRef<HTMLDialogElement>(null)
  const close = () => show(null)
  useEffect(() => {
    close()
  }, [game.path])
  const tools = panel === 'site' || panel === 'mine' || panel === 'gather' || panel === 'review'
  useEffect(() => {
    if (tools && !land.active) close()
    else if (panel) dialog.current?.showModal()
    else dialog.current?.close()
  }, [panel, land.active, tools])
  const apply = (id?: string) => {
    choose(id)
    show('passport')
  }
  const book = atlas.country?.passport
  const code = book && serial(book.serial)
  const address = account && shortAddress(account.address)

  return (
    <main>
      {route.page === 'country' ? (
        <Country game={game} locale={locale} show={show} apply={() => apply(route.country)} />
      ) : (
        <Atlas
          game={game}
          loadAtlas={game.loadAtlas}
          navigate={navigate}
          locale={locale}
          apply={apply}
        />
      )}
      <header>
        <div className="trail">
          <button
            className="brand"
            onClick={() => navigate('/')}
            aria-label={'MyAIWorld · ' + a.world}
          >
            <img src="/logo.svg" width="36" alt="" />
            <span>MyAIWorld</span>
          </button>
          {route.page !== 'world' && (
            <>
              <ChevronRight />
              <button className="crumb" onClick={() => navigate('/vara')}>
                Vara
              </button>
            </>
          )}
          {route.country && (
            <>
              <ChevronRight />
              <span className="place">{atlas.country?.name ?? '…'}</span>
            </>
          )}
        </div>
        <Language {...language} />
        <button
          className="network"
          aria-label={t.network + (config ? ' · ' + config.environment.toUpperCase() : '')}
          onClick={() => show('network')}
        >
          <i className={chain ? 'live' : ''} />
          Vara {config?.environment.toUpperCase()}{' '}
          <span>
            {chain
              ? '#' + chain.finalizedHeight.toLocaleString(locale)
              : chain === null
                ? t.offline
                : t.connecting}
          </span>
        </button>

        <button
          className={'dark wallet' + (book ? ' resident' : '')}
          aria-label={account ? t.current : t.connect}
          title={account?.address}
          onClick={() => show('wallet')}
        >
          {book ? <Portrait code={book.avatar} /> : <Wallet />}
          {book ? (
            <span className="identity">
              <b>
                <em>{book.name}</em> {code}
              </b>
              <small>{address}</small>
            </span>
          ) : (
            <span>{address ?? t.connect}</span>
          )}
        </button>
      </header>
      <dialog
        className={
          panel === 'wallet' || (panel === 'passport' && !wallet.player)
            ? 'wallet-dialog'
            : undefined
        }
        ref={dialog}
        aria-labelledby="dialog-title"
        onCancel={close}
        onClick={(e) => {
          if (e.target === dialog.current) close()
        }}
      >
        <article>
          <button aria-label={t.close} className="close ghost" onClick={close}>
            <X />
          </button>
          {panel === 'network' && (
            <>
              <h2 id="dialog-title">{t.network}</h2>
              {chain ? (
                <>
                  <p>
                    {config?.environment !== 'dev' && t.readOnly + ' · '}
                    {config?.environment.toUpperCase()} · {chain.name}
                  </p>
                  <dl>
                    <dt>{t.height}</dt>
                    <dd>{chain.finalizedHeight.toLocaleString(locale)}</dd>
                    <dt>{t.currency}</dt>
                    <dd>{chain.symbol}</dd>
                    <dt>{t.checked}</dt>
                    <dd>{new Date(chain.checkedAt).toLocaleTimeString(locale)}</dd>
                  </dl>
                  <small>{accountCopy[locale].genesis}</small>
                  <code>{chain.genesisHash}</code>
                  <small>{t.hash}</small>
                  <code>{chain.finalizedHash}</code>
                </>
              ) : (
                <p>{chain === null ? a.offline : t.connecting}</p>
              )}
              <button onClick={reconnect}>
                <RefreshCw />
                {t.refresh}
              </button>
            </>
          )}

          {panel === 'guide' && (
            <>
              <h2 id="dialog-title">{t.guide}</h2>
              <p>{land.active ? t.instructions : a.tip}</p>
              <p>{labels.inspect}</p>
              {land.active && <p>{labels.note}</p>}
              <button
                className="dark option"
                onClick={() => (land.active ? show('review') : apply(route.country))}
              >
                {land.active ? t.select : a.apply}
              </button>
            </>
          )}
          {panel === 'wallet' && wallet.player && (
            <AccountPanel
              key={wallet.player.genesis + wallet.player.address}
              player={wallet.player}
              game={game}
              locale={locale}
              apply={apply}
              show={show}
              close={close}
            />
          )}
          {(panel === 'wallet' || panel === 'passport') && !wallet.player && (
            <WalletPanel state={wallet} locale={locale} online={!!chain} close={close} />
          )}
          {panel === 'passport' && wallet.player && (
            <PassportPanel
              key={wallet.player.address}
              player={wallet.player}
              locale={locale}
              wallet={wallet}
              enabled={config?.environment === 'dev'}
              initial={initial}
              issuedBook={atlas.refresh}
            />
          )}
          {tools && land.active && (
            <LandPanel
              key={panel}
              game={game}
              locale={locale}
              close={close}
              initial={panel === 'site' ? route.plot : undefined}
              section={panel === 'mine' || panel === 'gather' ? panel : undefined}
            />
          )}
        </article>
      </dialog>
    </main>
  )
}
