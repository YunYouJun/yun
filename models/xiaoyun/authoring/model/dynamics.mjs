// Call restore before updating the animation mixer, then step after the pose.
// Angles are measured in head space. No simulation state is written into clips.
export function hairDynamics(T, model) {
  const head = model.getObjectByName('head')
  const current = new T.Quaternion(), previous = current.clone(), delta = current.clone()
  const bones = [
    ['hairBackEnd', 14, .27, .065], ['leftFanEnd', 16, .32, .075],
    ['rightFanEnd', 17, .32, .075], ['ahoge', 22, .55, .15],
  ].map(([name, frequency, gain, limit]) => ({
    bone: model.getObjectByName(name), frequency, gain, limit,
    pose: current.clone(), angle: new T.Vector3(), velocity: new T.Vector3(),
  }))
  const axis = new T.Vector3(), rotation = current.clone(), parent = current.clone()
  let ready = false, applied = false
  function restore() {
    if (applied) for (const item of bones) item.bone.quaternion.copy(item.pose)
    applied = false
  }
  function reset() {
    restore()
    ready = false
    for (const item of bones) {
      item.angle.setScalar(0)
      item.velocity.setScalar(0)
    }
  }
  function step(dt) {
    if (applied) restore()
    if (!(dt > 0 && dt <= .125)) return reset()
    head.getWorldQuaternion(current)
    if (!ready) {
      previous.copy(current)
      ready = true
      return
    }
    delta.copy(previous).invert().multiply(current)
    previous.copy(current)
    axis.set(delta.x, 0, delta.z).multiplyScalar(delta.w < 0 ? 2 : -2).clampLength(0, .35)
    const steps = Math.ceil(dt * 120), h = dt / steps
    for (const {bone, pose, frequency:w, gain, limit, angle, velocity} of bones) {
      pose.copy(bone.quaternion)
      velocity.addScaledVector(axis, gain*w)
      for (let i=0; i<steps; ++i) {
        velocity.addScaledVector(angle, -w*w*h).multiplyScalar(Math.exp(-1.52*w*h))
        angle.addScaledVector(velocity,h).clampLength(0,limit)
      }
      bone.parent.getWorldQuaternion(parent).invert().multiply(current)
      rotation.setFromEuler(new T.Euler(angle.x,0,angle.z))
      delta.copy(parent).invert()
      bone.quaternion.premultiply(parent.multiply(rotation).multiply(delta))
    }
    applied = true
  }
  return { restore, step, reset }
}
