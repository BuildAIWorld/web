import type { World, Plot } from '@myaiworld/protocol'

// Only public map data crosses into the scene. No wallet, UI or account state.
export type SceneMap = Pick<World, 'explored' | 'frontier'> & { region?: string; plots?: Plot[] }
export interface SceneControls {
  reset(): void
  scale(factor: number): void
  update(selection: readonly string[], grid: boolean): void
  dispose(): void
}
export type MountScene = (
  canvas: HTMLCanvasElement,
  map: SceneMap,
  pick: (id: string) => void,
) => SceneControls
