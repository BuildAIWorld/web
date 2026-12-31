import type { Scene } from '@babylonjs/core/scene'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { footOffsets } from './scenery'
import { explorer } from './character'
import type { NeighborFigure, Parcel } from '../app/sceneParcel'
import { walkSurface } from './survey'
import type { Landscape } from '@myaiworld/assets/models.js'

export function neighbors(scene: Scene, canvas: HTMLCanvasElement, animate: boolean) {
  const crowd = new Map<
    number,
    {
      figure: ReturnType<typeof explorer>
      label: HTMLSpanElement
      row: NeighborFigure
      plot: Parcel
      slot: number
    }
  >()
  const cap = canvas.clientWidth < 680 || navigator.hardwareConcurrency <= 4 ? 8 : 20
  function update(rows: NeighborFigure[], parcels: Parcel[]) {
    const focus = parcels.find((p) => !p.dx && !p.dz)!
    const near = new Map(parcels.map((p) => [p.id, p]))
    const actors = rows
      .filter((p) => near.has(p.id))
      .sort((a, b) => Number(b.id === focus.id) - Number(a.id === focus.id) || a.serial - b.serial)
      .slice(0, cap)
    for (const [serial, item] of crowd)
      if (!actors.some((p) => p.serial === serial)) {
        item.figure.root.dispose(false, true)
        item.label.remove()
        crowd.delete(serial)
      }
    const used = new Map<number, number>()
    for (const row of actors) {
      const slot = used.get(row.id) ?? 0
      used.set(row.id, slot + 1)
      const plot = near.get(row.id)!
      let item = crowd.get(row.serial)
      if (!item) {
        const label = document.createElement('span')
        label.className = 'resident-label'
        label.dataset.serial = String(row.serial)
        canvas.parentElement!.append(label)
        const figure = explorer(scene, row.model)
        for (const m of figure.root.getChildMeshes()) m.isPickable = false
        item = { figure, label, row, plot, slot }
        crowd.set(row.serial, item)
      }
      item.row = row
      item.slot = slot
      item.plot = plot
      item.label.textContent = row.speech || row.name
      item.label.classList.toggle('speaking', !!row.speech)
      item.figure.root.setEnabled(plot.elevation > 0 && plot.elevation !== 4)
    }
    canvas.dataset.neighbors = String(crowd.size)
  }
  function draw(land?: Landscape) {
    if (!crowd.size) return
    const camera = scene.activeCamera!
    const viewport = camera.viewport.toGlobal(canvas.clientWidth, canvas.clientHeight)
    const time = animate ? Date.now() / 1000 : 0
    scene.updateTransformMatrix()
    const matrix = scene.getTransformMatrix()
    for (const [serial, { figure, label, row, plot, slot }] of crowd) {
      // Disperse visitors on both sides of the starting camera. Each local
      // walk uses a reproducible sequence of short paths and pauses.
      const seed = serial * 2.399963
      const cycle = 6 + (serial % 4)
      const t = time + serial * 3
      const step = Math.floor(t / cycle)
      const phase = t % cycle
      const u = Math.min(phase / 3.2, 1)
      const k = u * u * (3 - 2 * u)
      const start = seed + step * 2.4
      const small = slot < 2
      const narrow = canvas.clientWidth < 600
      const side = (slot === 0 ? 1 : -1) * (narrow ? 1.15 : 1.85)
      const depth = narrow ? -0.28 : 2.05
      const baseX = small
        ? 0.93 * side + 0.37 * depth
        : Math.sin(slot * 2.4) * (4.1 + (slot % 3) * 1.1)
      const baseZ = small
        ? 0.93 * depth - 0.37 * side
        : Math.cos(slot * 2.4) * (4.1 + (slot % 3) * 1.1)
      const radius = small ? (narrow ? 0.17 : 0.78) : 0.86
      const dx = Math.sin(start + 2.4) - Math.sin(start)
      const dz = Math.cos(start + 2.4) - Math.cos(start)
      const x = plot.dx + baseX + radius * (Math.sin(start) + k * dx)
      const z = plot.dz + baseZ + radius * (Math.cos(start) + k * dz)
      const stationary = plot.elevation <= 0 || plot.elevation === 4
      const surface = walkSurface(plot, land)
      const floor = surface.sample(x - plot.dx, z - plot.dz).height
      figure.root.position.set(x, floor, z)
      figure.root.rotation.y = !animate || row.speech ? Math.PI - 0.38 : Math.atan2(dx, dz)
      figure.pose(
        time,
        animate && u < 1
          ? (k * Math.hypot(dx, dz) * radius * 2 * Math.PI) / figure.stride(false)
          : 0,
        animate && row.speech ? 'wave' : undefined,
        false,
        1,
        footOffsets(
          surface,
          x - plot.dx,
          z - plot.dz,
          figure.root.rotation.y,
          figure.root.scaling.y,
          floor,
        ),
        {
          moving: animate ? Math.min(1, phase * 6, (1 - u) * 16) : 0,
          air: 0,
          water: 0,
          swim: 0,
          crouch: 0,
        },
      )
      const p = Vector3.Project(
        new Vector3(x, floor + (stationary ? 1 : 2.2), z),
        Matrix.IdentityReadOnly,
        matrix,
        viewport,
      )
      label.hidden =
        p.z < 0 ||
        p.z > 1 ||
        p.x < 0 ||
        p.y < 12 ||
        p.x > canvas.clientWidth ||
        p.y > canvas.clientHeight
      if (!label.hidden)
        label.style.transform =
          'translate(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px) translate(-50%,-100%)'
    }
  }
  return {
    update,
    draw,
    active: () => animate && crowd.size > 0,
    dispose() {
      for (const item of crowd.values()) item.label.remove()
      crowd.clear()
    },
  }
}
