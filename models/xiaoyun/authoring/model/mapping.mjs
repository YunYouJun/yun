import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
const out=process.argv[2]
const glb=readFileSync(resolve(out,'Yun-Q5.2.glb'))
const scene=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString())
const spec=JSON.parse(readFileSync(resolve(out,'rig.json'),'utf8'))
const find=name=>scene.nodes.findIndex(n=>n.name===name)
const human=['hips','spine','chest','upperChest','neck','head']
for(const side of ['left','right']){
  for(const part of ['Shoulder','UpperArm','LowerArm','Hand','UpperLeg','LowerLeg','Foot','Toes'])
    human.push(side+part)
  for(const finger of ['Thumb','Index','Middle','Ring','Little']){
    for(const segment of finger==='Thumb'?['Metacarpal','Proximal','Distal']:['Proximal','Intermediate','Distal'])
      human.push(side+finger+segment)
  }
}
assert.equal(human.length,52)
const refs={}
for(const name of human){
  const node=find(name)
  assert(scene.skins[0].joints.includes(node))
  assert(scene.nodes[find(spec.bones[name])].children.includes(node))
  assert(!scene.nodes[node].scale || scene.nodes[node].scale.every(x=>x>0))
  refs[name]={node}
}
for(const name of spec.humanoidRequired)assert(name in refs)
const socket=scene.nodes[find('clipSocket')]
for(const key of ['Home','Star','Original']){
  const i=find('Clip_'+key)
  assert(socket.children.includes(i))
  assert(scene.nodes[i].scale.every(x=>x>0&&x<.0001))
}
const face=scene.meshes[scene.nodes[find('Expression')].mesh]
assert.deepEqual(face.extras.targetNames,spec.morphs)
assert(face.weights.every(x=>x===0))
for(const sampler of scene.animations[0].samplers){
  const a=scene.accessors[sampler.input]
  assert(a.min[0]===0&&a.max[0]===4)
}
writeFileSync(resolve(out,'humanoid-map.json'),JSON.stringify({
  description:'Bone names and node indices for this GLB only. A pose. Rebuild mapping after export.',
  sha256:createHash('sha256').update(glb).digest('hex'),
  humanBones:refs,accessorySocket:find('clipSocket'),faceNode:find('Expression'),morphs:spec.morphs,
},null,2))
console.log('52 human bone bindings checked, 15 morphs, 3 clips and a 4 s action.')
