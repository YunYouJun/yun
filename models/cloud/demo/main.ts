import type { Action, Expression, Theme } from '../src/cloud.ts'
import { createCloud } from '../src/cloud.ts'

const expressions = {
  idle: ['日常', 'M12 6v12M32 6v12'],
  happy: ['开心', 'M3 15a7 7 0 0 1 14 0M27 15a7 7 0 0 1 14 0'],
  thinking: ['思考', 'M11 8v9M28 9l8 2'],
  shy: ['害羞', 'M5 10q4 5 10 3M29 13q6 2 10-3'],
  surprised: ['惊讶', 'M15 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0M41 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0'],
  sleepy: ['困困', 'M4 12h11M29 12h11'],
  worry: ['担心', 'M4 16q8 0 11-9M29 7q3 9 11 9'],
  wink: ['眨单眼', 'M10 6v12M37 6l-9 6 9 6'],
} satisfies Record<Exclude<Expression, 'error'>, string[]>

const actions = {
  hop: ['跳跃', 'M2 19q10-14 23 0L38 3m-8 1 8-1 2 8'],
  spin: ['转圈', 'M11 19C-2 13 6 3 26 5h6m-4-4 5 4-5 4M33 7c12 7 4 14-15 12h-6m4-4-5 4 5 4'],
  nod: ['点头', 'M22 2v20M15 9l7-7 7 7M15 15l7 7 7-7'],
  shake: ['摇头', 'M6 12h32M12 6l-6 6 6 6M32 6l6 6-6 6'],
  blink: ['眨眼', 'M8 5l7 4M4 17l11-2M36 5l-7 4M40 17l-11-2'],
} satisfies Record<Action, string[]>

function group<T extends string>(id: string, items: Record<T, string[]>, onClick: (key: T) => void) {
  const root = document.querySelector(id)!
  for (const key of Object.keys(items) as T[]) {
    const [text, path] = items[key]
    const button = document.createElement('button')
    button.dataset.id = key
    button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 44 24"><path d="${path}"/></svg>${text}`
    button.onclick = () => onClick(key)
    root.append(button)
  }
}

const stage = document.querySelector<HTMLElement>('#stage')!
const status = document.querySelector<HTMLElement>('#status')!
const preview = document.querySelector<HTMLInputElement>('#preview')!
const bounce = document.querySelector<HTMLInputElement>('#bounce')!
const percent = document.querySelector<HTMLOutputElement>('#percent')!

async function start() {
  const cloud = await createCloud(stage)
  status.hidden = true
  function expression(name: keyof typeof expressions) {
    cloud.setExpression(name)
    document.querySelectorAll<HTMLButtonElement>('#expressions button').forEach((el) => {
      el.setAttribute('aria-pressed', String(el.dataset.id === name))
    })
  }
  function theme(name: Theme) {
    cloud.setTheme(name)
    document.querySelectorAll<HTMLButtonElement>('[data-theme]').forEach((el) => {
      el.setAttribute('aria-pressed', String(el.dataset.theme === name))
    })
  }
  function slider() {
    cloud.setBounciness(bounce.valueAsNumber / 100)
    percent.value = bounce.value + '%'
    bounce.style.setProperty('--amount', percent.value)
  }
  function icon() {
    stage.classList.toggle('icon', preview.checked)
    cloud.setIconPreview(preview.checked)
  }
  function reset() {
    cloud.reset()
    expression('idle')
    theme('bot')
    preview.checked = false
    bounce.value = '75'
    slider()
    icon()
  }
  group('#expressions', expressions, expression)
  group('#actions', actions, cloud.playAction)
  document.querySelectorAll<HTMLButtonElement>('[data-theme]').forEach((el) => {
    el.onclick = () => theme(el.dataset.theme as Theme)
  })
  document.querySelectorAll<HTMLButtonElement>('[data-gesture]').forEach((el) => {
    el.onclick = () => {
      if (el.dataset.gesture === 'pet') cloud.pet()
      else if (el.dataset.gesture === 'pull') cloud.tug()
      else cloud.poke()
    }
  })
  bounce.oninput = slider
  preview.onchange = icon
  document.querySelector<HTMLButtonElement>('#reset')!.onclick = reset
  reset()
  if (import.meta.hot) import.meta.hot.dispose(cloud.destroy)
}

start().catch((error) => {
  status.textContent = '小云加载失败，请确认浏览器支持 WebGL 2 后刷新。'
  console.error(error)
})
