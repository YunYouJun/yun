// Compress without quantizing. Check decoded geometry, weights and animation data.
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMaterialsUnlit } from '@gltf-transform/extensions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const [input, output, home] = process.argv.slice(2)
const { GLTFLoader } = await import(resolve(home,'node_modules/three/examples/jsm/loaders/GLTFLoader.js'))
const { MeshoptDecoder: browser } = await import(resolve(home,'node_modules/three/examples/jsm/libs/meshopt_decoder.module.js'))
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,browser.ready])
const io = new NodeIO().registerExtensions([KHRMaterialsUnlit,EXTMeshoptCompression])
  .registerDependencies({'meshopt.encoder':MeshoptEncoder, 'meshopt.decoder':MeshoptDecoder})
const doc = await io.read(input)
doc.createExtension(EXTMeshoptCompression).setRequired(true)
const bytes = await io.writeBinary(doc)
const load = data => new GLTFLoader().setMeshoptDecoder(browser).parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
const raw = readFileSync(input)
const [original, result] = await Promise.all([load(raw),load(bytes)])
let triangles=0, meshes=0
original.scene.traverse(o=>{
  const other=result.scene.getObjectByName(o.name)
  if(!o.isMesh)return
  meshes++
  const a=o.geometry,b=other.geometry
  const compare=(x,y)=>{
    assert.equal(x.count,y.count)
    for(let i=0;i<x.count;i++)for(let j=0;j<x.itemSize;j++)
      assert.equal(x.getComponent(i,j),y.getComponent(i,j))
  }
  for(const [key,attr] of Object.entries(a.attributes))compare(attr,b.attributes[key])
  for(const [key,attrs] of Object.entries(a.morphAttributes))attrs.forEach((attr,i)=>compare(attr,b.morphAttributes[key][i]))
  if(o.isSkinnedMesh)assert.deepEqual(o.skeleton.bones.map(b=>b.name),other.skeleton.bones.map(b=>b.name))
  if(!a.index){triangles+=a.attributes.position.count/3;return}
  assert.equal(a.index.count,b.index.count)
  triangles+=a.index.count/3
  // The triangle codec may rotate the starting corner but must preserve winding.
  for(let i=0;i<a.index.count;i+=3){
    const x=a.index.array,y=b.index.array
    assert([0,1,2].some(k=>x[i]===y[i+k]&&x[i+1]===y[i+(k+1)%3]&&x[i+2]===y[i+(k+2)%3]))
  }
})
assert.deepEqual(result.animations.map(a=>a.name),['Hello','Backflip'])
for(const [i,clip] of original.animations.entries()){
  const tracks=result.animations[i].tracks
  assert.equal(tracks.length,clip.tracks.length)
  clip.tracks.forEach((track,j)=>{
    assert.equal(track.name,tracks[j].name)
    assert.deepEqual(track.times,tracks[j].times)
    assert.deepEqual(track.values,tracks[j].values)
  })
}
assert(bytes.length<raw.length)
writeFileSync(output,bytes)
console.log(JSON.stringify({triangles,meshes,raw:raw.length,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}))
