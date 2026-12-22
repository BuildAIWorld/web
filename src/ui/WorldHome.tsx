import { WorldMap } from '../features/world/WorldMap'
import type { MountWorld, WorldSky } from '../app/scene'
import type { Game } from '../app/useGame'
import type { useLanguage } from '../i18n/useLanguage'
import { Language } from './Language'

export function WorldHome({
  navigate,
  loadWorld,
  website,
  sky,
  language,
}: Pick<Game, 'navigate'> & {
  loadWorld: () => Promise<MountWorld>
  website?: string
  sky?: WorldSky
  language: ReturnType<typeof useLanguage>
}) {
  const brand = (
    <>
      <img
        className="world-emblem"
        src={import.meta.env.BASE_URL + 'logo.svg'}
        width="76"
        height="76"
        alt=""
      />
      <img
        className="world-name"
        src={import.meta.env.BASE_URL + 'wordmark.svg'}
        width="225"
        height="43"
        alt="My AI World"
      />
    </>
  )
  return (
    <main>
      <WorldMap sky={sky} navigate={navigate} loadWorld={loadWorld} locale={language.locale} />
      <header>
        {website ? (
          <a className="brand" href={website} referrerPolicy="no-referrer">
            {brand}
          </a>
        ) : (
          <div className="brand">{brand}</div>
        )}
        <Language {...language} />
      </header>
    </main>
  )
}
