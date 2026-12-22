import { KeyValueList } from './display'
import { Button, OptionButton } from './controls'
import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { LandPanel } from '../features/land/LandPanel'
import { landCopy } from '../features/land/copy'
import { PassportPanel } from '../features/passport/PassportPanel'
import { AccountPanel } from '../features/auth/AccountPanel'
import { accountCopy } from '../features/auth/copy'
import { WalletSheet } from '../features/auth/WalletSheet'
import { WalletButton } from '../features/auth/WalletButton'
import { Sheet, DialogHeader, DialogBody, DialogActions } from './dialog'
import { WalletPanel } from '../features/auth/WalletPanel'
import type { Game } from '../app/useGame'
import { Language } from './Language'
import { useLanguage } from '../i18n/useLanguage'
import { Country, type Action } from './Country'
import { Wilderness } from '../features/genesis/Wilderness'
import { useGenesis } from '../features/genesis/useGenesis'
import { ResidentPanel } from '../features/genesis/ResidentPanel'
import { atlasCopy } from '../features/world/copy'

export function App({ game }: { game: Game }) {
  const language = useLanguage()
  const { t, locale } = language
  const { chain, config, wallet, land, atlas, route, navigate, reconnect } = game
  const a = atlasCopy[locale],
    labels = landCopy[locale]
  const [panel, show] = useState<Action | 'wallet' | 'passport' | 'network' | null>(null)
  const [mapReturn, setMapReturn] = useState<HTMLDivElement | null>(null)
  const walletTrigger = useRef<HTMLButtonElement>(null)
  const walletOpen = panel === 'wallet' || (panel === 'passport' && !wallet.player)
  const [initial, choose] = useState<string>()
  const birthDraft = useRef<import('../features/genesis/Birth').Draft | undefined>(undefined)
  const create = useRef<(() => void) | null>(null)
  const world = useGenesis(game)
  const height = chain
    ? '#' + chain.finalizedHeight.toLocaleString(locale)
    : chain === null
      ? t.offline
      : t.connecting
  const close = () => show(null)
  useEffect(() => {
    if (wallet.player && route.page === 'continent') close()
  }, [wallet.player])
  useEffect(() => {
    close()
  }, [game.path])
  const tools = panel === 'site' || panel === 'mine' || panel === 'gather' || panel === 'review'
  useEffect(() => {
    if (tools && !land.active) close()
  }, [panel, land.active, tools])
  const apply = (id?: string) => {
    choose(id)
    show('passport')
  }
  return (
    <main>
      {route.page === 'country' ? (
        <Country game={game} locale={locale} show={show} apply={() => apply(route.country)} />
      ) : (
        <Wilderness
          world={world}
          mapReturn={mapReturn}
          create={create}
          birthDraft={birthDraft}
          key={[chain?.genesisHash ?? wallet.player?.genesis, wallet.player?.address].join('/')}
          game={game}
          locale={locale}
          login={() => show('wallet')}
        />
      )}
      <header className="game-hud">
        <button className="home-mark" onClick={() => navigate('/')} aria-label={a.world}>
          <img src="/logo.svg" width="44" height="44" alt="" />
        </button>
        {route.plot && !route.country && <div className="map-return" ref={setMapReturn} />}
        <Language {...language} />
        <div className="network-wallet">
          <button
            className="network"
            aria-haspopup="dialog"
            aria-expanded={panel === 'network'}
            aria-label={[t.network, config?.environment.toUpperCase(), height]
              .filter(Boolean)
              .join(' · ')}
            onClick={() => show('network')}
          >
            <i className={chain ? 'live' : ''} />
            <b>Vara {config?.environment.toUpperCase()}</b>
            <span>{height}</span>
          </button>

          <WalletButton
            ref={walletTrigger}
            wallet={wallet}
            locale={locale}
            expanded={walletOpen}
            onOpen={() => show('wallet')}
          />
        </div>
      </header>
      {walletOpen && (
        <WalletSheet
          trigger={walletTrigger}
          resident={!!wallet.player && !route.country}
          closeLabel={t.close}
          close={close}
        >
          {(dismiss) =>
            !wallet.player ? (
              <WalletPanel state={wallet} locale={locale} online={!!chain} close={dismiss} />
            ) : route.country ? (
              <AccountPanel
                key={wallet.player.genesis + wallet.player.address}
                player={wallet.player}
                game={game}
                locale={locale}
                apply={apply}
                show={show}
                close={close}
              />
            ) : (
              <ResidentPanel
                key={wallet.player.genesis + wallet.player.address}
                player={wallet.player}
                game={game}
                world={world}
                locale={locale}
                close={close}
                create={() => {
                  close()
                  create.current?.()
                }}
              />
            )
          }
        </WalletSheet>
      )}
      <Sheet
        open={!!panel && !walletOpen}
        className={panel === 'network' ? 'ui-ocean' : undefined}
        dismissOutside
        onRequestClose={close}
        closeLabel={t.close}
        aria-labelledby="dialog-title"
      >
        <DialogBody>
          {panel === 'network' && (
            <>
              <DialogHeader id="dialog-title">{t.network}</DialogHeader>
              {chain ? (
                <>
                  <p>
                    {config?.environment !== 'dev' && t.readOnly + ' · '}
                    {config?.environment.toUpperCase()} · {chain.name}
                  </p>
                  <KeyValueList>
                    <dt>{t.height}</dt>
                    <dd>{chain.finalizedHeight.toLocaleString(locale)}</dd>
                    <dt>{t.currency}</dt>
                    <dd>{chain.symbol}</dd>
                    <dt>{t.checked}</dt>
                    <dd>{new Date(chain.checkedAt).toLocaleTimeString(locale)}</dd>
                  </KeyValueList>
                  <small>{accountCopy[locale].genesis}</small>
                  <code>{chain.genesisHash}</code>
                  <small>{t.hash}</small>
                  <code>{chain.finalizedHash}</code>
                </>
              ) : (
                <p>{chain === null ? a.offline : t.connecting}</p>
              )}
              <DialogActions>
                <Button variant="primary" onClick={reconnect}>
                  <RefreshCw />
                  {t.refresh}
                </Button>
              </DialogActions>
            </>
          )}

          {panel === 'guide' && (
            <>
              <DialogHeader id="dialog-title">{t.guide}</DialogHeader>
              <p>{land.active ? t.instructions : a.tip}</p>
              <p>{labels.inspect}</p>
              {land.active && <p>{labels.note}</p>}
              <OptionButton
                className="dark"
                onClick={() => (land.active ? show('review') : apply(route.country))}
              >
                {land.active ? t.select : a.apply}
              </OptionButton>
            </>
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
        </DialogBody>
      </Sheet>
    </main>
  )
}
