// The camera looks down -Z, so screen-right is negative world X.
export function headTarget(dx: number, dy: number, bodyYaw: number) {
  const angle = Math.atan2(Math.sin(bodyYaw), Math.cos(bodyYaw))
  // Don't try to face the camera through the back of the head after a manual spin.
  const weight = Math.min(1, Math.max(0, (1.45 - Math.abs(angle)) / 0.65))
  return {
    yaw: weight * Math.max(-0.67, Math.min(0.67, -0.62 * Math.tanh(dx / 135) - angle)),
    pitch: weight * (0.235 * Math.tanh(dy / 125) - 0.06),
  }
}
