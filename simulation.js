'use strict'
const TAU=2*Math.PI, {cos,sin,hypot,abs,min,max,round}=Math
const floors=['Музей сингулярности','TUMO • Робототехника','TUMO • Дизайн','Tomorrow School','Исследовательский центр','Кампус стартапов','Лаборатории','Ситуационный центр']
const exits=[[-14,5],[14,5]], letters=['A','B'], start=[0,-14]
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
function layout(f,seed,mode){
 const hazard=(seed+f+Math.floor(f/3))%2, alarm=mode!==0 && f%3!==0
 const walls=[]
 for(const s of [-1,1]){
  for(let j=0;j<3;j++){
   let x=s*(7+(f+j)%3),y=-7+7*j
   walls.push([x,y,(f+j)%2?1.2:2.1,(f+j)%2?2.1:1.2])
  }
  walls.push([s*4,12,2.1,1.2])
 }
 const guests=[[-11,-10],[11,-10],[(f%2?1:-1)*11,10]].slice(0,f>4?3:2)
 return {f,seed,mode,hazard,alarm,walls,guests,closed:mode===2?hazard:-1,changed:false}
}
function clear(L,x,y){
 const r=hypot(x,y)
 return r<=17.35&&r>=4.65&&!L.walls.some(([a,b,w,h])=>abs(x-a)<w+.38&&abs(y-b)<h+.38)
}
function segment(L,a,b){
 const n=Math.ceil(dist(a,b)*12)
 for(let i=1;i<=n;i++)if(!clear(L,a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n))return false
 return true
}
// Build the navigation graph from the collision geometry used by the player.
function graph(L){
 if(L.graph)return L.graph
 const nodes=new Map
 for(let i=-17;i<=17;i++)for(let j=-17;j<=17;j++)if(clear(L,i,j))nodes.set(i*100+j,[i,j])
 for(const [id,p] of nodes){
  p.edges=[]
  for(const k of [-100,100,1,-1,101,-101,99,-99]){
   let q=nodes.get(id+k)
   if(q&&segment(L,p,q))p.edges.push(q)
  }
 }
 return L.graph=nodes
}
function path(L,a,b){
 if(segment(L,a,b))return [a,b]
 const nodes=graph(L)
 function snap(p){
  let nearest,d=Infinity
  for(let q of nodes.values()){let h=dist(q,p);if(h<d&&segment(L,p,q)){nearest=q;d=h}}
  return nearest
 }
 let src=snap(a),dst=snap(b)
 if(!src||!dst)return []
 const open=new Set([src]),cost=new Map([[src,0]]),prev=new Map
 while(open.size){
  let u,d=Infinity
  for(const q of open){let h=cost.get(q)+dist(q,dst);if(h<d){u=q;d=h}}
  if(u===dst){
   let out=[b]
   for(;u;u=prev.get(u))out.unshift(u.slice())
   out.unshift(a)
   for(let i=0;i<out.length-2;i++)while(i+2<out.length&&segment(L,out[i],out[i+2]))out.splice(i+1,1)
   return out
  }
  open.delete(u)
  for(const q of u.edges){
   let nd=cost.get(u)+dist(u,q)
   if(nd<(cost.get(q)??Infinity)){cost.set(q,nd);prev.set(q,u);open.add(q)}
  }
 }
 return []
}
const lengthOf=p=>p.slice(1).reduce((d,b,i)=>d+dist(p[i],b),0)
function plan(L,pos){
 const posterior=L.alarm?.8*.2/(.8*.2+.2*.8):.2*.2/(.2*.2+.8*.8)
 let routes=exits.map((e,i)=>{
  let points=i===L.closed?[]:path(L,pos,e)
  return {i,points,d:points.length?lengthOf(points):Infinity,risk:i===L.hazard?posterior:0}
 })
 // Discounted junction -> approach -> exit / recovery loop.
 let v=0
 for(let n=0;n<80;n++){
  for(const r of routes)r.cost=r.d/3.5+.98*r.risk*(26+.98*v)
  let next=min(...routes.map(r=>r.cost))
  if(abs(v-next)<1e-7)break
  v=next
 }
 return {routes,best:routes[0].cost<=routes[1].cost?0:1}
}
function change(L,choice){
 if(L.mode!==1||L.changed||L.f%2!==0||choice<0)return false
 L.closed=choice;L.changed=true;return true
}
if(typeof module!=='undefined')module.exports={layout,path,segment,plan,change,start,exits,clear,dist}
