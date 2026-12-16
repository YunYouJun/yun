// Bake the body animation used for the film into a second independent GLB action.
import { NodeIO } from '@gltf-transform/core'
import { KHRMaterialsUnlit } from '@gltf-transform/extensions'
import { validateBytes } from 'gltf-validator'
import { readFileSync,writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import {makeJump} from './jump.mjs'
const [out,home,src]=process.argv.slice(2)
const T=await import(resolve(home,'node_modules/three/build/three.module.js'))
const {GLTFLoader}=await import(resolve(home,'node_modules/three/examples/jsm/loaders/GLTFLoader.js'))
const load=async bytes=>new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
const {scene:model}=await load(readFileSync(src))
const rest=new Map()
model.traverse(o=>{if(o.isBone)rest.set(o,o.quaternion.clone())})
const pose=makeJump(T,model,rest)
const io=new NodeIO().registerExtensions([KHRMaterialsUnlit])
const doc=await io.read(src),root=doc.getRoot(),buf=root.listBuffers()[0]
const act=doc.createAnimation('Backflip')
const acc=(type,data)=>doc.createAccessor().setType(type).setArray(new Float32Array(data)).setBuffer(buf)
const frames=97
const time=acc('SCALAR',Array.from({length:frames},(_,i)=>i/30))
const nodes=new Map(root.listNodes().map(n=>[n.getName(),n]))
function attach(name,path,type,data) {
 const sm=doc.createAnimationSampler().setInterpolation('LINEAR').setInput(time).setOutput(acc(type,data))
 act.addSampler(sm).addChannel(doc.createAnimationChannel().setTargetNode(nodes.get(name)).setTargetPath(path).setSampler(sm))
}
const rotations=new Map([...rest.keys()].map(o=>[o.name,[]])),positions=[],weights=[],body=[],face=model.getObjectByName('Expression')
const dict=face.morphTargetDictionary
const prev=new Map(),references=['hips','head','leftFoot','rightLowerLeg','rightHand','ahoge','hairBackEnd']
for(let i=0;i<frames;i++){
 const t=i/30
 pose(t+36)
 const row={rot:{},pos:model.getObjectByName('root').position.toArray(),test:{}}
 positions.push(...row.pos)
 for(const [o,r] of rest){
   let q=o.quaternion.clone().normalize()
   if(prev.get(o)&&prev.get(o).dot(q)<0)q.fromArray(q.toArray().map(x=>-x))
   prev.set(o,q)
   rotations.get(o.name).push(...q.toArray())
   row.rot[o.name]=r.clone().invert().multiply(q).normalize().toArray()
 }
 for(const n of references)row.test[n]=model.getObjectByName(n).getWorldPosition(new T.Vector3()).toArray()
 const pulse=(at,d)=>Math.exp(-(((t-at)/d)**2))
 const shut=Math.max(pulse(2,.235),pulse(2.73,.077))
 const marks={lookUp:.8*pulse(.72,.27),squint:.75*pulse(1.13,.19),blinkLeft:shut,blinkRight:shut,close:.95*pulse(1,.39),browUp:.74*pulse(.63,.27)}
 const morphs=face.morphTargetInfluences.map(()=>0)
 for(const [name,k] of Object.entries(marks))morphs[dict[name]]=k
 weights.push(...morphs)
 row.face=marks
 body.push(row)
}
for(const [name,data] of rotations)attach(name,'rotation','VEC4',data)
attach('root','translation','VEC3',positions)
attach('Expression','weights','SCALAR',weights)
const bytes=await io.writeBinary(doc)
const report=await validateBytes(bytes,{uri:'Yun-Q5.2.glb'})
assert.equal(report.issues.numErrors+report.issues.numWarnings,0,JSON.stringify(report.issues.messages.slice(0,4)))
const final=await load(bytes)
assert.deepEqual(final.animations.map(x=>x.name),['Hello','Backflip'])
const mixer=new T.AnimationMixer(final.scene)
const flip=mixer.clipAction(final.animations[1])
flip.clampWhenFinished=true;flip.setLoop(T.LoopOnce,1).play()
let delta=0,maxGround=0,minAir=Infinity,ax=0,angle=0
let last=new T.Quaternion()
const pt=new T.Vector3()
for(let i=0;i<frames;i++){
 mixer.setTime(i/30)
 final.scene.updateMatrixWorld(true)
 for(const n of references)delta=Math.max(delta,final.scene.getObjectByName(n).getWorldPosition(pt).distanceTo(new T.Vector3(...body[i].test[n])))
 const q=final.scene.getObjectByName('root').quaternion
 angle+=last.angleTo(q)
 ax=Math.max(ax,last.angleTo(q))
 last.copy(q)
 for(const name of ['leftMaryJane','rightMaryJane']){
    const shoe=final.scene.getObjectByName(name)
    let sole=Infinity
    for(let j=0;j<shoe.geometry.attributes.position.count;j++)sole=Math.min(sole,shoe.getVertexPosition(j,pt).applyMatrix4(shoe.matrixWorld).y)
    if(i<=42||i>=78)maxGround=Math.max(maxGround,Math.abs(sole))
    else minAir=Math.min(minAir,sole)
 }
}
console.log({delta,maxGround,minAir,largestStep:ax*180/Math.PI,degrees:angle*180/Math.PI})
assert(delta<.0001&&maxGround<.0001&&minAir>0&&Math.abs(angle-2*Math.PI)<.01)
const dump=(n,v)=>writeFileSync(resolve(out,n),JSON.stringify(v,null,2))
dump('Backflip.json',body);dump('validate.json',report)
dump('action-check.json',{frames,frameRate:30,launch:43,landing:79,maxJointError:delta,groundError:maxGround,minimumAirClearance:minAir,rotationDegrees:angle*180/Math.PI,maxDegreesPerFrame:ax*180/Math.PI})
writeFileSync(resolve(out,'Yun-Q5.2.glb'),bytes)
