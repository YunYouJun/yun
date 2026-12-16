// Use the exported glTF in an independent renderer for the review sheet and film.
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {resolve} from 'node:path'
const [work,home,q2]=process.argv.slice(2)
const {chromium}=await import(resolve(home,'node_modules/playwright-core/index.mjs'))
const esbuild=process.env.ESBUILD||'esbuild'
const session=resolve(work,'proofs.html')
const data=readFileSync(resolve(work,'Yun-Q5.2.glb'),'base64')
const old=readFileSync(resolve(q2,'xiaoyun-q5-meshopt.glb'),'base64')
const js=execFileSync(esbuild,['--bundle','--format=iife','--minify'],{cwd:home,encoding:'utf8',maxBuffer:4e6,input:'const portraitOffsets='+readFileSync(resolve(import.meta.dirname,'portrait.json'),'utf8')+';\n'+readFileSync(resolve(import.meta.dirname,'preview.js'),'utf8')+`
function boot(){
  batch=true
  renderer.setPixelRatio(1)
  window.renderProof=(mode,index)=>{
    const sheet=mode==='orthos',film=mode==='film',cmp=mode==='compare',hero=mode==='portrait'||mode==='alpha'
    const [w,h,count,height]={
      orthos:[3548,1774,3,.856],
      film:[1080,1080,1,.911],
      compare:[2500,1780,2,.873],
      portrait:[1560,1800,1,.84],
      alpha:[1664,2000,1,.833],
      clips:[3680,960,4,.48],
    }[mode]
    renderer.setSize(w,h,false)
    renderer.setClearColor(film||hero||cmp?0xf5f9ff:0xffffff,mode==='alpha'?0:1)
    renderer.setScissorTest(false)
    renderer.setViewport(0,0,w,h)
    renderer.clear()
    renderer.setScissorTest(true)
    if(!film||!index)look('cel')
    for(let i=0;i<count;i++){
      const l=Math.round(i*w/count),r=Math.round((i+1)*w/count)
      renderer.setViewport(l,0,r-l,h)
      renderer.setScissor(l,0,r-l,h)
      if(cmp)look(i?'cel':'old')
      const width=height*(r-l)/h
      Object.assign(camera,{left:-width,right:width,top:height,bottom:-height,zoom:1})
      const u=Math.max(0,(index-120)/180)
      const angle=index<120?-14+12*Math.cos(index/120*2*Math.PI):-2-360*(u-Math.sin(u*2*Math.PI)*.65/(2*Math.PI))
      const a=sheet?[0,90,180][i]:film?angle:hero?0:cmp?-5:-19
      const rad=a*Math.PI/180
      const target=new T.Vector3(0,sheet?.784:film?.784:hero?.781:cmp?.806:1.145,sheet&&i===1?-.096:0)
      camera.position.copy(target).add(new T.Vector3(6*Math.sin(rad),0,6*Math.cos(rad)))
      camera.lookAt(target)
      camera.updateProjectionMatrix()
      if(!film||!index)clip(sheet||hero||cmp?'':film?'Star':['','Original','Star','Home'][i])
      if(hero)portrait()
      else move(film&&index<120?index/30:0)
      renderer.render(scene,camera)
    }
    renderer.setScissorTest(false)
    return canvas.toDataURL()
  }
}
`})
writeFileSync(session,'<style>body{margin:0}main{width:100%;height:100%}</style><main><canvas></canvas></main><script type="text/plain" id="data">'+data+'</script><script type="text/plain" id="old">'+old+'</script><script>'+js+'</script>')
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=metal']})
let ff
try{
  const page=await b.newPage({viewport:{width:1080,height:1080}})
  page.on('pageerror',err=>console.error(err))
  await page.goto('file://'+session)
  await page.waitForSelector('body[data-ready=yes]')
  async function img(mode,index=0){
    const url=await page.evaluate(([mode,index])=>window.renderProof(mode,index),[mode,index])
    return Buffer.from(url.split(',')[1],'base64')
  }
  writeFileSync(resolve(work,'02-Model.png'),await img('orthos'))
  writeFileSync(resolve(work,'03-Clips.png'),await img('clips'))
  writeFileSync(resolve(work,'05-Q5-Q5.2.png'),await img('compare'))
  writeFileSync(resolve(work,'06-Portrait.png'),await img('portrait'))
  writeFileSync(resolve(work,'07-Yun-Alpha.png'),await img('alpha'))
  console.log('sheets done')
  if(!process.argv.includes('--stills')){
    ff=spawn('ffmpeg',['-v','error','-y','-framerate','30','-f','image2pipe','-c:v','png','-i','pipe:0','-c:v','libx264','-preset','fast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',resolve(work,'04-Hello.mp4')],{stdio:['pipe','ignore','inherit']})
    const done=once(ff,'exit')
    for(let i=0;i<300;i++){
      const bytes=await img('film',i)
      if(!ff.stdin.write(bytes))await once(ff.stdin,'drain')
      if(i%15===0)console.log('frame',i)
    }
    ff.stdin.end()
    const [code]=await done
    if(code)throw new Error('encoder '+code)
  }
}finally{
  if(ff&&ff.exitCode==null)ff.kill()
  await b.close()
  unlinkSync(session)
}
