import assert from 'node:assert/strict'
import test from 'node:test'
import { Motion, Spring } from '../src/motion.ts'
import { deform, ripple } from '../src/jelly.ts'
import expressions from '../src/expressions.json' with { type: 'json' }

const near = (a, b, epsilon = 1e-6) => assert(Math.abs(a - b) <= epsilon, `${a} ≈ ${b}`)
function advance(motion, seconds) {
  const steps = Math.ceil(seconds * 120)
  let state
  for (let i = 0; i < steps; i++) state = motion.step(seconds / steps)
  return state
}

test('spring is frame-rate independent and converges after overshooting', () => {
  const spring = new Spring()
  const single = spring.step(1, 0.2, 16, 4)
  assert(single > 1.35)
  spring.reset()
  for (let i = 0; i < 24; i++) spring.step(1, 1/120, 16, 4)
  near(spring.value, single, 1e-12)
  near(spring.step(1, 6, 16, 4), 1)
})

test('all eight poses converge to the shared Blender strokes and blink independently of gaze', () => {
  for (const [name, pose] of Object.entries(expressions)) {
    const motion = new Motion()
    motion.setExpression(name)
    const state = advance(motion, 1)
    for (const key of ['left', 'right']) {
      state[key].forEach((value, i) => near(value, pose[key][i], 0.001))
    }
    near(state.blush, pose.blush, 0.001)
    motion.look(1, 1)
    motion.playAction('blink')
    const blink = advance(motion, 0.08)
    near(blink.left[1], 0.68)
    near(blink.right[1], 0.68)
    const open = advance(motion, 0.32)
    near(open.left[1], pose.left[1])
    assert(open.gazeX > state.gazeX + 1 && open.gazeY > state.gazeY + 1)
  }
  const motion = new Motion()
  motion.setExpression('error')
  assert.equal(motion.expression, 'worry')
})

test('a poke compresses, rebounds, blinks, and conserves global volume', () => {
  const motion = new Motion()
  motion.poke()
  const impact = advance(motion, 0.08)
  assert(impact.height < 0.8 && impact.width > 1.1 && impact.blush > 0.5)
  assert(impact.left[1] < 0.7)
  const rebound = advance(motion, 0.16)
  assert(rebound.height > 1.1)
  for (const state of [impact, rebound]) near(state.width**2 * state.height, 1, 1e-12)
  near(advance(motion, 1.4).height, 1, 0.02)
})

test('localized indentation moves along the normal and the wave travels away', () => {
  const motion = new Motion()
  motion.poke({ x: 1, y: 0, z: 0 })
  advance(motion, 0.07)
  const rest = new Float32Array([1, 0, 0, -1, 0, 0])
  const position = new Float32Array(6)
  deform(position, rest, rest, motion, {x: 0, y: 0, z: 0})
  assert(position[0] < 0.65)
  near(position[3], -1, 0.001)
  assert(ripple(1.65, 0.3, 1) > ripple(1.65, 0.06, 1) + 0.03)
  near(ripple(0, 1.1, 1), 0, 0.002)
})

test('grab is bounded, overshoots on release, and decays with the Q slider', () => {
  const peaks = []
  for (const b of [-1, 2]) {
    const motion = new Motion()
    motion.setBounciness(b)
    assert.equal(motion.bounciness, b < 0 ? 0 : 1)
    motion.hold({ x: 2, y: 0, z: 0.5 })
    motion.drag(50, 8)
    const held = advance(motion, 0.4)
    assert(held.pullX > 1.5 && Math.hypot(held.pullX, held.pullY) < 1.67)
    motion.release()
    const bounced = advance(motion, 0.215)
    assert(bounced.pullX < 0)
    peaks.push(-bounced.pullX)
    near(advance(motion, 2.8).pullX, 0, 0.001)
  }
  assert(peaks[1] > peaks[0] * 3)
})

test('petting accumulates from successive strokes and fades back to the selected pose', () => {
  const motion = new Motion()
  motion.setExpression('surprised')
  for (let i = 0; i < 20; i++) {
    motion.stroke(0.12)
    motion.step(1/60)
  }
  const pet = advance(motion, 0.15)
  assert(pet.blush > 0.8 && pet.left[3] > 1)
  const calm = advance(motion, 2.4)
  near(calm.blush, expressions.surprised.blush)
})

test('hop loads and lands, spin completes one turn, nod and shake settle', () => {
  const motion = new Motion()
  motion.playAction('hop')
  assert(advance(motion, 0.09).height < 0.86)
  assert(advance(motion, 0.32).lift > 0.9)
  assert(advance(motion, 0.33).height < 0.85)
  motion.playAction('spin')
  near(advance(motion, 0.51).yaw, Math.PI, 0.01)
  near(advance(motion, 0.51).yaw, 2*Math.PI, 0.08)
  motion.playAction('nod')
  assert(advance(motion, 0.34).pitch > 0.3)
  motion.playAction('shake')
  const one = advance(motion, 0.27)
  const two = advance(motion, 0.16)
  assert(one.yaw < 2*Math.PI - 0.25 && two.yaw > 2*Math.PI + 0.25)
  near(advance(motion, 0.5).pitch, 0, 0.04)
})

test('changing motion preference cancels active physics and keeps expression control', () => {
  const motion = new Motion()
  motion.tug()
  motion.playAction('spin')
  advance(motion, 0.15)
  motion.setReduced(true)
  motion.setExpression('shy')
  motion.look(1, -1)
  motion.poke()
  const still = advance(motion, 1.1)
  assert.equal(still.pullX, 0)
  assert.equal(still.height, 1)
  near(still.gazeX, expressions.shy.gaze[0])
  const later = advance(motion, 5)
  assert.deepEqual(still, later)
})
