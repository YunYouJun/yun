// Exercise the production bundle. Drive the browser clock instead of racing the
// display refresh to catch a 70 ms facial expression or the landing of a jump.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { preview } from 'vite'

const output = fileURLToPath(new URL('../local/webgl/', import.meta.url))
await mkdir(output, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 4175 } })
const url = server.resolvedUrls.local[0]
const errors = []
const browser = await chromium.launch({
  headless: true,
  channel: 'chromium',
  args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-gpu'],
})

async function open(viewport, mobile = false, controlled = true) {
  const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile })
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !m.text().includes('GPU stall due to ReadPixels'))
      errors.push(m.text())
  })
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()) })
  if (controlled) {
    const start = new Date('2026-01-01T00:00:00Z')
    await page.clock.install({ time: start })
    await page.clock.pauseAt(new Date(start.getTime() + 1000))
  }
  await page.goto(url)
  await page.waitForSelector('#stage canvas', { timeout: 15000 })
  assert.equal(page.url(), url)
  assert.equal(await page.title(), '小云 · Cloud Studio')
  assert.match(await page.locator('body').innerText(), /Q弹度/)
  assert.equal(await page.locator('vite-error-overlay').count(), 0)
  assert.equal(await page.locator('#expressions button').count(), 8)
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  if (controlled) await page.clock.runFor(32)
  return page
}

async function capture(page, name) {
  await page.evaluate(() => document.activeElement?.blur())
  const image = await page.screenshot({ path: output + name + '.png', fullPage: true, animations: 'disabled' })
  console.log(name, image.length, 'bytes')
  return image
}

async function desktop() {
  const page = await open({ width: 1488, height: 1058 })
  const advance = ms => page.clock.runFor(ms)
  const choose = async (selector, ms = 48) => {
    const button = page.locator(selector)
    // Keyboard selection keeps gaze neutral for comparisons.
    await button.press('Enter')
    await advance(ms)
    if (await button.getAttribute('aria-pressed') !== null)
      assert.equal(await button.getAttribute('aria-pressed'), 'true')
  }
  await capture(page, 'bot')
  await choose('[data-theme="classic"]')
  await capture(page, 'classic')
  await choose('[data-theme="bot"]')
  await page.locator('#preview').press('Space')
  await advance(64)
  assert(await page.locator('#stage.icon').isVisible())
  await capture(page, 'icon')
  await choose('#reset')
  for (const name of ['happy', 'thinking', 'shy', 'surprised', 'sleepy', 'worry', 'wink']) {
    await choose('#expressions [data-id="' + name + '"]', name === 'happy' ? 960 : 432)
    await capture(page, name)
    await choose('#reset')
  }
  for (const [action, ms] of Object.entries({ hop: 416, spin: 512, nod: 320, shake: 272, blink: 80 })) {
    await choose('#actions [data-id="' + action + '"]', ms)
    await capture(page, action)
    await choose('#reset')
  }
  await page.locator('#bounce').press('End')
  assert.equal(await page.locator('#percent').innerText(), '100%')
  const mouse = page.mouse
  await mouse.move(331, 400)
  await mouse.down()
  await advance(80)
  await capture(page, 'poke')
  await mouse.up()
  await advance(160)
  await capture(page, 'rebound')
  await choose('#reset')
  await mouse.move(681, 518)
  await mouse.down()
  await mouse.move(875, 321)
  await advance(416)
  await capture(page, 'drag')
  await mouse.up()
  await advance(192)
  await capture(page, 'release')
  await choose('#reset')
  await mouse.move(779, 545)
  await mouse.down()
  await mouse.move(1450, 539)
  await advance(432)
  await capture(page, 'stretch')
  await mouse.up()
  await choose('#reset')
  for (let x = 362; x < 610; x += 17) {
    await mouse.move(x, 328)
    await advance(32)
  }
  await capture(page, 'pet')
  await choose('#reset')
  await mouse.move(933, 190)
  await advance(576)
  await capture(page, 'gaze')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await choose('#reset')
  await capture(page, 'reduced')
  const clip = await page.locator('#stage').boundingBox()
  const still = await page.screenshot({ clip })
  await mouse.move(23, 250)
  await advance(1250)
  assert((await page.screenshot({ clip })).equals(still), 'reduced motion stays still')
  await page.close()
}

