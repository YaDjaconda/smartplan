// Old type numbers remain valid in saved projects and price lists.
const legacyKinds='light wired temp leak motion curtain socket hub relay light light light light light light light strip extension motion door camera button wired button button wired relay ir temp heat hub hub hub speaker speaker speaker hub hub speaker hub hub speaker curtain tv tv tv tv tv controller kit kit kit speaker speaker speaker speaker outlet switch lamp panel fan floor ac motor'.split(' ')
const families=[
 ['Розетка','plug','#db4986','socket','Розетки'],
 ['Выключатель (реле)','toggle-left','#7851df','wired','Выключатели'],
 ['Лампа','lightbulb','#df8800','light','Лампы'],
 ['Датчик','scan-eye','#079682','sensor','Датчики'],
 ['Устройство','cpu','#4267cf','device','Устройства'],
 ['Рамка','rectangle-horizontal','#536077','frame','Рамки']
]
const familyOf=t=>{
 if(t>=64)return t-64
 const k=legacyKinds[t]
 if(['socket','outlet'].includes(k))return 0
 if(['wired','relay','button','switch'].includes(k))return 1
 if(['light','strip','extension','lamp'].includes(k))return 2
 if(['motion','temp','door','leak'].includes(k))return 3
 return 4
}
const types=Array.from({length:70},(_,t)=>{
 const [name,symbol,color,kind]=families[familyOf(t)]
 return [name,symbol,color,false,name,0,'','','',legacyKinds[t]||kind]
})
