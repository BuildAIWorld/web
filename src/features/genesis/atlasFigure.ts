import { loadAtlasActor, type AtlasActor } from '../../app/sceneTerrain'
import type { atlasStride } from './atlasData'

// Keep the map usable while the shared character module and its shaders load.
export function atlasFigure(overlay: HTMLCanvasElement, render: () => void) {
  const holder = document.createElement('span')
  const total = document.createElement('span')
  holder.className = 'atlas-figure'
  holder.setAttribute('aria-hidden', 'true')
  overlay.after(holder)
  let view: AtlasActor | undefined
  let model: number | undefined
  let version = 0,
    ready = false
  function reset() {
    version++
    view?.dispose()
    view = undefined
    model = undefined
    ready = false
    holder.hidden = true
    holder.replaceChildren()
  }
  reset()
  function load(id: number) {
    reset()
    model = id
    const token = version
    const canvas = document.createElement('canvas')
    holder.append(canvas, total)
    canvas.addEventListener(
      'webglcontextlost',
      () => {
        if (token !== version) return
        reset()
        model = id
        render()
      },
      { once: true },
    )
    loadAtlasActor()
      .then(({ atlasActor }) => {
        if (token !== version) return
        view = atlasActor(canvas, id, () => {
          if (token !== version) return
          ready = true
          render()
        })
      })
      .catch(() => {
        if (token === version) holder.replaceChildren()
      })
  }
  return {
    reset,
    place(
      id: number,
      x: number,
      y: number,
      size: number,
      count: number,
      stride: ReturnType<typeof atlasStride>,
      reduced: boolean,
    ) {
      if (model !== id) load(id)
      if (!ready || !view) return false
      holder.hidden = false
      holder.style.width = size + 'px'
      holder.style.transform =
        'translate3d(' + (x - size * 0.5) + 'px,' + (y - size * 0.78) + 'px,0)'
      total.hidden = count < 2
      if (count > 1) total.textContent = String(count)
      view.show(stride?.yaw, stride?.phase ?? 0, reduced)
      return true
    },
    hide() {
      holder.hidden = true
      view?.hide()
    },
    dispose() {
      reset()
      holder.remove()
    },
  }
}
