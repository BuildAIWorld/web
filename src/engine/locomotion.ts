import { SIDE, type Parcel } from '../app/sceneParcel.js'
const ease = (t: number) => t * t * (3 - 2 * t)
const clamp = (k: number) => Math.max(0, Math.min(1, k))

// Distances to revealed land only. Sampling the nearest rectangle also
// handles diagonal corners and is invariant to a change of parcel origin.
export function immersion(plots: Parcel[], x: number, z: number, frozen: boolean) {
  if (frozen) return 0
  let bank = SIDE
  for (const p of plots) {
    if (p.elevation <= 0) continue
    const u = Math.max(0, Math.abs(p.dx - x) - SIDE / 2)
    const v = Math.max(0, Math.abs(p.dz - z) - SIDE / 2)
    bank = Math.min(bank, Math.hypot(u, v))
  }
  const f = clamp((bank - 0.23) / 2.12)
  return ease(f)
}

export function locomotion(stride: (running: boolean) => number) {
  let phase = 0,
    moving = 0,
    shift = 0,
    timer = -1,
    height = 0,
    landing = -1,
    depth = 0
  const launch = 0.085,
    flight = 0.56,
    recovery = 0.16
  function reset() {
    phase = moving = shift = depth = 0
    timer = landing = -1
  }
  function jump(floor: number, water: number) {
    if (timer >= 0 || landing >= 0 || depth > 0.38 || water > 0.38) return false
    timer = 0
    height = floor
    return true
  }
  // Use the same blend for requested speed, travelled distance per cycle
  // and pose. Changing gear mid-stride must never restart the phase.
  function speed(dt: number, running: boolean) {
    shift = clamp(shift + ((running ? 1 : -1) * dt) / 0.23)
    return 2 + (4.2 - 2) * ease(shift)
  }
  function advance(dt: number, distance: number, floor: number, water: number) {
    const runWeight = ease(shift)
    const wasActive = timer >= 0 || landing >= 0 || moving > 0 || depth !== water
    moving = clamp(moving + (distance > 0.0001 ? dt / 0.16 : -dt / 0.2))
    if (distance > 0.0001) {
      const cycle = stride(false) * (1 - runWeight) + stride(true) * runWeight
      // One complete arm stroke spans two phase cycles.
      const period = cycle * (1 - depth) + (1.58 + 0.55 * runWeight) * depth
      phase = (phase + (2 * Math.PI * distance) / period) % (4 * Math.PI)
    }
    let air = 0,
      rise = 0,
      crouch = 0
    if (timer >= 0) {
      timer += dt
      const t = timer - launch
      if (t < 0) {
        height = floor
        crouch = Math.sin((Math.PI * timer) / launch)
      } else {
        // Integrate in world height, so jumping across a bank or onto a
        // slope lands on the actual surface instead of following its shape.
        const y = height + 11 * t * (flight - t)
        rise = Math.max(0, y - floor)
        air = clamp(t / flight)
        if (t >= flight / 2 && y <= floor) {
          timer = -1
          landing = 0
          air = 0
        }
      }
    }
    if (landing >= 0) {
      landing += dt
      if (landing >= recovery) landing = -1
      else crouch = Math.sin((Math.PI * landing) / recovery)
    }
    const goal = rise > 0.001 ? 0 : water
    depth += Math.sign(goal - depth) * Math.min(Math.abs(goal - depth), dt * 5.8)
    const swim = clamp((depth - 0.38) / 0.62)
    return {
      phase,
      moving: ease(moving),
      runWeight,
      rise,
      air,
      crouch,
      water: depth,
      swim,
      active: wasActive || moving > 0,
    }
  }
  return { speed, jump, advance, reset }
}
