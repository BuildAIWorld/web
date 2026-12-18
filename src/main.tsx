import { createRoot } from 'react-dom/client'
import { useGame } from './app/useGame'
import { App } from './ui/App'

const loadScene = async () => (await import('./engine/island')).island
function Root() {
  const game = useGame(loadScene)
  return <App game={game} />
}
createRoot(document.getElementById('root')!).render(<Root />)
