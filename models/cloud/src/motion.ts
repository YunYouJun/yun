import poses from './expressions.json' with { type: 'json' }

export type Expression = keyof typeof poses | 'error'
export type Action = 'hop' | 'spin' | 'nod' | 'shake' | 'blink'
export type Point = { x: number, y: number, z: number }
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const { sin, cos, exp, PI } = Math
const rad = PI / 180

/** Exact solution for a target held constant over dt. Frequencies are in rad/s. */
export class Spring {
  value = 0
  velocity = 0

  step(target: number, dt: number, frequency: number, decay: number) {
    const x = this.value - target
    const w = Math.sqrt(frequency ** 2 - decay ** 2)
    const envelope = exp(-decay * dt)
    const c = cos(w * dt)
    const s = sin(w * dt) / w
    this.value = target + envelope * (x * c + (this.velocity + decay * x) * s)
    this.velocity = envelope * (this.velocity * c - (frequency ** 2 * x + decay * this.velocity) * s)
    return this.value
  }

  reset() {
    this.velocity = this.value = 0
  }
}

// Each eye is a rounded stroke [half arc length, radius, angle in degrees,
// half sweep in radians]. Contract through a dot when changing orientation.
function blendEye(a: number[], b: number[], t: number) {
  const cross = clamp(Math.abs(a[2] - b[2]) / 90) ** 2
  const shape = a.map((v, i) => mix(v, b[i], t))
  shape[0] *= 1 - 3.8 * t * (1 - t) * cross
  return shape
}

const closed = [2.5, 0.68, 0, -0.12]
const smooth = (t: number) => t * t * (3 - 2 * t)
const pulse = (t: number) => sin(PI * clamp(t)) ** 2
const home = { x: 0, y: 0, z: 1.6 }

export class Motion {
  expression: keyof typeof poses = 'idle'
  bounciness = 0.75
  reduced = false
  point = home
  impact = Infinity
  grab = home
  pullX = new Spring()
  pullY = new Spring()
  squash = new Spring()
  private yaw = new Spring()
  private pitch = new Spring()
  private roll = new Spring()
  private gazeX = new Spring()
  private gazeY = new Spring()
  private aimX = 0
  private aimY = 0
  private lastMove = -Infinity
  private dx = 0
  private dy = 0
  private held = false
  private autoRelease = Infinity
  private time = 0
  private breathPhase = 0
  private blink = Infinity
  private nextBlink = 3.8
  private pet = 0
  private rub = 0
  private reaction = 0
  private pose = structuredClone(poses.idle)
  private from = structuredClone(poses.idle)
  private transition = 1
  private sleep = 0
  private joy = 0
  private worry = 0
  private actions = { hop: Infinity, spin: Infinity, nod: Infinity, shake: Infinity }

  setExpression(name: Expression) {
    this.from = structuredClone(this.pose)
    this.transition = 0
    this.expression = name === 'error' ? 'worry' : name
    if (this.reduced) return
    if (name === 'surprised') this.squash.velocity = 6.5
    if (name === 'happy') this.actions.hop = 0
  }

  playAction(name: Action) {
    if (name === 'blink' || this.reduced) this.blink = 0
    else this.actions[name] = 0
  }

  setBounciness(value: number) {
    if (Number.isFinite(value)) this.bounciness = clamp(value)
  }

  look(x: number, y: number) {
    this.aimX = clamp(x, -1, 1)
    this.aimY = clamp(y, -1, 1)
    this.lastMove = this.time
  }

  poke(point: Point = home) {
    this.blink = 0
    this.reaction = 1
    if (this.reduced) return
    this.point = point
    this.impact = 0
    this.squash.velocity = -5.2 - 3.6 * this.bounciness
    this.roll.velocity += clamp(-point.x * 0.9, -1.6, 1.6)
  }

  tug() {
    this.hold({ x: 2, y: 0, z: 0.82 })
    this.drag(1.7, 0.88)
    this.autoRelease = this.time + 0.36
  }

  hold(point: Point) {
    this.autoRelease = Infinity
    this.grab = point
    this.held = true
    this.poke(point)
  }

  drag(x: number, y: number) {
    if (this.reduced || !this.held) return
    const length = Math.hypot(x, y)
    const gain = 1.65 * Math.tanh(length / 1.65) / (length || 1)
    this.dx = x * gain
    this.dy = y * gain
  }

  release() {
    this.autoRelease = Infinity
    this.held = false
    this.dx = this.dy = 0
  }

  stroke(distance: number) {
    this.rub = clamp(this.rub + distance * 0.85)
  }

  setReduced(value: boolean) {
    this.reduced = value
    if (!value) return
    this.release()
    this.impact = this.blink = Infinity
    for (const spring of [this.pullX, this.pullY, this.squash, this.pitch, this.yaw, this.roll, this.gazeX, this.gazeY])
      spring.reset()
    this.actions = { hop: Infinity, spin: Infinity, nod: Infinity, shake: Infinity }
    this.pet = this.rub = this.reaction = 0
  }

  get reacting() {
    return this.blink < 0.2 || this.reaction > 0.001 || this.pet > 0.001 || this.rub > 0
  }

