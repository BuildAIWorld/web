import type { Blueprint } from '@myaiworld/game-core'

// Official example using the same structure format as custom drafts.
export const cottage: Blueprint = {
  format: 'tiers/1',
  parts: [
    ['core:plaster', 0, 0, 0, 680, 490, 550, 680],
    ['core:tile', 0, 490, 0, 880, 380, 757, 300],
    ['core:brick', 210, 570, 40, 100, 360, 100, 100],
    ['core:oak', 0, 0, -282, 160, 320, 30, 160],
    ['core:glass', -200, 180, -283, 90, 130, 30, 90],
    ['core:glass', 200, 180, -283, 90, 130, 30, 90],
    ['core:glass', 348, 170, 0, 30, 140, 220, 30],
  ],
}
