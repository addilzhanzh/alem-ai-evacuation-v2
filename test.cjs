const {layout,path,segment,plan,change,start,exits,clear,dist}=require('./simulation.js')
const assert=require('node:assert/strict')
let cases=0
for(let f=1;f<=8;f++)for(let s=0;s<2;s++)for(let m=0;m<3;m++){
 let l=layout(f,s,m),p=start
 for(let q of [...l.guests,...exits]){
  let a=path(l,p,q);assert(a.length>=2)
  a.slice(1).forEach((b,i)=>assert(segment(l,a[i],b)))
  p=q
 }
 let closed=l.closed
 for(let q of [start,...l.guests,...exits]){
  let d=plan(l,q)
  assert.notEqual(d.best,closed);assert.equal(l.closed,closed)
  assert(d.routes[d.best].points.length)
 }
 let b=plan(l,start).best
 if(change(l,b)){assert.notEqual(plan(l,start).best,b);assert(!change(l,1-b))}
 cases++
}
console.log('PASS',cases,'floor / seed / scenario combinations')
