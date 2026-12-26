import { planPurchase } from '@myaiworld/game-core'

self.onmessage = ({ data }: MessageEvent<Parameters<typeof planPurchase>>) => {
  try {
    self.postMessage({ route: planPurchase(...data) })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'UNREACHABLE' })
  }
}
