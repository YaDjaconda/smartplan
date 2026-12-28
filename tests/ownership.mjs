import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
await db.exec(`create role anon; create role authenticated;
create schema auth; grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key);
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;`)
await db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'))
await db.exec("set role anon")
const t='public.smartplan_projects'
await assert.rejects(db.query('select * from '+t),{code:'42501'})
await db.exec("set role authenticated; set test.uid='00000000-0000-0000-0000-000000000001'")
const add=n=>db.query(`insert into ${t}(slot,name,data) values ($1,'test','{}') returning *`,[n])
const first=(await add(1)).rows[0]
for(let i=2;i<=10;i++)await add(i)
await assert.rejects(add(11),{code:'23514'})
await assert.rejects(add(1),{code:'23505'})
const update=()=>db.query(`update ${t} set name='new' where id=$1 and revision=$2 returning revision`,[first.id,first.revision])
assert.equal((await update()).rows.length,1)
assert.equal((await update()).rows.length,0)
await db.exec("set test.uid='00000000-0000-0000-0000-000000000002'")
assert.equal((await db.query('select * from '+t)).rows.length,0)
assert.equal((await db.query('delete from '+t)).affectedRows,0)
assert.equal((await db.query("update "+t+" set name='other'")).affectedRows,0)
await add(1)
await db.exec('delete from '+t)
await add(1)
console.log('OK')
await db.close()
