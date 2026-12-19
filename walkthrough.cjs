// Run the game logic with a simulated keyboard and a minimal document.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
let els={},ctx={canvas:{},console,assert,performance,build(){},requestAnimationFrame(){},addEventListener(){},localStorage:{getItem(){},setItem(){}},document:{getElementById(id){return els[id]??={}}}}
vm.runInNewContext(['simulation.js','game.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n')+`
for(let m=0;m<3;m++){
 selected=m;startGame();topView=true
 for(let n=0;n<25000&&state!=='results';n++){
  if(state==='compare')choose(decision.best)
  assert.equal(state,'play')
  let goal=target()||exits[choice]
  keys.clear()
  if(goal&&dist(player,goal)>1.1){
   let p=path(L,player,goal).slice(1).find(q=>dist(player,q)>.16)
   if(!p)throw Error('No path '+JSON.stringify([player,goal,L.f]))
   if(abs(player[0]-p[0])>.085)keys.add(player[0]<p[0]?'KeyD':'KeyA')
   if(abs(player[1]-p[1])>.085)keys.add(player[1]<p[1]?'KeyW':'KeyS')
  }
  tick(.04)
 }
 console.log(m,state,L.f,player,people.map(p=>p.done),report.length)
 assert.equal(state,'results')
 assert.equal(report.length,8)
 assert.equal(report.reduce((s,r)=>s+r.people,0),20)
}
`,ctx)
