// Cancel browser defaults in capture, but keep delivering input to the game's
// camera and pointer handlers. Trackpad pinch can arrive as Ctrl+wheel.
export function guardPageZoom(target: Window) {
  const controller = new AbortController()
  const options = { capture: true, passive: false, signal: controller.signal }
  function cancel(event: Event) {
    if (event.cancelable) event.preventDefault()
  }
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
    target.addEventListener(type, cancel, options)
  }
  target.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.metaKey) cancel(event)
    },
    options,
  )
  target.addEventListener(
    'touchmove',
    (event) => {
      if (event.touches.length > 1) cancel(event)
    },
    options,
  )
  target.addEventListener(
    'keydown',
    (event) => {
      if ((!event.ctrlKey && !event.metaKey) || event.altKey || event.isComposing) return
      if (
        ['+', '=', '-', '−', '0'].includes(event.key) ||
        ['Equal', 'Minus', 'Digit0', 'NumpadAdd', 'NumpadSubtract', 'Numpad0'].includes(event.code)
      ) {
        cancel(event)
      }
    },
    options,
  )
  return () => controller.abort()
}
