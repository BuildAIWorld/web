import './ui/viewport'
import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { useRoute } from './app/useRoute'
import { useLanguage } from './i18n/useLanguage'
import { WorldHome } from './ui/WorldHome'
import './ui/style.css'

const loadWorld = async () => (await import('./engine/world')).mountWorld
const Continent = lazy(() => import('./Continent').catch(() => ({ default: LoadFailure })))

function LoadFailure() {
  const { t } = useLanguage()
  return (
    <div className="loading" role="alert">
      {t.loadFailed}
      <button onClick={() => location.reload()}>{t.reload}</button>
    </div>
  )
}

function Loading() {
  const { t } = useLanguage()
  return (
    <div className="loading" role="status">
      {t.loading}
    </div>
  )
}

function Root() {
  const navigation = useRoute()
  if (navigation.route.page === 'world')
    return <WorldHome navigate={navigation.navigate} loadWorld={loadWorld} />
  return (
    <Suspense fallback={<Loading />}>
      <Continent navigation={navigation} />
    </Suspense>
  )
}
createRoot(document.getElementById('root')!).render(<Root />)
