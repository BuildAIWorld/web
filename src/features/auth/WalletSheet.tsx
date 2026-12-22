import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { DialogBody, Sheet } from '../../ui/dialog'
import './account.css'

type Props = {
  trigger: RefObject<HTMLButtonElement | null>
  resident: boolean
  closeLabel: string
  close: () => void
  children: (dismiss: () => void) => ReactNode
}

// Mount only while the wallet is open. Navigation and identity changes bypass dismissal.
export function WalletSheet({ trigger, resident, closeLabel, close, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const button = trigger.current
    const dialog = ref.current
    if (!button || !dialog) return
    const align = () => {
      const rect = button.getBoundingClientRect()
      dialog.style.setProperty('--wallet-top', rect.bottom + 12 + 'px')
      dialog.style.setProperty('--wallet-right', Math.max(12, innerWidth - rect.right) + 'px')
    }
    align()
    const observer = new ResizeObserver(align)
    observer.observe(button)
    window.addEventListener('resize', align)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', align)
    }
  }, [trigger])

  function dismiss() {
    const dialog = ref.current
    if (!dialog || dialog.inert) return
    // Keep the same contents and native backdrop until this panel finishes moving.
    dialog.inert = true
    const exit = dialog.getAnimations().filter((a) => 'transitionProperty' in a)
    if (!exit.length) return close()
    void Promise.allSettled(exit.map((a) => a.finished)).then(() => {
      if (ref.current === dialog && dialog.open) close()
    })
  }

  return (
    <Sheet
      open
      dialogRef={ref}
      className={'ui-ocean wallet-dialog' + (resident ? ' resident-dialog' : '')}
      aria-labelledby="dialog-title"
      closeLabel={closeLabel}
      dismissOutside
      onRequestClose={dismiss}
    >
      <DialogBody>{children(dismiss)}</DialogBody>
    </Sheet>
  )
}
