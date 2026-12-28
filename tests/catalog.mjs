import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
const source=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
const {types,groups,icons}=vm.runInNewContext(source('icons.js')+';'+source('catalog.js')+';({types,groups,icons})')
assert.equal(new Set(types.map(v=>v[0])).size,types.length)
for(const [name,icon,color,ownedOnly,,group,net,desc,url] of types){
 assert.ok(name&&icons[icon]&&color&&groups[group]&&net&&desc)
 assert.equal(new URL(url).origin,'https://alice.yandex.ru')
 assert.equal(ownedOnly,group===8)
}
console.log(types.length,'devices,',groups.length,'groups')
