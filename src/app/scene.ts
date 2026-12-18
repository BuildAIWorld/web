export type CameraView = { angle: number; zoom: number }
import type { World, Plot } from '@myaiworld/protocol'

// Only public map data crosses into the scene. No wallet, UI or account state.
export type SceneResource = Pick<Plot, 'x' | 'z' | 'wood' | 'ore'>
export type SceneMap = Pick<World, 'explored' | 'frontier'> & {
  region?: string
  plots?: Pick<Plot, 'x' | 'z' | 'private' | 'elevation'>[]
}
export interface SceneControls {
  focus(id: string | undefined, group: readonly string[]): void
  resources(sites: readonly SceneResource[]): void
  restore(view: CameraView): void
  reset(): void
  scale(factor: number): void
  update(selection: readonly string[], grid: boolean): void
  dispose(): void
}
export type MountScene = (
  canvas: HTMLCanvasElement,
  map: SceneMap,
  pick: (id: string) => void,
  inspect: (id: string) => void,
  changed: (view: CameraView) => void,
) => SceneControls

export type ChartAnchor = { id: string; locked: boolean; bounds: () => DOMRect }
export type MountAtlas = (
  canvas: HTMLCanvasElement,
  targets: ChartAnchor[],
  enter: (id: string) => void,
  view: CameraView | undefined,
  save: (view: CameraView) => void,
) => Pick<SceneControls, 'scale' | 'reset' | 'dispose'>
