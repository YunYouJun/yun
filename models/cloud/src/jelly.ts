import type { Motion, Point } from './motion.ts'

// A central compression with a compensating ring, then an outgoing wave.
// Radius is measured in rest space, so turning, breathing and dragging
// cannot move the source of a ripple to a different spot on the surface.
export function ripple(radius: number, age: number, bounce: number) {
  const press = Math.sin(23 * age) * Math.exp(-(10 - 4 * bounce) * age)
  const d = radius * radius / 0.38
  const wave = (radius - age * 5.5) / 0.36
  const wake = Math.exp(-wave * wave) * Math.min(1, age * 8) * Math.exp(-age * 4)
  return (0.42 + 0.39 * bounce) * ((d - 1) * Math.exp(-d) * press + 0.32 * wake)
}

export function deform(
  position: Float32Array, rest: Float32Array, normal: Float32Array,
  motion: Motion, pull: Point,
) {
  const { impact, grab, point, bounciness } = motion
  const active = impact < 1.1
  for (let i = 0; i < rest.length; i += 3) {
    const x = rest[i], y = rest[i+1], z = rest[i+2]
    const d2 = (x-grab.x)**2 + (y-grab.y)**2 + (z-grab.z)**2
    // The front stretches with the hand while the far side initially lags.
    const weight = 0.14 + 0.86 * Math.exp(-d2 / 2.3)
    let push = 0
    if (active) {
      const r = Math.sqrt((x-point.x)**2 + (y-point.y)**2 + (z-point.z)**2)
      push = ripple(r, impact, bounciness)
    }
    position[i] = x + weight * pull.x + normal[i] * push
    position[i+1] = y + weight * pull.y + normal[i+1] * push
    position[i+2] = z + weight * pull.z + normal[i+2] * push
  }
}
