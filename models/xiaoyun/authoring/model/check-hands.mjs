// Cross-check every interpolated glTF hand orientation against Blender in Y-up space.
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const [dir,home]=process.argv.slice(2)
const T=await import(resolve(home,'node_modules/three/build/three.module.js'))
const {GLTFLoader}=await import(resolve(home,'node_modules/three/examples/jsm/loaders/GLTFLoader.js'))
const src=readFileSync(resolve(dir,'Yun-Q5.2.glb'))
const ref=JSON.parse(readFileSync(resolve(dir,'hand-poses.json'),'utf8'))
const {scene,animations}=await new GLTFLoader().parseAsync(src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength),'')
const mixer=new T.AnimationMixer(scene)
const action=mixer.clipAction(animations[0])
action.clampWhenFinished=true
action.setLoop(T.LoopOnce,1).play()
const last={}
let maxTurn=0, minFacing=1, maxDelta=0
for(let k=0;k<=480;k++){
 mixer.setTime(k/120)
 scene.updateMatrixWorld(true)
 for(const [name,sign] of [['right',1],['left',-1]]){
  const p=s=>scene.getObjectByName(name+s).getWorldPosition(new T.Vector3())
  const forward=p('MiddleProximal').sub(p('Hand')).normalize()
  const across=p('LittleProximal').sub(p('IndexProximal')).normalize()
  const palm=forward.cross(across).normalize().multiplyScalar(sign)
  if(last[name])maxTurn=Math.max(maxTurn,palm.angleTo(last[name])*180/Math.PI)
  last[name]=palm
  if(name==='right'&&k>=35*4&&k<=60*4){
    minFacing=Math.min(minFacing,palm.z)
    assert(p('ThumbDistal').x>p('LittleDistal').x)
  }
  if(k%4===0){
    const r=ref.find(x=>x.frame===k/4+1&&x.side===name)
    maxDelta=Math.max(maxDelta,Math.abs(r.palmForward-palm.z))
  }
 }
}
console.log({maxTurn,minFacing,maxDelta})
assert(maxTurn<5 && minFacing>.9 && maxDelta<.004)
