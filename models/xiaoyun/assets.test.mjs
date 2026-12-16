import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const cwd = import.meta.dirname
const run = (...args) => execFileSync(process.execPath, args, { cwd, stdio: 'pipe' })
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const manifest = name => JSON.parse(readFileSync(join(cwd, name), 'utf8'))

test('each model matches the indexed LFS pointer and its immutable yun origin', () => {
  const versions = new Set()
  for (const name of ['asset.json', 'candidate.json']) {
    const entry = manifest(name)
    for (const asset of [entry, entry.mobile].filter(Boolean)) {
      const { version, sha256, bytes, origin } = asset
      assert.match(version, /^[a-z0-9.-]+$/)
      assert(!versions.has(version), 'Duplicate model version: ' + version)
      versions.add(version)
      assert.match(sha256, /^[0-9a-f]{64}$/)
      assert(Number.isSafeInteger(bytes) && bytes > 0)
      const path = 'models/xiaoyun/assets/xiaoyun-' + version + '.glb'
      const ref = new URL(origin).pathname.split('/')[4]
      assert.match(ref, /^[0-9a-f]{40}$/)
      assert.equal(origin, 'https://media.githubusercontent.com/media/YunYouJun/yun/' + ref + '/' + path)
      const pointer = ['version https://git-lfs.github.com/spec/v1', 'oid sha256:' + sha256, 'size ' + bytes].join('\n')
      assert.equal(git('show', ':' + path), pointer)
      assert.equal(git('show', ref + ':' + path), pointer)
    }
  }
})

test('the review sheet and the Q5 reference are pinned to LFS in the build', () => {
  const script = readFileSync(join(cwd, 'authoring/source/rebuild.zsh'), 'utf8')
  for (const file of ['01-Turnaround.png', 'xiaoyun-q5-meshopt.glb']) {
    const pointer = git('show', ':models/xiaoyun/assets/' + file)
    const hash = pointer.match(/oid sha256:([0-9a-f]{64})/)[1]
    assert(script.includes(hash + '  ' + file))
  }
})

test('consumer sync excludes candidates and detects local drift without overwriting', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'yun-sync-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  run('sync.mjs', dir)
  run('sync.mjs', dir, '--check')
  assert.throws(() => readFileSync(join(dir, 'candidate.json')), { code: 'ENOENT' })
  for (const file of ['asset.json', 'fetch.mjs']) {
    writeFileSync(join(dir, file), 'modified')
    assert.throws(() => run('sync.mjs', dir, '--check'))
    assert.equal(readFileSync(join(dir, file), 'utf8'), 'modified')
    run('sync.mjs', dir)
  }
})
