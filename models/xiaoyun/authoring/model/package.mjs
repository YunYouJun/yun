import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const [out,home,q2,yun]=process.argv.slice(2)
const src=name=>readFileSync(resolve(import.meta.dirname,name),'utf8')
const data=name=>readFileSync(resolve(out,name),'base64')
const js=execFileSync(process.env.ESBUILD||'esbuild',['--bundle','--minify','--format=iife','--legal-comments=inline'],{cwd:home,encoding:'utf8',input:'const portraitOffsets='+src('portrait.json')+';\n'+src('dynamics.mjs')+'\n'+src('preview.js')+'\n'+src('controls.js'),maxBuffer:4e6})
const license=readFileSync(resolve(home,'node_modules/three/LICENSE'),'utf8')
const html=src('viewer.html')
  .replace('FLAT_DATA',()=>readFileSync(resolve(yun,'images/chibi/flat-v2/yun-alpha-flat-v2.png'),'base64'))
  .replace('POSE_DATA',()=>data('07-Yun-Alpha.png'))
  .replace('OLD_DATA',()=>readFileSync(resolve(q2,'xiaoyun-q5-meshopt.glb'),'base64')).replace('GLB_DATA',()=>data('Yun-Q5.2-meshopt.glb')).replace('ART_DATA',()=>data('01-Turnaround.png')).replace('SHEET_DATA',()=>data('02-Model.png'))
  .replace('LITE_DATA',()=>data('Yun-Q5.2-mobile.glb'))
  .replace('APP_CODE',()=>js).replace('</html>',()=>'<!--\n'+license+'\n-->\n</html>')
writeFileSync(resolve(out,'小云试镜.html'),html)
