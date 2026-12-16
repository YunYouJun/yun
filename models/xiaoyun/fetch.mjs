// Maintained in YunYouJun/yun models/xiaoyun. Sync consumer copies with sync.mjs.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { chmodSync, copyFileSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values: flags, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    mobile: { type: 'boolean' },
    shared: { type: 'boolean' },
    link: { type: 'boolean' },
    candidate: { type: 'boolean' },
    from: { type: 'string' },
    offline: { type: 'boolean' },
    json: { type: 'boolean' },
  },
})
if (positionals.length > 1 || (flags.shared && flags.link))
  throw new Error('Usage: node fetch.mjs [directory] [--link | --shared] [--candidate] [--mobile] [--from FILE] [--offline] [--json]')
const manifest = JSON.parse(readFileSync(new URL(flags.candidate ? 'candidate.json' : 'asset.json', import.meta.url), 'utf8'))
const asset = flags.mobile ? manifest.mobile : manifest
if (!asset)
  throw new Error('No mobile model in the selected manifest')
const { sha256, version, bytes, origin } = asset
if (!/^[a-f0-9]{64}$/.test(sha256) || !/^[a-z0-9.-]+$/.test(version) || !Number.isSafeInteger(bytes))
  throw new Error('Invalid Xiaoyun asset lock')
const filename = 'xiaoyun-' + version + '.glb'
const target = resolve(positionals[0] || 'public/models', filename)
const cache = resolve(process.env.YUN_ASSET_CACHE || join(homedir(), '.cache/yun-assets'), sha256)
const blob = join(cache, filename)
const stat = path => lstatSync(path, { throwIfNoEntry: false })
function verify(path) {
  const data = readFileSync(path)
  if (data.length !== bytes || createHash('sha256').update(data).digest('hex') !== sha256)
    throw new Error('SHA-256 mismatch, keeping existing files: ' + path)
}
function install(path, fill) {
  if (!stat(path)) {
    mkdirSync(dirname(path), { recursive: true })
    const tmp = mkdtempSync(join(dirname(path), '.xiaoyun-'))
    try {
      const file = join(tmp, filename)
      fill(file)
      verify(file)
      chmodSync(file, 0o444)
      try {
        linkSync(file, path)
      }
      catch (err) {
        if (err.code !== 'EEXIST')
          throw err
      }
    }
    finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  }
  if (!stat(path)?.isFile())
    throw new Error('Expected a regular file: ' + path)
  verify(path)
}

if (flags.from)
  verify(flags.from)
const existing = stat(target)
if (existing)
  verify(target)
install(blob, (file) => {
  if (flags.from || existing)
    return copyFileSync(flags.from || target, file)
  // A hydrated Git LFS checkout can seed the cache without network access.
  const checkout = new URL('./assets/' + filename, import.meta.url)
  if (stat(checkout)?.size === bytes)
    return copyFileSync(checkout, file)
  if (flags.offline)
    throw new Error('Offline cache miss: ' + sha256)
  const cdn = process.env.YUN_ASSET_CDN
  const urls = [cdn && cdn.replace(/\/+$/, '') + '/' + sha256 + '/' + filename, origin].filter(Boolean)
  for (const url of urls) {
    try {
      execFileSync('curl', ['--proto', '=https', '-fsSL', '--max-time', '45', '--retry', '1', '-o', file, url], { stdio: 'ignore' })
      verify(file)
      return
    }
    catch {
      // Do not print signed URLs or persist unchecked responses.
    }
  }
  throw new Error('No verified source for ' + version + '. Supply --from FILE or YUN_ASSET_CDN.')
})
if (flags.link && blob !== target) {
  if (!existing) {
    mkdirSync(dirname(target), { recursive: true })
    symlinkSync(relative(realpathSync(dirname(target)), blob), target)
  }
  if (!stat(target)?.isSymbolicLink() || realpathSync(target) !== realpathSync(blob))
    throw new Error('Keeping existing target. Choose an empty directory for --link: ' + target)
  verify(target)
}
else {
  if (flags.shared && !existing && blob !== target) {
    mkdirSync(dirname(target), { recursive: true })
    try {
      linkSync(blob, target)
    }
    catch (err) {
      if (!['EEXIST', 'EXDEV', 'EPERM', 'ENOTSUP'].includes(err.code))
        throw err
    }
  }
  install(target, file => copyFileSync(blob, file))
}
console.log(flags.json ? JSON.stringify({ path: target, version, sha256, bytes, linked: stat(target).isSymbolicLink() }) : target)
