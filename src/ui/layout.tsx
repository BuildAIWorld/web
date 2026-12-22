import { useId, useState, type ComponentProps, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { IconButton } from './controls'

// A tray shares the map with the player. Never capture events outside its bounds.
export function MapTray({
  children,
  detail,
  ...props
}: ComponentProps<'section'> & ({ detail?: never } | { detail: ReactNode; 'aria-label': string })) {
  const id = useId()
  const [expanded, set] = useState(false)
  return (
    <section {...props} data-map-tray="">
      {children}
      {detail && (
        <>
          <IconButton
            className="tray-toggle"
            aria-label={props['aria-label'] ?? ''}
            aria-expanded={expanded}
            aria-controls={id}
            onClick={() => set(!expanded)}
          >
            <ChevronDown />
          </IconButton>
          <div id={id} hidden={!expanded} className="tray-detail">
            {detail}
          </div>
        </>
      )}
    </section>
  )
}
export function ActionBar(props: ComponentProps<'div'>) {
  return <div {...props} data-action-bar="" />
}
export function MapToolbar({
  floating,
  ...props
}: ComponentProps<'nav'> & { floating?: boolean; 'aria-label': string }) {
  const Container = floating ? 'section' : 'nav'
  return <Container {...props} role="navigation" data-map-tools="" />
}
