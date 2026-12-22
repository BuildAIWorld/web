import type { ComponentProps } from 'react'

export function Disclosure(props: ComponentProps<'details'>) {
  return <details {...props} data-disclosure="" />
}
export function KeyValueList(props: ComponentProps<'dl'>) {
  return <dl {...props} data-values="" />
}
export function StatusBadge({ ready, ...props }: ComponentProps<'span'> & { ready: boolean }) {
  return <span {...props} data-ready={ready} data-badge="" />
}
