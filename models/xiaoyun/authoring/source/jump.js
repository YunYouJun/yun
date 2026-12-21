// Back somersault. +Y up, +Z forward, angles relative to the unposed skeleton.
// Poses are interpolated on the rig. Only the centre of mass follows the parabola.
function makeJump(T, model, base) {
 const joint=n=>model.getObjectByName(n), root=joint('root')
 const vec=()=>new T.Vector3(), quat=()=>new T.Quaternion()
 const get=n=>joint(n).getWorldPosition(vec())
 const dir=new T.Vector3(1,0,0)
 const launch=37.4,land=38.6
 const boots=['leftMaryJane','rightMaryJane'].map(joint)
 const clamp=x=>Math.min(1,Math.max(0,x))
 const w=(a,b,t)=>clamp((t-a)/(b-a))
 const smooth=(a,b,t)=>{const f=w(a,b,t);return f*f*(3-2*f)}
 // torso  thigh  knee  toes  shoulder  elbow  fringe  fall  head
 const keys=[
   [36.00, 0,  0,   0,  0,    0,   0,  0,   0,   0],
   [36.58,-3, -4,   7,  0,  -23, -18,  3,   1,  -7],
   [36.93,10,-26,  55,  0,   15,  -7,  2, -10,   4],
   [37.19,21,-46,  93,  0,   14,  -8,  4,  -6,   0],
   [37.28,14,-34,  69,  0,   -4, -29,  8,   6,  -7],
   [37.40,-7, -2,   5, 23,  -94, -15, 13,  16,  -8],
   [37.51,-9,-12,  25, 27, -114, -10, 16,  26,   2],
   [37.75,10,-74, 102, 17,  -53, -18, 13,  27,   4],
   [37.97,16,-95, 119, 13,  -39, -25,  6,  22,   7],
   [38.13,14,-92, 114, 14,  -42, -26,  5,  20,   5],
   [38.33, 7,-53,  74, 22,  -66, -16,  2,  20,   0],
   [38.49, 1,-10,  13, 19,  -49,  -9, -3,  17,  -3],
   [38.60, 8,-15,  28,  6,  -35,  -7,  2,  15,  -5],
   [38.72,20,-43,  87,  0,  -17, -11,-12, -18,  10],
   [38.93,-2, -2,   4,  0,   -4,  -4,  6,   4,  -5],
   [39.16, 0,  0,   0,  0,    0,   0,  0,   0,   0]]
 function sample(t){
   let i=0
   while(i<keys.length-2&&keys[i+1][0]<=t)i++
   const a=keys[i],b=keys[i+1],dt=b[0]-a[0],u=w(a[0],b[0],t)
   function slope(p,q,r,n){
     if(!p||!r)return 0
     const h=(q[n]-p[n])/(q[0]-p[0]),k=(r[n]-q[n])/(r[0]-q[0])
     return h*k>0?2*h*k/(h+k):0
   }
   return a.map((x,n)=>x+(b[n]-x)*u*u*(3-2*u)+u*(1-u)*dt*((1-u)*slope(keys[i-1],a,b,n)-u*slope(a,b,keys[i+2],n)))
 }
 const pitch=(n,deg,roll=0)=>{
    const o=joint(n),q=o.parent.getWorldQuaternion(quat())
    const delta=quat().setFromEuler(new T.Euler(deg*Math.PI/180,0,roll*Math.PI/180))
    o.quaternion.premultiply(q.clone().invert().multiply(delta).multiply(q))
 }
 function pose(t){
   root.position.set(0,0,0)
   for(const [o,q] of base)o.quaternion.copy(q)
   const [,lean,leg,knee,toe,arm,elbow,tip,drag,nod]=sample(t)
   const active=smooth(36,36.63,t)*(1-smooth(38.79,39.16,t))
   const tuck=smooth(37.52,37.88,t)*(1-smooth(38.18,38.53,t))
   pitch('spine',lean*.58)
   pitch('chest',lean*.42)
   pitch('head',nod)
   pitch('hairBack',drag*.57-lean*.32)
   pitch('hairBackEnd',sample(t-.116)[8]*.66)
   pitch('ahoge',-tip*1.25)
   for (const [sign,name] of [[-1,'right'],[1,'left']]){
     const d=sign*6*tuck
     pitch(name+'UpperLeg',leg+d)
     pitch(name+'LowerLeg',knee-d*.4)
     pitch(name+'Foot',toe-leg-knee-d*.6)
     pitch(name+'UpperArm',arm-lean+sign*tuck*5,-sign*(active*12-tuck*9))
     pitch(name+'LowerArm',elbow,-sign*5*active)
     pitch(name+'Hand',elbow*.25)
     pitch(name+'Hem',leg*.49+drag*.18)
     pitch(name+'Fan',drag*.49-lean*.28)
     pitch(name+'FanEnd',sample(t-.094+.032*sign)[8]*.71,sign*drag*.10)
     // Lift side locks clear of the shoulder arc during takeoff and landing.
     const sweep=smooth(37.05,37.31,t)*(1-smooth(38.74,39.06,t))
     pitch(name+'Lock',tip*.40+23*sweep,sign*16*sweep)
     pitch(name+'LockEnd',sample(t-.058)[7]*.92)
     pitch(name+'Ribbon',tip*.79)
   }
   model.updateMatrixWorld(true)
 }
 function sole(){
   let min=Infinity
   const v=vec()
   for(const shoe of boots){
     for(let j=0;j<shoe.geometry.attributes.position.count;j++)
       min=Math.min(min,shoe.getVertexPosition(j,v).applyMatrix4(shoe.matrixWorld).y)
   }
   return min
 }
 function anchor(){
   const o=get('leftFoot').lerp(get('rightFoot'),.5)
   return new T.Vector3(0,-sole(),-o.z-.002)
 }
 function mass(){
   return get('head').lerp(get('ahoge'),.54).multiplyScalar(.635)
     .addScaledVector(get('upperChest'),.125).addScaledVector(get('hips'),.12)
     .addScaledVector(get('rightLowerLeg'),.066).addScaledVector(get('leftFoot'),.054)
 }
 function end(t){pose(t);return mass().add(anchor())}
 const start=end(launch),finish=end(land)
 for(const [b,q] of base)b.quaternion.copy(q)
 return function jump(t){
    pose(t)
    const u=w(launch,land,t)
    if(u>0&&u<1){
      const theta=-Math.PI*2*(u-.46*Math.sin(2*Math.PI*u)/(2*Math.PI))
      const center=mass()
      root.quaternion.setFromAxisAngle(dir,theta)
      const path=start.clone().lerp(finish,u)
      path.y+=4*.92*u*(1-u)
      root.position.copy(path.sub(center.applyQuaternion(root.quaternion)))
    }else root.position.copy(anchor())
    // Short travel backwards with locked feet before takeoff and after touchdown.
    root.position.z-=.47*u
    model.updateMatrixWorld(true)
 }
}
