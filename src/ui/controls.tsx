import { useRef, type ComponentProps } from 'react'
import { cancelRipple, ripple } from './ripple'

export type Tone = 'primary' | 'owned' | 'warn' | 'danger'
type Toned = { tone?: Tone }
type ButtonProps = ComponentProps<'button'> & Toned & { variant?: 'primary' | 'secondary' }
const classes = (base: string, extra?: string) => (extra ? base + ' ' + extra : base)

export function Panel({ tone, className, ...props }: ComponentProps<'div'> & Toned) {
  return <div {...props} data-tone={tone} className={classes('ui-panel', className)} />
}

export function Text({ tone, className, ...props }: ComponentProps<'span'> & Toned) {
  return <span {...props} data-tone={tone} className={classes('ui-text', className)} />
}

export function Button({ variant = 'secondary', tone, className, ...props }: ButtonProps) {
  if (variant === 'primary')
    return (
      <PrimaryButton
        {...props}
        data-tone={tone}
        className={classes('ui-button ui-primary', className)}
      />
    )
  return <button {...props} data-tone={tone} className={classes('ui-button', className)} />
}

function PrimaryButton({
  children,
  onPointerDown,
  onPointerCancel,
  onClick,
  ...props
}: ComponentProps<'button'>) {
  const layer = useRef<HTMLSpanElement>(null)
  function play(point?: { clientX: number; clientY: number }) {
    if (layer.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      ripple(layer.current, point)
  }
  return (
    <button
      {...props}
      onPointerDown={(event) => {
        onPointerDown?.(event)
        if (
          !event.defaultPrevented &&
          event.isPrimary &&
          event.button === 0 &&
          !event.currentTarget.matches(':disabled')
        )
          play(event)
      }}
      onPointerCancel={(event) => {
        cancelRipple(layer.current)
        onPointerCancel?.(event)
      }}
      onClick={(event) => {
        if (event.detail === 0) play()
        onClick?.(event)
      }}
    >
      <span aria-hidden="true" className="ui-wave" ref={layer}>
        <span />
      </span>
      {children}
    </button>
  )
}

export function OptionButton({
  className,
  inline,
  ...props
}: ComponentProps<'button'> & { inline?: boolean }) {
  return (
    <Button {...props} className={classes(inline ? 'ui-option' : 'ui-option option', className)} />
  )
}

type FieldProps = ComponentProps<'input'>
export function Input({ className, ...props }: FieldProps) {
  return <input {...props} className={classes('ui-field', className)} />
}

export function Checkbox({ className, ...props }: Omit<FieldProps, 'type'>) {
  return <input {...props} type="checkbox" className={classes('ui-check', className)} />
}

export function Select({
  className,
  overlay,
  ...props
}: ComponentProps<'select'> & { overlay?: boolean }) {
  return <select {...props} className={classes(overlay ? 'ui-overlay' : 'ui-field', className)} />
}

export function IconButton({
  className,
  ...props
}: ComponentProps<'button'> & { 'aria-label': string }) {
  return <Button type="button" {...props} className={classes('ui-icon', className)} />
}

export function CloseButton({
  className,
  ...props
}: Omit<ComponentProps<typeof IconButton>, 'children'>) {
  return (
    <IconButton {...props} className={classes('ui-dismiss', className)}>
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
      >
        <path d="M3 3l10 10M13 3L3 13" />
      </svg>
    </IconButton>
  )
}
