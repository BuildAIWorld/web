import { selectedRoute } from './purchaseRoute.js'

self.onmessage = ({ data }: MessageEvent<Parameters<typeof selectedRoute>>) => {
  try {
    self.postMessage({ route: selectedRoute(...data) })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'UNREACHABLE' })
  }
}
