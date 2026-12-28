// Replace this adapter when moving to a self-hosted API.
function connectBackend({url,publishableKey},onSession){
 const storageKey='smartplan-session'
 const client=Supabase.createClient(url,publishableKey,{
  auth:{storage:sessionStorage,storageKey,detectSessionInUrl:false}
 })
 client.auth.onAuthStateChange((event,session)=>onSession(session?.user))
 const projects=()=>client.from('smartplan_projects')
 const current=({id,revision},query)=>query.eq('id',id).eq('revision',revision)
 return {
  async currentUser(){return (await client.auth.getUser()).data.user},
  requestCode:email=>client.auth.signInWithOtp({email}),
  verifyCode:(email,token)=>client.auth.verifyOtp({email,token,type:'email'}),
  async logout(){
   await client.auth.signOut({scope:'local'})
   sessionStorage.removeItem(storageKey)
  },
  list:()=>projects().select('id,name,slot,revision').order('slot'),
  load:id=>projects().select('*').eq('id',id).single(),
  create:row=>projects().insert(row).select('*').single(),
  remove:row=>current(row,projects().delete()).select('id').single(),
  save:(row,changes)=>current(row,projects().update(changes)).select('revision').maybeSingle()
 }
}
