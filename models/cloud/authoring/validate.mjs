import { mkdir, readFile, writeFile } from 'node:fs/promises'
import validator from 'gltf-validator'

const asset = await readFile(new URL('../assets/cloud.glb', import.meta.url))
const report = await validator.validateBytes(asset, { uri: 'cloud.glb' })
await mkdir(new URL('../local/', import.meta.url), { recursive: true })
await writeFile(new URL('../local/validator.json', import.meta.url), JSON.stringify(report, null, 2))
console.log(validator.version(), asset.length, 'bytes', report.issues)
if (report.issues.numErrors || report.issues.numWarnings)
  process.exitCode = 1
