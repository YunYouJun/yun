// Vendor a deterministic, offline-capable lock and runner for standalone builds.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
if (!dir || dir.startsWith('-') || process.argv.length > 4 || (process.argv[3] && process.argv[3] !== '--check'))
  throw new Error('Usage: node sync.mjs <managed directory> [--check]')
const check = process.argv[3] === '--check'
if (!check)
  mkdirSync(dir, { recursive: true })
for (const name of ['asset.json', 'fetch.mjs']) {
  const source = new URL(name, import.meta.url)
  const target = join(dir, name)
  if (!check)
    copyFileSync(source, target)
  if (!readFileSync(source).equals(readFileSync(target)))
    throw new Error('Outdated consumer file: ' + target)
}
