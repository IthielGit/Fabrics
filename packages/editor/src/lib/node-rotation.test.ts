import { describe, expect, it } from 'vitest'
import { QUARTER_TURN, yawRotationPatch } from './node-rotation'

describe('yawRotationPatch', () => {
  it('turns an item (rotation [x, y, z]) a quarter turn around the vertical only', () => {
    expect(yawRotationPatch({ rotation: [0.1, 0, 0.2] }, QUARTER_TURN)).toEqual({
      rotation: [0.1, Math.PI / 2, 0.2],
    })
  })

  it('turns a fixture stored as a single angle, both ways, staying within one turn', () => {
    expect(yawRotationPatch({ rotation: 0 }, -QUARTER_TURN)).toEqual({
      rotation: -Math.PI / 2,
    })
    // Four quarter turns bring it back to where it started.
    let rotation = 0
    for (let i = 0; i < 4; i++) rotation = (yawRotationPatch({ rotation }, QUARTER_TURN)?.rotation as number) ?? NaN
    expect(rotation).toBe(0)
  })

  it('refuses objects whose orientation follows a wall, or that have no orientation', () => {
    expect(yawRotationPatch({ rotation: 0, wallId: 'wall_1' }, QUARTER_TURN)).toBeNull()
    expect(yawRotationPatch({ rotation: [0, 0, 0], asset: { attachTo: 'wall-side' } }, QUARTER_TURN)).toBeNull()
    expect(yawRotationPatch({ rotation: [0, 0, 0], asset: { attachTo: 'ceiling' } }, QUARTER_TURN)).not.toBeNull()
    expect(yawRotationPatch({ position: [0, 0, 0] }, QUARTER_TURN)).toBeNull()
  })
})
