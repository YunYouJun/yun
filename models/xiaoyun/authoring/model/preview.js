import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
const $=s=>document.querySelector(s)
const canvas=$('canvas'),stage=$('main')
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
const scene=new T.Scene()
const camera=new T.OrthographicCamera(-1,1,1,-1,.01,50)
const ctrl=new OrbitControls(camera,canvas)
ctrl.enablePan=false
ctrl.target.set(0,.784,0)
ctrl.minZoom=.48
ctrl.maxZoom=3.7
ctrl.minPolarAngle=.52
ctrl.maxPolarAngle=2.02
function frame(a,z=1,t=.784,h=0) {
  ctrl.target.set(0,t,0)
  camera.position.set(6*Math.sin(a*Math.PI/180),t+h,6*Math.cos(a*Math.PI/180))
  camera.zoom=z
  camera.updateProjectionMatrix()
  ctrl.update()
}
frame(0)
scene.add(new T.HemisphereLight(0xfffdff,0xedeffe,2.62))
for(const [x,y,z,c,l] of [[-3,5,5,0xfff6ed,.71],[4,2,1,0xe9f6ff,.29],[1,3,-5,0xffffff,.62]]) {
  const light=new T.DirectionalLight(c,l)
  light.position.set(x,y,z)
  scene.add(light)
}
let model,mix,face,seconds=0,playing=false,prev=0,raf=0,spin=false
let batch=false,chosenClip='',selectedMorph='',posing=false
function draw(){ if(!batch)renderer.render(scene,camera) }
function resize(){
  const w=stage.clientWidth,h=stage.clientHeight,r=w/h,y=Math.max(.91,.556/r)
  Object.assign(camera,{left:-y*r,right:y*r,top:y,bottom:-y})
  camera.updateProjectionMatrix()
  renderer.setSize(w,h,false)
  draw()
}
new ResizeObserver(resize).observe(stage)
ctrl.addEventListener('change',draw)
function clip(name) {
  chosenClip=name
  for(const s of ['Star','Original','Home']){
    const o=model.getObjectByName('Clip_'+s)
    o.scale.setScalar(1)
    o.visible=name===s
  }
  draw()
}
const manual=new WeakMap()
let follow=true
function move(t,dt=0) {
  const spring=library.get('new')?.spring
  if(!dt || !follow || model!==library.get('new').model)spring?.reset()
  else spring?.restore()
  const prevPose=manual.get(model)
  if(prevPose){
    for(const [obj,q] of prevPose.bones)obj.quaternion.copy(q)
    face.morphTargetInfluences.splice(0,prevPose.weights.length,...prevPose.weights)
    manual.delete(model)
  }
  seconds=t
  posing=false
  selectedMorph=''
  mix.setTime(t)
  if(dt && follow && model===library.get('new').model)spring?.step(dt)

  draw()
}
function snapshot(){
  const pose={weights:face.morphTargetInfluences.slice(),bones:new Map()}
  manual.set(model,pose)
  return pose
}
function morph(s){
  move(0)
  snapshot()
  selectedMorph=s
  face.morphTargetInfluences.fill(0)
  if(s&&face.morphTargetDictionary[s]!==undefined)face.morphTargetInfluences[face.morphTargetDictionary[s]]=1
  draw()
}
const library=new Map()
const soft=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0})
// Pose like the approved flat drawing. Rotate bones around model-space axes,
// using the inverse rest-parent quaternion for arbitrary local bone rolls.
function portrait(){
  move(0)
  const pose=snapshot()
  posing=true
  for(const [name,deg,yaw=0] of portraitOffsets){
    const bone=model.getObjectByName(name)
    pose.bones.set(bone,bone.quaternion.clone())
    const parent=bone.parent.getWorldQuaternion(new T.Quaternion())
    const q=new T.Quaternion().setFromEuler(new T.Euler(0,yaw*Math.PI/180,deg*Math.PI/180))
    bone.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent))
  }
  draw()
}
function look(id){
  const last=batch
  batch=true
  for(const v of library.values())v.model.visible=false
  const kit=library.get(id==='old'?'old':'new')
  model=kit.model
  mix=kit.mix
  face=kit.face
  model.visible=true
  for(const [o,m] of kit.layers)o.material=id==='soft'?soft:m
  clip(chosenClip)
  if(posing)portrait()
  else if(selectedMorph)morph(selectedMorph)
  else move(seconds)
  batch=last
  draw()
}
async function loadKit(id,el) {
  const data=Uint8Array.from(atob(el.textContent.trim()),c=>c.charCodeAt(0))
  const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer,'')
  const model=gltf.scene
  const layers=[]
  model.traverse(o=>{
    if(o.isSkinnedMesh)o.frustumCulled=false
    if(o.isMesh&&!o.name.startsWith('Ink_')&&!['Expression','Cheeks','Ears'].includes(o.name)) layers.push([o,o.material])
  })
  model.visible=false
  scene.add(model)
  const mix=new T.AnimationMixer(model)
  const hello=mix.clipAction(gltf.animations[0]).play()
  const stunt=gltf.animations[1]?mix.clipAction(gltf.animations[1]):null
  library.set(id,{model,mix,hello,stunt,face:model.getObjectByName('Expression'),layers})
}
async function init(){
  const lite = $('#lite') && (location.hash==='#lite'||(location.hash!=='#full' && innerWidth<600))
  await loadKit('new',lite?$('#lite'):$('#data'))
  if($('#lite')){
    library.get('new').spring=hairDynamics(T,library.get('new').model)
    $('#quality').setAttribute('aria-pressed',String(!!lite))
    $('#quality').onclick=()=>{location.hash=lite?'full':'lite';location.reload()}
  }
  if($('#old'))await loadKit('old',$('#old'))
  resize()
  look('cel')
  boot()
  document.body.dataset.ready='yes'
}
init().catch(e=>{console.error(e);if($('#state'))$('#state').textContent='无法载入模型，请用支持 WebGL 2 的浏览器打开。'})
