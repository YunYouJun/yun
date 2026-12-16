import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [out,home,work]=process.argv.slice(2)
const {chromium}=await import(resolve(home,'node_modules/playwright-core/index.mjs'))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=metal']})
try {
  for(const width of [1320,390]){
    const page=await b.newPage({offline:true,viewport:{width,height:850}})
    page.setDefaultTimeout(12000)
    const errors=[]
    page.on('pageerror',e=>{console.error(e);errors.push(String(e))})
    page.on('console',m=>{if(m.type()==='error'){console.error(m.text()); errors.push(m.text())}})
    await page.goto(pathToFileURL(resolve(out,'小云试镜.html')).href)
    await page.waitForSelector('body[data-ready=yes]')
    const click=s=>page.locator(s).click()
    const snap=name=>page.screenshot({path:resolve(work,'ui-'+width+'-'+name+'.png')})
    const mark=async()=>createHash('sha256').update(await page.locator('canvas').evaluate(c=>c.toDataURL())).digest('hex').slice(0,10)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await snap('start')
    assert.equal(await page.locator('#quality').getAttribute('aria-pressed'),String(width<600))
    const day=await mark()
    await click('#night')
    assert.notEqual(day,await mark())
    await snap('night')
    await click('#night')
    assert.equal(day,await mark())
    await click('#spring')
    await click('#spring')
    const portrait=await mark()
    await click('[data-pose]')
    assert.equal(portrait,await mark())
    const looks=[portrait]
    for(const look of ['soft','old','cel']){
      await click('[data-look='+look+']')
      looks.push(await mark())
      if(look==='soft')await snap('soft')
    }
    console.log(width,'looks',looks)
    assert.equal(looks[0],looks[3])
    assert.equal(new Set(looks).size,3)
    await click('[data-a="head"]')
    await click('[data-t="45"]')
    const clips=[]
    for(const key of ['','Original','Star','Home']){
      await click('[data-clip="'+key+'"]')
      clips.push(await mark())
    }
    assert.equal(new Set(clips).size,4)
    await snap('wink')
    for(const look of ['old','cel'])await click('[data-look="'+look+'"]')
    assert.equal(await mark(),clips.at(-1))
    await click('#bones')
    assert.notEqual(await mark(),clips.at(-1))
    await click('#bones')
    await click('[data-t="0"]:not([data-pose])')
    const original=await mark(),morphs=[original]
    for(const key of ['blinkLeft','blinkRight','aa','ih','ou','ee','oh','close','lookLeft','lookRight','lookUp','lookDown','squint','browUp','worry']){
      await click('[data-m="'+key+'"]')
      morphs.push(await mark())
    }
    assert.equal(new Set(morphs).size,16)
    await click('[data-t="0"]:not([data-pose])')
    assert.equal(await mark(),original)
    await click('[data-a="180"]')
    await click('[data-t="92"]')
    await snap('back')
    await click('#play')
    await page.waitForFunction(()=>document.querySelector('#seek').value!=='93')
    await click('#play')
    await click('#reference')
    await page.waitForFunction(()=>document.querySelector('#original').naturalWidth===1144&&document.querySelector('#posed').naturalWidth===1664)
    await page.locator('#pair').screenshot({path:resolve(work,'pair-'+width+'.png')})
    await snap('pair')
    for(const [id,expected] of [['art',1774],['model',3548]]){
      await click('[data-ref="'+id+'"]')
      await page.waitForFunction(w=>document.querySelector('#refImage').naturalWidth===w,expected)
    }
    await click('#exit')
    await click('[data-back="60"]')
    assert.equal(await page.locator('#seek').inputValue(),'61')
    const up=await mark()
    await snap('inverted')
    await click('[data-back="78"]')
    assert.notEqual(up,await mark())
    await click('#stunt')
    await page.waitForFunction(()=>Number(document.querySelector('#seek').value)>8)
    await click('#play')
    await click('[data-look=old]')
    assert.equal(await page.locator('#seek').getAttribute('max'),'121')
    await click('[data-look=cel]')
    await click('[data-pose]')
    await click('[data-clip=""]')
    await snap('returned')
    assert.equal(portrait,await mark())
    assert.deepEqual(errors,[])
    console.log(width,'clips, poses, morphs, motion, skeleton and reference OK')
    await page.close()
  }
}finally{
  await b.close()
}
