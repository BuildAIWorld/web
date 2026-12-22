export function cancelRipple(layer: HTMLElement | null) {
  layer?.firstElementChild?.getAnimations?.().forEach((animation) => animation.cancel())
}

// Only the decorative layer animates. The native click remains synchronous.
export function ripple(layer: HTMLElement, point?: { clientX: number; clientY: number }) {
  const { width, height, left, top } = layer.getBoundingClientRect()
  const circle = layer.firstElementChild
  if (!width || !height || !circle?.animate) return
  const x = point ? point.clientX - left : width / 2
  const y = point ? point.clientY - top : height / 2
  const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y))
  const origin = `translate(${x - radius}px, ${y - radius}px)`
  cancelRipple(layer)
  layer.style.setProperty('--wave-size', 2 * radius + 'px')
  circle.animate(
    [
      { transform: origin + ' scale(0)', opacity: 0.95 },
      { transform: origin + ' scale(0.82)', opacity: 0.65, offset: 0.45 },
      { transform: origin + ' scale(1.12)', opacity: 0 },
    ],
    { duration: 650, easing: 'cubic-bezier(.2,.6,.3,1)' },
  )
}
