import { Contours } from '@myaiworld/assets/interface.js'
import { memo } from 'react'

export const ResidentCover = memo(function ResidentCover() {
  return (
    <div className="resident-cover" aria-hidden="true">
      <Contours />
    </div>
  )
})
