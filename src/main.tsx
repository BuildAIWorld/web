import './ui/viewport'
import { createRoot } from 'react-dom/client'
import { useGame } from './app/useGame'
import { useRoute } from './app/useRoute'
import { App, WorldHome } from './ui/App'

const loadScene = async () => (await import('./engine/island')).island
const loadExpedition = async () => (await import('./engine/expedition')).expedition
const loadParcel = async () => (await import('./engine/parcelScene')).mountParcel
const loadWorld = async () => (await import('./engine/world')).mountWorld
const loadAtlas = async () => (await import('./engine/atlas')).mountAtlas
function Root() {
  const navigation = useRoute()
  // The world has no active chain, wallet, user session or presence subscription.
  if (navigation.route.page === 'world')
    return <WorldHome navigate={navigation.navigate} loadWorld={loadWorld} />
  return <Continent navigation={navigation} />
}
function Continent({ navigation }: { navigation: ReturnType<typeof useRoute> }) {
  const game = useGame(
    navigation.route.country ? loadScene : loadExpedition,
    loadAtlas,
    navigation,
    loadParcel,
  )
  return <App game={game} />
}
createRoot(document.getElementById('root')!).render(<Root />)
