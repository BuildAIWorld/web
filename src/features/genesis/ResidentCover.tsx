import { Contours } from '../../../../assets/system/illustrations/Contours'
import { memo } from 'react'

export const ResidentCover = memo(function ResidentCover() {
  return (
    <div className="resident-cover" aria-hidden="true">
      <Contours />
    </div>
  )
})