  step(dt: number) {
    const b = this.bounciness
    const decay = 10.8 - b * 7.5
    const live = this.reduced ? 0 : 1
    const t = this.time += dt
    if (t >= this.autoRelease) this.release()
    this.blink += dt
    this.impact += dt
    if (t >= this.nextBlink && live && !this.held) {
      this.blink = 0
      this.nextBlink = t + 2.7 + Math.random() * 3.6
    }
    const blink = smooth(clamp(Math.min(this.blink / 0.065, (0.192 - this.blink) / 0.097)))
    this.rub = Math.max(0, this.rub - dt * 0.88)
    this.pet = mix(this.pet, this.rub > 0.28 ? 1 : 0, 1 - exp(-dt * (this.rub > 0.28 ? 13 : 4)))
    this.reaction *= exp(-dt * 3.3)
    const happy = this.pet
    const { pose, expression } = this
    const target = poses[expression]
    this.transition = this.reduced ? 1 : clamp(this.transition + dt / 0.265)
    const ease = smooth(this.transition)
    pose.left = blendEye(this.from.left, target.left, ease)
    pose.right = blendEye(this.from.right, target.right, ease)
    for (const key of ['tilt', 'gaze'] as const)
      pose[key] = this.from[key].map((v, i) => mix(v, target[key][i], ease))
    pose.blush = mix(this.from.blush, target.blush, ease)
    const fade = 1 - exp(-dt * 12)
    this.sleep = mix(this.sleep, Number(expression === 'sleepy'), fade)
    this.worry = mix(this.worry, Number(expression === 'worry'), fade)
    this.joy = mix(this.joy, Number(expression === 'happy'), fade)

    const aim = live * clamp((3.2 - (t - this.lastMove)) / 1.2)
    this.breathPhase += dt * (expression === 'thinking' || expression === 'sleepy' ? 1.5 : 2.35)
    const breath = sin(this.breathPhase) * live
    const sway = this.sleep * sin(1.35 * t) * live
    const flutter = this.worry * sin(40 * t) * live
    const joy = this.joy * pulse(t * 0.88 % 1) * live
    const drift = (1 - aim) * live * smooth(clamp(t - 1.2))
    const ax = this.aimX * aim + drift * sin(t * 1.33) * sin(t * 0.73) * 0.22
    const ay = this.aimY * aim + drift * sin(t * 1.59) * 0.12
    const pullX = this.pullX.step(this.dx, dt, this.held ? 31 : 16, this.held ? 22 : decay)
    const pullY = this.pullY.step(this.dy, dt, this.held ? 31 : 16, this.held ? 22 : decay)
    const wiggle = happy * sin(t * 17) * live
    const yaw = this.yaw.step(ax * 0.28, dt, 13, 9)
    const pitch = this.pitch.step(-ay * 0.17, dt, 13, 9)
    const roll = this.roll.step(-ax * 0.072 - pullX * 0.11, dt, 12, 7)
    const eyeX = this.gazeX.step(ax * 1.85, dt, 21, 15)
    const eyeY = this.gazeY.step(ay * 1.5, dt, 21, 15)

    const a = this.actions
    const hop = a.hop += dt
    const spin = clamp((a.spin += dt) / 1.02)
    const nod = clamp((a.nod += dt) / 0.68)
    const shake = clamp((a.shake += dt) / 0.7)
    const air = clamp((hop - 0.155) / 0.52)
    const landing = hop < 2.675 ? Math.max(0, hop - 0.675) : 0
    const jump = 4 * air * (1 - air)
    const load = -0.2 * pulse(hop / 0.18) + 0.16 * pulse((hop - 0.115) / 0.21)
      - (0.2 + b * 0.12) * sin(landing * 22) * exp(-landing * (decay + 1))
    const squish = this.squash.step(0, dt, 19, decay)
    const stretch = clamp(squish + load + breath * 0.016 + wiggle * 0.024 + joy * 0.04
      + 0.06 * sin(spin * 4 * PI) * pulse(spin) - 0.075 * pulse(nod) + 0.038 * Math.abs(pullY), -0.44, 0.34)
    const height = exp(stretch)
    // Match the volume of the resting ellipsoid during global squash.
    const width = 1 / Math.sqrt(height)
    const lift = breath * 0.077 + jump * 0.84 + pulse(spin) * 0.33 + joy * 0.155
      + (height - 1) * 0.98 - 0.09 * sway - pose.tilt[1] * 0.012
    const eye = (key: 'left' | 'right') => {
      const shape = blendEye(pose[key], poses.happy[key], happy)
      return blendEye(shape, closed, blink)
    }
    return {
      left: eye('left'), right: eye('right'),
      blush: Math.max(pose.blush, happy * 0.9, this.reaction * 0.72),
      gazeX: pose.gaze[0] + eyeX, gazeY: pose.gaze[1] + eyeY,
      yaw: pose.tilt[0]*rad + yaw + smooth(spin) * 2*PI + 0.43 * pulse(shake) * sin(shake * PI * 4),
      pitch: pose.tilt[1]*rad + pitch + 0.37 * pulse(nod) - 0.13 * pulse((nod - 0.55) / 0.45) + 0.065 * sway,
      roll: pose.tilt[2]*rad + roll + 0.035 * wiggle + 0.08 * sway + 0.013 * flutter + 0.072 * pulse(spin),
      x: 0.018 * flutter + 0.07 * ax, lift, width, height,
      pullX, pullY,
    }
  }
}
