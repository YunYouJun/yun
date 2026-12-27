import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const bytes = await readFile(new URL('../assets/cloud.glb', import.meta.url))
const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
const body = scene.getObjectByName('Cloud')
const { position, normal } = body.geometry.attributes

test('the shell is welded, closed, consistently oriented and evenly sampled', () => {
  const index = body.geometry.index.array
  const edges = new Set()
  const v = i => new Vector3().fromBufferAttribute(position, i)
  const lengths = []
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = index.subarray(i, i+3)
    for (const [u, w] of [[a, b], [b, c], [c, a]]) {
      assert(!edges.has(u * position.count + w))
      edges.add(u * position.count + w)
      lengths.push(v(u).distanceTo(v(w)))
    }
    const n = v(b).sub(v(a)).cross(v(c).sub(v(a))).normalize()
    assert(n.dot(new Vector3().fromBufferAttribute(normal, a)) > 0.94)
    assert(n.dot(v(a)) > 0, 'outward winding')
  }
  for (const pair of edges) {
    const u = Math.floor(pair / position.count), w = pair % position.count
    assert(edges.has(w * position.count + u))
  }
  assert.equal(position.count - edges.size/2 + index.length/3, 2)
  lengths.sort((a, b) => a - b)
  assert(lengths.at(-1) / lengths[0] < 3)
  assert(lengths[Math.floor(lengths.length * 0.95)] / lengths[Math.floor(lengths.length * 0.05)] < 2)
})

test('projection follows the SVG arcs and baseline, including the rounded shoulders', () => {
  // Compare the projected envelope in each radial direction to the SVG union.
  for (let deg = 0; deg < 360; deg++) {
    const dx = Math.cos(deg*Math.PI/180), dy = Math.sin(deg*Math.PI/180)
    let projected = 0
    for (let i = 0; i < position.count; i++)
      projected = Math.max(projected, (dx*position.getX(i) + dy*position.getY(i)) * 10)
    const expected = Math.max(0.113044*dy + 17.182609, Math.abs(dx)*14.921739 - 6.217391*dy + 11.078261)
    assert(Math.abs(projected - expected) < 0.035, `hull at ${deg} degrees`)
  }
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)*10, y = position.getY(i)*10
    if (Math.abs(position.getZ(i)) > 0.05) continue
    const distance = Math.min(Math.hypot(x, y-0.113044) - 17.182609,
      Math.hypot(Math.max(0, Math.abs(x)-14.921739), y+6.217391) - 11.078261)
    assert(Math.abs(distance) <= 0.28)
  }
})

test('portable GLB has only the five intended meshes, on-brand eyes and feathered blush', () => {
  assert(bytes.length < 500_000)
  assert.deepEqual(scene.children.map(o => o.name).sort(), ['Blush_left', 'Blush_right', 'Cloud', 'Eye_left', 'Eye_right'])
  assert.equal(body.material.color.getHexString(), 'ffffff')
  for (const side of ['left', 'right']) {
    const eye = scene.getObjectByName('Eye_' + side)
    assert.equal(eye.material.color.getHexString(), '1d8cf8')
    const bounds = eye.geometry.boundingBox
    const center = bounds.getCenter(new Vector3())
    const size = bounds.getSize(new Vector3())
    assert(Math.abs(center.x - (side === 'left' ? -0.533 : 0.533)) < 0.001)
    assert(Math.abs(center.y + 0.26) < 0.001)
    assert(Math.abs(size.x - 0.39) < 0.001 && Math.abs(size.y - 0.936) < 0.001)
    const pad = scene.getObjectByName('Blush_' + side)
    assert(pad.material.transparent && pad.material.opacity < 0.001)
    const { color } = pad.geometry.attributes
    const alpha = Array.from({ length: color.count }, (_, i) => color.getW(i))
    assert.equal(Math.min(...alpha), 0)
    assert.equal(Math.max(...alpha), 1)
    assert(new Set(alpha).size >= 6)
  }
})
