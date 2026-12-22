import { useId, type ComponentProps, type ReactNode, type ReactElement, cloneElement } from 'react'
import { Input } from './controls'

type Control = { id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean | string }
type FieldProps = {
  label: ReactNode
  children: ReactElement<Control>
  hint?: ReactNode
  error?: string
}
export function Field({ label, children, hint, error }: FieldProps) {
  const id = useId()
  const descriptions = [
    children.props['aria-describedby'],
    hint && id + '-hint',
    error && id + '-error',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <label data-field="">
      {label}
      {hint && <small id={id + '-hint'}>{hint}</small>}
      {cloneElement(children, {
        'aria-describedby': descriptions || undefined,
        'aria-invalid': error ? true : children.props['aria-invalid'],
      })}
      {error && (
        <small id={id + '-error'} role="alert">
          {error}
        </small>
      )}
    </label>
  )
}

// Preserve strings, including transient edits and integer IDs beyond Number.MAX_SAFE_INTEGER.
export function AmountField(
  props: Omit<ComponentProps<typeof Input>, 'value' | 'defaultValue'> & { value: string },
) {
  return <Input type="text" inputMode="numeric" {...props} data-amount="" />
}
export function ChoiceGroup({ label, ...props }: ComponentProps<'div'> & { label: string }) {
  return <div {...props} role="group" aria-label={label} data-choice-group="" />
}
export function SegmentedControl(props: ComponentProps<typeof ChoiceGroup>) {
  return <ChoiceGroup {...props} data-segments="" />
}
