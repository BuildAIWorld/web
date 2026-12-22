export type CameraView = { angle: number; zoom: number }
import type { World, Plot } from '@myaiworld/protocol'

// Only public map data crosses into the scene. No wallet, UI or account state.
export type SceneResource = Pick<Plot, 'x' | 'z' | 'wood' | 'ore'> & { prepared?: boolean }
export type SceneMap = Pick<World, 'explored' | 'frontier'> & {
  region?: string
  centers?: string[]
  chart?: {
    cursor: (x: number, y: number, cell?: string) => void
    side: number
    full: boolean
    markers: (points: { x: number; y: number }[], close: boolean) => void
  }
  plots?: Pick<Plot, 'x' | 'z' | 'private' | 'elevation'>[]
}
export interface SceneControls {
  focus(id: string | undefined, group: readonly string[]): void
  resources(sites: readonly SceneResource[]): void
  restore(view: CameraView): void
  reset(): void
  scale(factor: number): void
  flyTo?(key: string): void
  rotate?(angle: number): void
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

export type Region = 'Vara' | 'Ethereum' | 'BSC'
export type RegionPoints = Record<Region, { x: number; y: number }>
export type MountWorld = (
  canvas: HTMLCanvasElement,
  positionLabels: (points: RegionPoints, width: number, height: number, portrait: boolean) => void,
  enter: () => void,
  navigation?: WorldNavigation,
) => () => void

export type WorldSky = {
  height: number
  hourAngle: number
  declination: number
  clouds: [number, number, number, number]
  daylight: number
  local: number
  season: 'spring' | 'summer' | 'autumn' | 'winter'
}
export type WorldNavigation = {
  diameter: () => number
  firstFrame: () => void
  failed: () => void
  toggle: () => void
  orient: () => void
  sky?: WorldSky
  step: (direction: number) => void
  changed: (globe: boolean, north: number, focus?: Region) => void
}
