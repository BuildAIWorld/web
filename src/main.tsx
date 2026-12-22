import './ui/viewport'
import type { WorldSky } from './app/scene'
import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { useRoute } from './app/useRoute'
import { useLanguage } from './i18n/useLanguage'
import { WorldStatus } from './ui/WorldStatus'
import { WorldHome } from './ui/WorldHome'
import './ui/style.css'

const loadWorld = async () => (await import('./engine/world')).mountWorld
const Continent = lazy(() => import('./Continent').catch(() => ({ default: LoadFailure })))

function LoadFailure() {
  const { t } = useLanguage()
  return (
    <WorldStatus
      title={t.loadFailed}
      problem="data"
      retry={{ label: t.reload, run: () => location.reload() }}
    />
  )
}

function Loading() {
  const { t } = useLanguage()
  return <WorldStatus title={t.loadingMap} />
}

function Home({ navigate }: Pick<ReturnType<typeof useRoute>, 'navigate'>) {
  const language = useLanguage()
  const [sky, show] = useState<WorldSky>()
  useEffect(() => {
    let live = true,
      stop: (() => void) | undefined
    void import('./features/world/homeSky')
      .then(({ watchSky }) => {
        if (live) stop = watchSky(show)
      })
      .catch(() => {})
    return () => {
      live = false
      stop?.()
    }
  }, [])
  return <WorldHome sky={sky} navigate={navigate} loadWorld={loadWorld} language={language} />
}

function Root() {
  const navigation = useRoute()
  if (navigation.route.page === 'world') return <Home navigate={navigation.navigate} />
  return (
    <Suspense fallback={<Loading />}>
      <Continent navigation={navigation} />
    </Suspense>
  )
}
createRoot(document.getElementById('root')!).render(<Root />)
