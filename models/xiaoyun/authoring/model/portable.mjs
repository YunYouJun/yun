// Copy the script to a scratch directory containing the optional npm toolchain.
import { NodeIO } from '@gltf-transform/core'
import { KHRMaterialsUnlit } from '@gltf-transform/extensions'
import { dedup, prune } from '@gltf-transform/functions'
import { validateBytes } from 'gltf-validator'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
const [input,path]=process.argv.slice(2)
const io=new NodeIO().registerExtensions([KHRMaterialsUnlit])
const doc=await io.read(input)
const root=doc.getRoot()
const state=()=>JSON.stringify([root.listNodes().map(n=>n.getName()).sort(),root.listSkins()[0].listJoints().map(n=>n.getName()),root.listAnimations()[0].listChannels().length])
const before=state()
await doc.transform(dedup({propertyTypes:['Accessor']}),prune({keepAttributes:true,keepLeaves:true,keepSolidTextures:true}))
assert.equal(state(),before)
assert(root.listMaterials().every(m=>m.getExtension('KHR_materials_unlit')))
const raw=await io.writeBinary(doc)
const report=await validateBytes(raw,{uri:'Yun-Q5.2.glb',maxIssues:1000})
console.log(readFileSync(input).length,raw.length,report.info.totalTriangleCount,report.issues.numErrors,report.issues.numWarnings,report.issues.messages.slice(0,3))
writeFileSync(resolve(path,'validate.json'),JSON.stringify(report,null,2))
assert.equal(report.issues.numErrors+report.issues.numWarnings,0)
writeFileSync(resolve(path,'Yun-Q5.2.glb'),raw)
