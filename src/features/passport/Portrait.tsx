import { Fish, UserRound } from 'lucide-react'
import { portraitFor } from './catalog'
import { portraitArt } from '../../../../assets/system/characters/portraits'
import './portrait.css'

export function Portrait({ code }: { code: number }) {
  const entry = portraitFor(code)
  if (!entry)
    return (
      <span className="character" aria-hidden="true">
        {code === 2 ? <Fish /> : <UserRound />}
      </span>
    )
  return (
    <span
      aria-hidden="true"
      className="character"
      data-animal={entry.species}
      style={portraitArt[entry.species]}
    />
  )
}
