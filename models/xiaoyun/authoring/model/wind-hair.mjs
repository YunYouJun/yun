// Optional Three.js replacement for the long rear locks in fast side-view shots.
// Coordinates in Q5 authoring units: lateral, rear, down. Frame follows the head.
export function windHair(T, root) {
  const head = root.getObjectByName('head')
  const group = new T.Group()
  group.name = 'WindHair'
  head.add(group)
  const old = []
  root.traverse(o => {
    if (/^(Ink_)?(Waterfall|Tail_center|Spindrift|Cloud_|Silk_|Breeze_|Cascade_|Mist_|Whisper_|Wave_|Air_)/.test(o.name)) old.push([o,o.visible])
  })
  const strands = []
  const smooth = x => (x = Math.max(0,Math.min(1,x)), x*x*(3-2*x))
  const color = hex => new T.Color(hex)
  const surface = new T.MeshBasicMaterial({vertexColors:true})
  const outline = new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true})
  const rings = 44, sides = 36
  // Each station: x, resting depth/height, wind depth/height, half-width, thickness.
  function lock(name, side, rows, seed, ink=1.6) {
    const samples = []
    for(let j=0;j<rows[0].length;j++){
      const curve = new T.CubicInterpolant(rows.map((_,i)=>i/(rows.length-1)),rows.map(row=>row[j]),1)
      samples.push(Array.from({length:rings+1},(_,i)=>curve.evaluate(i/rings)[0]))
    }
    const faces=[]
    for(let i=0;i<rings;i++) for(let j=0;j<sides;j++){
      const a=i*sides+j,b=i*sides+(j+1)%sides
      faces.push(a,a+sides,b,b,a+sides,b+sides)
    }
    const buffers=[]
    for(const shell of [false,true]){
      const geo=new T.BufferGeometry(), count=(rings+1)*sides*3
      const xyz=new T.BufferAttribute(new Float32Array(count),3)
      xyz.setUsage(T.DynamicDrawUsage)
      buffers.push(xyz)
      geo.setAttribute('position',xyz)
      geo.setIndex(faces)
      const rgb=new T.BufferAttribute(new Float32Array(count),3)
      for(let i=0;i<=rings;i++) for(let j=0;j<sides;j++){
        const u=i/rings,a=j*2*Math.PI/sides
        const exposure=.6*side*Math.cos(a)+.8*Math.sin(a)
        const shade = smooth((.19+.15*Math.sin(6*u+seed)-exposure)*3.6)
        // Tapered streaks follow the turning surface, including the shaded underside.
        const face = side*Math.cos(a)
        const across = Math.sin(a)+.19*Math.sin(5*u+seed)
        const band = smooth((u-.18)*4)*smooth((.98-u)*5)*smooth(face*2)
        const streak = (x,w)=>band*Math.exp(-(((across-x)/w)**2))
        const glint = Math.exp(-(((u-.49-.04*Math.cos(2*a+seed))/.052)**2))
        const c=shell ? color(0x7193c7).lerp(color(0x35527e),smooth(u*2)) :
          color(0xdce9ff).lerp(color(0xf9f9ff),smooth((u-.24)*2.6))
            .lerp(color(0xb6ccf5),shade*(.08+.86*smooth((u-.2)*2.6)))
            .lerp(color(0x8eafe4),.49*streak(-.34,.115)+.23*streak(.54,.09))
            .lerp(color(0xffffff),.85*streak(.25,.19)+.38*streak(-.61,.09))
            .lerp(color(0xffffff),glint*.73)
        rgb.setXYZ(i*sides+j,c.r,c.g,c.b)
      }
      geo.setAttribute('color',rgb)
      const mesh=new T.Mesh(geo,shell?outline:surface)
      mesh.name=(shell?'Ink_':'')+name
      mesh.frustumCulled=false
      group.add(mesh)
    }
    // Rigid accessory on the moving surface, sharing the original materials.
    const clips=[]
    if(name.startsWith('Swell')){
      // The mounting pin moved deeper into the strand in Q5.3.
      // Use the same center for the painted mesh and its expanded ink shell.
      const cloud=root.getObjectByName('Cloud_'+(side===1?'left':'right'))
      cloud.geometry.computeBoundingBox()
      const center=cloud.geometry.boundingBox.getCenter(new T.Vector3())
      for(const prefix of ['', 'Ink_']){
        const source=root.getObjectByName(prefix+'Cloud_'+(side===1?'left':'right'))
        const geometry=source.geometry.clone()
        geometry.translate(-side*.272,-.886,.012-center.z)
        const clip=new T.Mesh(geometry,source.material)
        clip.name=prefix+'WindCloud'+side
        group.add(clip)
        clips.push(clip)
      }
    }
    strands.push({buffers,samples,seed,side,ink,clips})
  }
  lock('Veil',1,[
    [0,78,178,78,178,45,19],[0,105,242,109,239,100,47],
    [0,117,310,149,285,111,51],[0,129,378,202,298,123,49],
    [0,140,444,248,302,111,34],[0,154,490,289,321,85,23],
    [0,156,523,318,334,44,11],[0,147,542,349,335,.4,.4],
  ],1)
  for(const k of [-1,1]){
    lock('Arc'+k,k,[
      [57,90,176,90,176,23,17],[67,135,247,109,227,38,28],
      [74,158,317,168,252,48,29],[87,170,391,226,263,50,28],
      [91,184,465,289,261,42,23],[78,196,529,350,264+k*6,30,17],
      [56,193,570,393,270+k*6,15,9],[37,173,592,432,282+k*8,.4,.35]
    ],2+k)
    lock('Swell'+k,k,[
      [76,55,208,55,208,23,15],[89,65,272,65,239,27,28],
      [108,71,336,95,277,36,36],[129,75,396,148,311,42,41],
      [151,81,458,207,332,41,36],[164,91,511,266,339,36,28],
      [161,94,552,316,354+k*6,25,19],[143,82,578,351,377+k*5,11,10],
      [119,63,585,368,400+k*7,.4,.4]
    ],4+.4*k)
    lock('Curl'+k,k,[
      [105,72,279,91,267,9,8],[128,89,342,127,274,17,21],
      [152,101,393,178,303,23,24],[182,115,436,229,308,24,18],
      [208,123,483,280,296,19,15],[213,111,524,331,295,13,10],
      [199,92,555,387,307,6,5],[180,80,567,424,329,.25,.25]
    ],6+.5*k,1)
    lock('Ribbon'+k,k,[
      [88,110,232,108,223,5,4],[99,135,283,149,227,10,9],
      [110,168,350,199,220,11,7],[113,191,419,251,218,9,6],
      [105,210,477,312,230,7,4],[91,224,530,378,241,4,2],
      [78,215,553,412,236,.18,.18]
    ],2.9+.34*k,.72)
    lock('SilkWind'+k,k,[
      [116,73,324,102,289,4,4],[156,69,381,165,315,9,9],
      [190,70,439,222,329,9,7],[207,67,480,270,327,7,5],
      [223,62,528,325,317,4,3],[216,55,558,368,324,.2,.2]
    ],5.8+.44*k,.65)
    lock('WispWind'+k,k,[
      [144,91,369,151,317,3,3],[171,89,405,193,349,7,7],
      [211,82,450,240,361,7,6],[232,75,495,286,365,6,5],
      [229,83,528,332,361,4,3],[208,98,550,374,362,.2,.2]
    ],8+k,.74)
  }
  function step(t, fast, sway=0, follow=0){
    group.visible=true
    for(const [o] of old)o.visible=false
    for(const {buffers,samples,seed,side,ink,clips} of strands){
      const [xs,depth,height,windZ,windY,width,radius]=samples
      const z=[],y=[],x=[]
      const fine=ink<1 ? 1 : 0
      const run=smooth((t-2.55)/.58)
      let lastZ,lastY
      for(let i=0;i<=rings;i++){
        const u=i/rings
        const delay=u*(.19+.027*Math.sin(seed))+.012*Math.cos(seed)
        const time=t-delay
        const drag=smooth((time-2.32)/.57)*(fast?1:.60)
        const baseZ=depth[i]+(windZ[i]-depth[i])*drag
        const baseY=height[i]+(windY[i]-height[i])*drag
        // One broad wave per stride and a smaller recoil at each footfall.
        const stride=6*time+.74*time*time
        const wave=Math.sin(stride-.28*seed-.7)
        const recoil=Math.cos(2*stride-.38*seed)
        const gust=Math.sin(7.2*time+.92*seed-2*u)
        const ripple=Math.sin(16*time+seed-1.8*u)
        const lift=Math.exp(-(((time-2.98)/.155)**2))
        const bend=u*(.38+.62*u)
        const flutter=bend*((8+run*(18+fine*7))*wave+run*(6*recoil+13*gust+(4+fine*5)*ripple-36*lift)+68*sway)
        const angle=drag*1.39
        let zi=baseZ+Math.cos(angle)*flutter+u*u*48*follow
        let yi=baseY-Math.sin(angle)*flutter
        // Limit stretching while the ripple changes curvature.
        if(i){
          const rest=Math.hypot(baseZ-lastZ,baseY-lastY)
          const dz=zi-z[i-1],dy=yi-y[i-1]
          const scale=Math.min(1,1.045*rest/(Math.hypot(dz,dy)||1))
          zi=z[i-1]+dz*scale
          yi=y[i-1]+dy*scale
        }
        lastZ=baseZ
        lastY=baseY
        x.push(xs[i]+bend*((5+8*run)*gust+4*ripple))
        z.push(zi)
        y.push(yi)
      }
      for(let i=0;i<=rings;i++){
        const prev=Math.max(0,i-1),next=Math.min(rings,i+1)
        const dz=z[next]-z[prev],dy=y[next]-y[prev],length=Math.hypot(dz,dy)||1
        if(i===16)for(const clip of clips){
          const offset=radius[i]*.88
          clip.position.set(.002*side*(x[i]+width[i]*1.05),.002*(369-y[i]-offset*dz/length),.002*(offset*dy/length-z[i]))
          clip.rotation.x=Math.atan2(dz,dy)
        }
        for(let j=0;j<sides;j++){
          const a=j*2*Math.PI/sides
          for(let shell=0;shell<2;shell++){
            const edge=shell*ink
            const r=(Math.max(.1,radius[i])+edge)*Math.sin(a)
            buffers[shell].setXYZ(i*sides+j,
              .002*(x[i]*side+(Math.max(.1,width[i])+edge)*Math.cos(a)),
              .002*(369-y[i]+r*dz/length),-.002*(z[i]+r*dy/length))
          }
        }
      }
      for(const b of buffers)b.needsUpdate=true
    }
  }
  function restore(){
    group.visible=false
    for(const [o,visible] of old)o.visible=visible
  }
  function dispose(){
    restore()
    group.removeFromParent()
    for(const mesh of group.children)mesh.geometry.dispose()
    surface.dispose()
    outline.dispose()
  }
  restore()
  return {step,restore,dispose}
}
