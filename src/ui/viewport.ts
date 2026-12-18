// Safari can deliver native gesture events even when the viewport scale is
// fixed. Leave Pointer Events alone so in-game pinch and drag still work.
function preventPageZoom(event: Event) {
  if (event.cancelable && navigator.maxTouchPoints > 0) event.preventDefault()
}

for (const name of ['gesturestart', 'gesturechange']) {
  document.addEventListener(name, preventPageZoom, { passive: false })
  import.meta.hot?.dispose(() => document.removeEventListener(name, preventPageZoom))
}

// Older touch WebViews lack overscroll containment. Cancel only outward
// swipes at a scroll boundary, without blocking the interior of a dialog.
if (navigator.maxTouchPoints && !CSS.supports('overscroll-behavior', 'none')) {
  let previousY = 0
  function start(event: TouchEvent) {
    previousY = event.touches[0]?.clientY ?? 0
  }
  function move(event: TouchEvent) {
    const touch = event.touches[0]
    if (!touch || !event.cancelable) return
    const dy = touch.clientY - previousY
    previousY = touch.clientY
    if (event.touches.length === 1 && event.target instanceof Element) {
      const panel = event.target.closest('dialog, .cells, .folio .proof')
      if (
        panel &&
        (dy > 0 ? panel.scrollTop > 0 : panel.scrollTop + panel.clientHeight < panel.scrollHeight)
      )
        return
    }
    event.preventDefault()
  }
  document.addEventListener('touchstart', start, { passive: true })
  document.addEventListener('touchmove', move, { passive: false })
  import.meta.hot?.dispose(() => {
    document.removeEventListener('touchstart', start)
    document.removeEventListener('touchmove', move)
  })
}
