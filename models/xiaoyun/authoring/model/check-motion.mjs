import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { hairDynamics } from './dynamics.mjs'
const [home,file,out] = process.argv.slice(2)
const T = await import(resolve(home,'node_modules/three/build/three.module.js'))
const { GLTFLoader } = await import(resolve(home,'node_modules/three/examples/jsm/loaders/GLTFLoader.js'))
const { MeshoptDecoder } = await import(resolve(home,'node_modules/three/examples/jsm/libs/meshopt_decoder.module.js'))
const data=readFileSync(file)
const {scene,animations}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
const spring=hairDynamics(T,scene)
const mixer=new T.AnimationMixer(scene)
const bones=['leftFanEnd','rightFanEnd','hairBackEnd','ahoge'].map(n=>scene.getObjectByName(n))
const frames={}
for(const clip of animations){
  for(const fps of [24,60,30]){
    const track=mixer.clipAction(clip)
    track.reset().setLoop(T.LoopOnce,1).play()
    track.clampWhenFinished=true
    let peak=0
    const poses=[]
    for(let i=0;i<=Math.round(clip.duration*fps);i++){
      mixer.setTime(i/fps)
      const base=bones.map(b=>b.quaternion.clone())
      spring.step(1/fps)
      const changes={}
      bones.forEach((bone,j)=>{
        peak=Math.max(peak,base[j].angleTo(bone.quaternion))
        changes[bone.name]=base[j].clone().invert().multiply(bone.quaternion).toArray()
      })
      poses.push(changes)
      spring.restore()
      bones.forEach((b,j)=>assert(b.quaternion.equals(base[j])))
    }
    assert(peak>0.001 && peak<.151)
    if(fps===30)frames[clip.name]=poses
    console.log(clip.name,fps,'fps, max spring offset in degrees',peak*180/Math.PI)
    spring.reset()
    mixer.stopAllAction()
  }
}
writeFileSync(out,JSON.stringify(frames))