async function mobile() {
  const page = await open({ width: 390, height: 844 }, true)
  await capture(page, 'mobile')
  await page.touchscreen.tap(195, 160)
  await page.clock.runFor(80)
  await capture(page, 'touch')
  await page.clock.runFor(900)
  const session = await page.context().newCDPSession(page)
  for (const [type, touchPoints] of [
    ['touchStart', [{ x: 250, y: 195 }]],
    ['touchMove', [{ x: 355, y: 120 }]],
    ['touchEnd', []],
  ]) {
    await session.send('Input.dispatchTouchEvent', { type, touchPoints })
    await page.clock.runFor(432)
    if (type === 'touchMove') await capture(page, 'touch-drag')
  }
  await page.locator('#reset').tap()
  await page.clock.runFor(48)
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 173, y: 139 }] })
  for (let x = 177; x <= 229; x += 4) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 139 }] })
    await page.clock.runFor(32)
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.clock.runFor(224)
  await capture(page, 'touch-pet')
  await page.locator('#reset').tap()
  await page.locator('#preview').tap()
  await page.clock.runFor(256)
  assert(await page.locator('#stage.icon').isVisible())
  await capture(page, 'mobile-icon')
  await page.locator('#reset').tap()
  await page.setViewportSize({ width: 667, height: 375 })
  await page.clock.runFor(80)
  await capture(page, 'landscape')
  assert(await page.evaluate(() => document.querySelector('#bounce').getBoundingClientRect().bottom <= innerHeight))
  await page.close()
}

// Review the actual WebGL pixels, independently of button selection and DOM state.
async function contactSheet() {
  const names = ['bot', 'classic', 'icon', 'happy', 'thinking', 'shy', 'surprised', 'sleepy',
    'worry', 'wink', 'pet', 'gaze', 'poke', 'rebound', 'drag', 'release']
  const page = await browser.newPage({ viewport: { width: 1520, height: 1260 } })
  await page.route(url, route => route.fulfill({ contentType: 'text/html', body: '<body></body>' }))
  await page.goto(url)
  await page.route(url + '*.png', route => route.fulfill({
    path: output + new URL(route.request().url()).pathname.slice(1),
  }))
  await page.setContent(`<style>
    body{margin:0;display:grid;grid-template-columns:repeat(4,380px);background:#f6fbff}
    figure{margin:0;text-align:center;font:600 16px/35px system-ui;color:#143862}
    div{overflow:hidden;height:280px}img{display:block;width:598px;margin-top:-51px}
  </style>` + names.map(name =>
    `<figure><div><img src="${url}${name}.png"></div>${name}</figure>`).join(''))
  await page.screenshot({ path: output + 'sheet.png' })
  const stats = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 380
    canvas.height = 280
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    return Array.from(document.images, (img) => {
      ctx.drawImage(img, 0, -51, 598, 425)
      const p = ctx.getImageData(0, 0, 380, 280).data
      let eyes = 0, pink = 0, x = 0, y = 0, blue = 0
      for (let i = 0; i < p.length; i += 4) {
        const [r, g, b] = [p[i], p[i+1], p[i+2]]
        if (r < 75 && g < 184 && b > 205) {
          eyes++
          x += i/4 % 380
          y += Math.floor(i/4 / 380)
        }
        if (r > 214 && r > g + 18 && b > g) pink++
        if (r < 115 && b > r + 60) blue++
      }
      return { eyes, pink, x: x / eyes, y: y / eyes, blue }
    })
  })
  const s = Object.fromEntries(names.map((name, i) => [name, stats[i]]))
  await page.close()
  assert(s.bot.eyes > 1400 && s.classic.blue > 30000 && s.icon.blue > 30000)
  assert(s.shy.pink > 500 && s.pet.pink > 350 && s.happy.pink > 300)
  assert(s.poke.eyes < s.bot.eyes / 2 && s.rebound.eyes > s.poke.eyes * 2)
  assert(s.drag.x > s.release.x + 20 && s.gaze.x > s.bot.x + 18)
}

async function timing() {
  const page = await open({ width: 1366, height: 768 }, false, false)
  await page.mouse.move(508, 340)
  await page.mouse.down()
  await page.mouse.move(684, 208)
  const timing = await page.evaluate(async () => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    const renderer = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    const times = []
    for (let i = 0; i < 101; i++) times.push(await new Promise(r => requestAnimationFrame(r)))
    return { renderer, fps: (90000 / (times[100] - times[10])).toFixed(1) }
  })
  console.log('Held drag', timing)
  await page.mouse.up()
  await page.close()
}

try {
  console.log(browser.version(), url)
  await desktop()
  await mobile()
  await timing()
  await contactSheet()
  assert.deepEqual(errors, [])
  console.log('WebGL smoke test passed')
}
finally {
  await browser.close()
  await server.close()
}
