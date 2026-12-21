import { WorldMap } from '../features/world/WorldMap'
import type { MountWorld } from '../app/scene'
import type { Game } from '../app/useGame'
import { useLanguage } from '../i18n/useLanguage'
import { Language } from './Language'

export function WorldHome({
  navigate,
  loadWorld,
}: Pick<Game, 'navigate'> & { loadWorld: () => Promise<MountWorld> }) {
  const language = useLanguage()
  return (
    <main>
      <WorldMap navigate={navigate} loadWorld={loadWorld} locale={language.locale} />
      <header>
        <div className="brand">
          <img className="world-emblem" src="/logo.svg" width="76" height="76" alt="" />
          <img className="world-name" src="/wordmark.svg" width="225" alt="My AI World" />
        </div>
        <Language {...language} />
      </header>
    </main>
  )
}
