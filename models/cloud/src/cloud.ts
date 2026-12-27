import type { Action, Expression, Point } from './motion.ts'
import type { Theme } from './surface.ts'
import {
  Box3, BufferAttribute, DynamicDrawUsage, Mesh, OrthographicCamera, Raycaster,
  Quaternion, Scene, Sphere, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { deform } from './jelly.ts'
import { clamp, Motion } from './motion.ts'
import { createShadow, createSurface, themes } from './surface.ts'

export type { Action, Expression, Theme }

export interface CloudOptions {
  url?: string
  theme?: Theme
  expression?: Expression
  bounciness?: number
}

async function loadBody(url: string) {
  const { scene } = await new GLTFLoader().loadAsync(url)
  const body = scene.getObjectByName('Cloud')
  if (!(body instanceof Mesh)) throw new Error('Missing Cloud mesh')
  // Generic viewers get the inlaid face. Here we skin the face directly
  // onto the deforming body, so we only need to retain one mesh.
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return
    if (node !== body) node.geometry.dispose()
    node.material.dispose()
  })
  return body.geometry
}

/** Mount into an element with a nonzero width and height. */
export async function createCloud(host: HTMLElement, options: CloudOptions = {}) {
  const geometry = await loadBody(options.url ?? new URL('../assets/cloud.glb', import.meta.url).href)
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  const canvas = renderer.domElement
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%', touchAction: 'none' })
  host.append(canvas)

  const scene = new Scene()
  const camera = new OrthographicCamera(-4, 4, 4, -4, 0.1, 30)
  camera.position.z = 10
  const { material, uniforms } = createSurface()
  const body = new Mesh(geometry, material)
  const shadow = createShadow()
  scene.add(body, shadow)
  const rest = geometry.getAttribute('position') as BufferAttribute
  const normals = geometry.getAttribute('normal') as BufferAttribute
  const position = rest.clone().setUsage(DynamicDrawUsage)
  const surfaceNormal = normals.clone().setUsage(DynamicDrawUsage)
  geometry.setAttribute('rest', rest)
  geometry.setAttribute('position', position)
  geometry.setAttribute('normal', surfaceNormal)
  // Conservative bounds include the longest allowed grab and ripple.
  geometry.boundingSphere = new Sphere(new Vector3(), 5)
  geometry.boundingBox = null

  const media = matchMedia('(prefers-reduced-motion: reduce)')
  const events = new AbortController()
  const { signal } = events
  let motion = new Motion()
  motion.setReduced(media.matches)
  motion.setExpression(options.expression ?? 'idle')
  motion.setBounciness(options.bounciness ?? 0.75)
  let preview = false
  let deformed = false
  let frame = 0
  let last = 0
  let dirty = true

  function resize() {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(w, h, false)
    const unit = preview ? Math.min(w, h) / 7.22 : Math.min(w / 7.1, h / 7.76)
    camera.left = -w / unit / 2
    camera.right = -camera.left
    camera.top = h / unit * (preview ? 0.5 : 0.45)
    camera.bottom = camera.top - h / unit
    camera.updateProjectionMatrix()
    dirty = true
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()

  function setTheme(theme: Theme) {
    uniforms.bodyInk.value.set(themes[theme].body)
    uniforms.eyeInk.value.set(themes[theme].eye)
    uniforms.pink.value.set(themes[theme].blush)
    dirty = true
  }
  setTheme(options.theme ?? 'bot')

  const ray = new Raycaster()
  const pointer = new Vector2()
  function hit(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    pointer.set(2 * (e.clientX - rect.left) / rect.width - 1, 1 - 2 * (e.clientY - rect.top) / rect.height)
    ray.setFromCamera(pointer, camera)
    const pick = ray.intersectObject(body, false)[0]
    if (!pick?.face || !pick.barycoord) return
    const { a, b, c } = pick.face
    const { x, y, z } = pick.barycoord
    return new Vector3().fromBufferAttribute(rest, a).multiplyScalar(x)
      .addScaledVector(new Vector3().fromBufferAttribute(rest, b), y)
      .addScaledVector(new Vector3().fromBufferAttribute(rest, c), z)
  }

  function petZone(point: Point) {
    return point.y > 0.42 || (point.y < -0.48 && Math.abs(point.x) > 0.68)
  }

  let hand: { id: number, x: number, y: number, lastX: number } | undefined
  let hover: PointerEvent | undefined
  let previous: Point | undefined
  function pet() {
    if (!hover) return
    const here = hit(hover)
    canvas.style.cursor = here ? 'grab' : ''
    if (here && previous && petZone(here)) {
      const distance = Math.hypot(here.x - previous.x, here.y - previous.y)
      motion.stroke(Math.min(0.32, distance))
      dirty = true
    }
    previous = here
    hover = undefined
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (hand || e.button !== 0) return
    const point = hit(e)
    if (!point) return
    hover = previous = undefined
    hand = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX }
    canvas.setPointerCapture(e.pointerId)
    canvas.style.cursor = 'grabbing'
    motion.hold(point)
    dirty = true
  }, { signal })
  window.addEventListener('pointermove', (e) => {
    if (hand && hand.id !== e.pointerId) return
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left, y = e.clientY - rect.top
    if (!rect.width || !rect.height) return
    motion.look(x / rect.width * 2 - 1, 1 - y / rect.height * 2)
    if (hand) {
      const units = (camera.right - camera.left) / rect.width
      const dy = (hand.y - e.clientY) * units
      motion.drag((e.clientX - hand.x) * units, dy)
      // Fingers cannot hover. A light horizontal rub on a cheek or crown
      // pets it while the grab is active. A single swipe is still a tug.
      if (e.pointerType === 'touch' && petZone(motion.grab) && Math.abs(dy) < 0.38) {
        motion.stroke(Math.min(0.22, Math.abs(e.clientX - hand.lastX) * units))
        dirty = true
      }
      hand.lastX = e.clientX
    }
    else if (e.target === canvas && e.pointerType !== 'touch') {
      hover = e
    }
    else {
      hover = previous = undefined
    }
  }, { signal, passive: true })

  function release(e?: PointerEvent) {
    if (!hand || (e && hand.id !== e.pointerId)) return
    if (canvas.hasPointerCapture(hand.id)) canvas.releasePointerCapture(hand.id)
    hand = undefined
    canvas.style.cursor = ''
    motion.release()
  }
  canvas.addEventListener('pointerup', release, { signal })
  canvas.addEventListener('pointercancel', release, { signal })
  canvas.addEventListener('lostpointercapture', release, { signal })
  window.addEventListener('blur', () => release(), { signal })
  media.addEventListener('change', () => {
    motion.setReduced(media.matches)
    dirty = true
  }, { signal })

  const inverse = new Quaternion()
  const pull = new Vector3()
  const bounds = new Box3()
  const vertex = new Vector3()

  // A drag can extend past the original silhouette. Keep the edges in frame
  // even at maximum pull, without changing framing for ordinary gestures.
  function fitPull() {
    body.updateMatrix()
    bounds.makeEmpty()
    for (let i = 0; i < position.count; i++)
      bounds.expandByPoint(vertex.fromBufferAttribute(position, i).applyMatrix4(body.matrix))
    const { min, max } = bounds
    const margin = 0.12
    const fit = Math.min(1, (camera.right - camera.left - 2 * margin) / (max.x - min.x),
      (camera.top - camera.bottom - 2 * margin) / (max.y - min.y))
    body.scale.multiplyScalar(fit)
    body.position.multiplyScalar(fit)
    body.position.x += clamp(0, camera.left + margin - min.x * fit, camera.right - margin - max.x * fit)
    body.position.y += clamp(0, camera.bottom + margin - min.y * fit, camera.top - margin - max.y * fit)
  }

  function draw(dt: number) {
    const state = motion.step(dt)
    body.rotation.set(state.pitch, state.yaw, state.roll, 'YXZ')
    const moving = motion.impact < 1.1 || Math.abs(state.pullX) + Math.abs(state.pullY) > 0.0001
    if (moving || deformed) {
      if (moving) {
        // Resolve the screen-space spring in the current local frame so
        // a drag still goes right when the mascot turns its back.
        pull.set(state.pullX, state.pullY, 0).clampLength(0, 1.75)
          .applyQuaternion(inverse.copy(body.quaternion).invert())
        deform(position.array as Float32Array, rest.array as Float32Array, normals.array as Float32Array, motion, pull)
        geometry.computeVertexNormals()
      }
      else {
        position.copyArray(rest.array)
        surfaceNormal.copyArray(normals.array)
        surfaceNormal.needsUpdate = true
      }
      position.needsUpdate = true
      deformed = moving
    }
    uniforms.leftEye.value.fromArray(state.left)
    uniforms.rightEye.value.fromArray(state.right)
    uniforms.gaze.value.set(state.gazeX, state.gazeY)
    uniforms.rose.value = state.blush
    body.position.set(state.x, state.lift, 0)
    body.scale.set(state.width, state.height, state.width)
    if (moving || state.lift > 0.8) fitPull()
    shadow.visible = !preview
    shadow.scale.set(state.width * (1 - state.lift * 0.1), 1, 1)
    shadow.position.x = body.position.x + state.pullX * 0.23
    shadow.material.uniforms.opacity.value = 0.34 - state.lift * 0.2
    renderer.render(scene, camera)
    dirty = motion.reduced && motion.reacting
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    pet()
    if (dirty || !motion.reduced) draw(last ? Math.min((now - last) / 1000, 0.06) : 0)
    last = now
  }
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame)
    last = 0
    if (document.hidden) release()
    else frame = requestAnimationFrame(tick)
  }, { signal })
  draw(0)
  frame = requestAnimationFrame(tick)

  return {
    setTheme,
    setExpression(name: Expression) {
      motion.setExpression(name)
      dirty = true
    },
    playAction(name: Action) {
      motion.playAction(name)
      dirty = true
    },
    setBounciness(value: number) { motion.setBounciness(value) },
    setIconPreview(enabled: boolean) { preview = enabled; resize() },
    poke(point?: Point) { motion.poke(point); dirty = true },
    pet() { motion.stroke(1.2); dirty = true },
    tug() { motion.tug(); dirty = true },
    reset() {
      release()
      motion = new Motion()
      motion.setReduced(media.matches)
      hover = previous = undefined
      setTheme('bot')
    },
    destroy() {
      if (signal.aborted) return
      release()
      events.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
      canvas.remove()
      for (const resource of [geometry, material, shadow.geometry, shadow.material, renderer])
        resource.dispose()
    },
  }
}
