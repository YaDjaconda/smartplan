import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {rooms,at,projection}=vm.runInNewContext(readFileSync(new URL('../geometry.js',import.meta.url),'utf8')+';({rooms,at,projection})')
const edges=[[0,0],[6000,0],[6000,4000],[0,4000]]
const walls=edges.map((a,id)=>({a,id,b:edges[(id+1)%4]}))
assert.equal(rooms(walls.slice(1)).length,0)
assert.equal(rooms(walls)[0].area,24)
walls.push({id:4,a:[2000,0],b:[2000,4000]})
assert.deepEqual([...rooms(walls).map(r=>r.area)].sort((a,b)=>a-b),[8,16])
walls.push({id:5,a:[0,2000],b:[6000,2000]})
assert.equal(rooms(walls).length,4)
assert.deepEqual([...at(walls[4],800,75)],[1925,800])
assert.equal(projection(walls[4],[1925,800]).side,1)
console.log('geometry OK')
