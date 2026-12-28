import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {rooms,at,projection,wallRuns,wallPieces}=vm.runInNewContext(readFileSync(new URL('../geometry.js',import.meta.url),'utf8')+';({rooms,at,projection,wallRuns,wallPieces})')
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
const base={a:[0,0],b:[6000,0],t:200}
const tee={a:[2000,0],b:[2000,4000],t:120}
const cutLengths=others=>Array.from(wallRuns(base,[base,...others]),r=>Array.from(r.spans,([a,b])=>Math.round(b-a)))
assert.deepEqual(cutLengths([tee]),[[1940,3940]])
assert.deepEqual(cutLengths([tee,{...tee,a:[4000,0],b:[4000,4000]}]),[[1940,1880,1940]])
assert.deepEqual(cutLengths([{...tee,a:[2000,-1000]}]),[[1940,3940],[1940,3940]])
assert.deepEqual(cutLengths([{...tee,a:[2000,500]}]),[[6000]])
assert.deepEqual(cutLengths([{...tee,b:[4000,2000]}]),[[2015,3815]])
assert.deepEqual(cutLengths([{...tee,a:[0,0],b:[0,1000]},tee]),[[1880,3940]])

{
 const base={id:1,a:[0,0],b:[6000,0],t:210}
 const branch={id:2,a:[2000,0],b:[2000,4000],t:135}
 const outline=w=>wallPieces(w,[base,branch])
 assert.equal(outline(branch)[0][0][1],105)
 assert.equal(outline(branch)[0][3][1],105)
 assert.equal(outline(base).length,1)
 branch.b=[4000,4000]
 for(const i of [0,3])assert.ok(Math.abs(outline(branch)[0][i][1]-105)<.001)
 branch.a=[0,0];branch.b=[0,4000]
 assert.deepEqual(outline(branch)[0][0],outline(base)[0][3])
 assert.deepEqual(outline(branch)[0][3],outline(base)[0][0])
 branch.a=[2000,-2000];branch.b=[2000,2000]
 assert.equal(outline(branch).length,2)
 assert.equal(outline(branch)[0][1][1],-105)
 assert.equal(outline(branch)[1][0][1],105)
}

{
 const tools=vm.runInNewContext(readFileSync(new URL('../polygon.js',import.meta.url),'utf8')+';'+readFileSync(new URL('../geometry.js',import.meta.url),'utf8')+';({usableRooms,parallelOverlap,freeRuns})')
 const pts=[[0,0],[4000,0],[4000,3000],[0,3000]]
 const box=pts.map((a,id)=>({a,b:pts[(id+1)%4],id,t:200}))
 assert.equal(tools.usableRooms(box)[0].area,10.64)
 const partition={id:4,a:[2000,0],b:[2000,3000],t:100}
 box.push(partition)
 assert.equal(tools.usableRooms(box).reduce((sum,r)=>sum+r.area,0),10.36)
 assert.equal(tools.parallelOverlap(box[0],{a:[20,40],b:[2000,40],t:100}),true)
 assert.deepEqual(Array.from(tools.freeRuns(box[0],box,[{wid:0,id:8,d:700,size:800}]),a=>[...a]),[[100,300],[1100,1950],[2050,3900]])
}
