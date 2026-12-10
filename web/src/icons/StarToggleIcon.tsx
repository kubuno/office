// The favourite star of a two-state control: filled when on, outlined when off.
import type { ReactElement } from 'react'
import type { IconProps } from './Icon'
import { StarIcon, StarOutlineIcon } from './generated'

export function StarToggleIcon({ on, ...props }: IconProps & { on: boolean }): ReactElement {
  return on ? <StarIcon {...props} /> : <StarOutlineIcon {...props} />
}
