import { useGame } from './app/useGame'
import type { useRoute } from './app/useRoute'
import { App } from './ui/App'

const loadScene = async () => (await import('./engine/island')).island
const loadParcel = async () => (await import('./engine/parcelScene')).mountParcel
const loadAtlas = async () => (await import('./engine/atlas')).mountAtlas

export default function Continent({ navigation }: { navigation: ReturnType<typeof useRoute> }) {
  const game = useGame(loadScene, loadAtlas, navigation, loadParcel)
  return <App game={game} />
}
