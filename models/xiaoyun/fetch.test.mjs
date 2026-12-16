import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, lstatSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

test('verified cache, links, offline consumers and conflicting files', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'yun-test-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  copyFileSync(new URL('fetch.mjs', import.meta.url), join(cwd, 'fetch.mjs'))
  const sha256 = createHash('sha256').update('model').digest('hex')
  writeFileSync(join(cwd, 'asset.json'), JSON.stringify({ version: 'test', bytes: 5, sha256 }))
  const run = (...args) => spawnSync(process.execPath, ['fetch.mjs', '--offline', '--json', ...args], {
    cwd, env: { ...process.env, YUN_ASSET_CACHE: join(cwd, 'cache') }, encoding: 'utf8',
  })
  const get = (...args) => {
    const result = run(...args)
    assert.equal(result.status, 0, result.stderr)
    const data = JSON.parse(result.stdout)
    assert.equal(data.sha256, sha256)
    return data.path
  }
  assert.notEqual(run('missing').status, 0)
  writeFileSync(join(cwd, 'source'), 'wrong')
  assert.notEqual(run('dev', '--from', 'source').status, 0)
  writeFileSync(join(cwd, 'source'), 'model')
  writeFileSync(join(cwd,'candidate.json'),JSON.stringify({ version:'full', bytes:5, sha256, mobile:{version:'lite',bytes:5,sha256} }))
  assert.notEqual(run('site','--mobile').status,0)
  assert.match(get('preview','--candidate','--mobile','--from','source'),/xiaoyun-lite\.glb$/)
  const dev = get('dev', '--from', 'source', '--link')
  assert(lstatSync(dev).isSymbolicLink())
  assert.equal(get('dev', '--link'), dev)
  const site = get('site', '--shared')
  assert(lstatSync(site).isFile())
  assert.equal(statSync(site).ino, statSync(dev).ino)
  const standalone = get('standalone')
  assert.notEqual(statSync(standalone).ino, statSync(dev).ino)
  rmSync(standalone)
  writeFileSync(standalone, 'other')
  assert.notEqual(run('standalone').status, 0)
  assert.equal(readFileSync(standalone, 'utf8'), 'other')
  assert.equal(readFileSync(dev, 'utf8'), 'model')
})
