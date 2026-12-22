import { useLayoutEffect, useRef, type ComponentProps, type RefObject } from 'react'
import { CloseButton } from './controls'

type Props = Omit<ComponentProps<'dialog'>, 'open' | 'ref' | 'onCancel' | 'onClose'> & {
  open: boolean
  onRequestClose: (reason: 'escape' | 'backdrop' | 'button') => void
  dismissOutside?: boolean
  initialFocus?: RefObject<HTMLElement | null>
  dialogRef?: RefObject<HTMLDialogElement | null>
  closeLabel?: string
  sheet?: boolean
}

export function Dialog({
  open,
  onRequestClose,
  dismissOutside = false,
  initialFocus,
  dialogRef,
  closeLabel,
  sheet,
  className = '',
  children,
  ...props
}: Props) {
  const local = useRef<HTMLDialogElement>(null)
  const ref = dialogRef ?? local
  const outside = useRef(false)
  function isBackdrop(node: HTMLDialogElement, x: number, y: number) {
    const r = node.getBoundingClientRect()
    return x < r.left || x > r.right || y < r.top || y > r.bottom
  }
  useLayoutEffect(() => {
    const node = ref.current
    if (!node || !open) return
    const trigger = document.activeElement
    node.showModal()
    initialFocus?.current?.focus({ preventScroll: true })
    const view = window.visualViewport
    function resize() {
      if (!node || !view) return
      node.style.setProperty('--available-height', view.height + 'px')
      node.style.setProperty(
        '--keyboard-inset',
        Math.max(0, window.innerHeight - view.height - view.offsetTop) + 'px',
      )
    }
    resize()
    view?.addEventListener('resize', resize)
    return () => {
      view?.removeEventListener('resize', resize)
      node.close()
      if (document.activeElement === document.body) {
        const fallback =
          document.querySelector<HTMLElement>('dialog[open] button:enabled') ??
          document.querySelector<HTMLElement>('header button:enabled') ??
          document.querySelector<HTMLElement>('main button:enabled')
        const target =
          trigger instanceof HTMLElement &&
          trigger.isConnected &&
          trigger !== document.body &&
          !trigger.matches(':disabled')
            ? trigger
            : fallback
        target?.focus({ preventScroll: true })
      }
    }
  }, [open, ref, initialFocus])
  return (
    <dialog
      {...props}
      ref={ref}
      className={'ui-dialog ' + className}
      data-sheet={sheet || undefined}
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onRequestClose('escape')
      }}
      onPointerDown={(e) => {
        outside.current =
          e.target === e.currentTarget && isBackdrop(e.currentTarget, e.clientX, e.clientY)
        props.onPointerDown?.(e)
      }}
      onClick={(e) => {
        props.onClick?.(e)
        if (
          !e.defaultPrevented &&
          dismissOutside &&
          outside.current &&
          e.target === e.currentTarget &&
          isBackdrop(e.currentTarget, e.clientX, e.clientY)
        )
          onRequestClose('backdrop')
        outside.current = false
      }}
    >
      {closeLabel && (
        <CloseButton
          aria-label={closeLabel}
          className="close"
          onClick={() => onRequestClose('button')}
        />
      )}
      {children}
    </dialog>
  )
}
export function Sheet(props: Omit<Props, 'sheet'>) {
  return <Dialog {...props} sheet />
}
export function DialogHeader(props: ComponentProps<'h2'>) {
  return <h2 {...props} />
}
export function DialogBody(props: ComponentProps<'article'>) {
  return <article {...props} data-dialog-body="" />
}
export function DialogActions(props: ComponentProps<'div'>) {
  return <div {...props} data-dialog-actions="" />
}
