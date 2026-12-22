import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { Check, Copy, CircleAlert, Info, LoaderCircle } from 'lucide-react'
import { Button, IconButton } from './controls'

type CopyProps = {
  write?: (value: string) => Promise<void>
  value: string
  label: string
  copied: string
  failed?: string
  className?: string
  children?: ReactNode
}
export function CopyButton(props: CopyProps) {
  return <CopyAction key={props.value} {...props} />
}
function CopyAction({
  write = (text) => navigator.clipboard.writeText(text),
  value,
  label,
  copied,
  failed,
  className,
  children,
}: CopyProps) {
  const [result, set] = useState<'done' | 'manual'>()
  const attempt = useRef(0)
  const timer = useRef<number>(undefined)
  const manual = useRef<HTMLElement>(null)
  useEffect(
    () => () => {
      attempt.current++
      window.clearTimeout(timer.current)
    },
    [],
  )
  useEffect(() => {
    if (result === 'manual' && manual.current)
      window.getSelection()?.selectAllChildren(manual.current)
  }, [result])
  async function copy() {
    const id = ++attempt.current
    window.clearTimeout(timer.current)
    try {
      await write(value)
      if (id !== attempt.current) return
      set('done')
      timer.current = window.setTimeout(() => set(undefined), 2000)
    } catch {
      if (id === attempt.current) set('manual')
    }
  }
  return (
    <>
      <IconButton
        className={className}
        title={value}
        aria-label={result === 'done' ? copied : label}
        onClick={copy}
      >
        {children}
        {result === 'done' ? <Check /> : <Copy />}
      </IconButton>
      {result === 'manual' ? (
        <span role="alert" className="ui-manual">
          {failed}
          <code dir="ltr" ref={manual}>
            {value}
          </code>
        </span>
      ) : (
        <span className="ui-sr" role="status">
          {result === 'done' ? copied : ''}
        </span>
      )}
    </>
  )
}

export function InlineNotice({
  children,
  tone = 'info',
  ...props
}: ComponentProps<'p'> & { tone?: 'error' | 'info' | 'pending' | 'success' }) {
  const Icon =
    tone === 'pending'
      ? LoaderCircle
      : tone === 'error'
        ? CircleAlert
        : tone === 'success'
          ? Check
          : Info
  return (
    <p {...props} data-notice={tone} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon aria-hidden="true" />
      {children}
    </p>
  )
}
export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="ui-empty">
      <InlineNotice>{children}</InlineNotice>
    </div>
  )
}
export function PendingAction({
  pending,
  children,
  disabled,
  ...props
}: ComponentProps<typeof Button> & { pending: boolean }) {
  return (
    <Button {...props} disabled={disabled || pending} aria-busy={pending}>
      {pending && <LoaderCircle className="ui-busy" aria-hidden="true" />}
      {children}
    </Button>
  )
}
