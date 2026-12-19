'use strict'
const by=id=>document.getElementById(id),page=by('page'),keys=new Set()
const modes=['Свободный проход','Смена маршрута','Закрытая лестница']
let state='home',L,player,people,route,choice,report,elapsed,yaw,pitch,topView=false,walking=0,decision,autoGuide=true
let notice=0,recompute=0,selected=1,muted=false,audio,last=0,enterZone=false,events=[],historyList=[],checkpoint=null
try{historyList=JSON.parse(localStorage.getItem('alem2.history')||'[]');checkpoint=JSON.parse(localStorage.getItem('alem2.save')||'null')}catch{}
function store(key,value){try{localStorage.setItem('alem2.'+key,JSON.stringify(value));return true}catch{return false}}
function sound(freq){
 if(muted)return
 try{audio??=new AudioContext();audio.resume()
 let o=audio.createOscillator(),g=audio.createGain();o.frequency.value=freq;g.gain.value=.08;g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.35);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.36)}catch{}
}
function say(s){by('toast').textContent=s;notice=3.2;sound(520)}
function panel(name,html){
 state=name;keys.clear();document.exitPointerLock?.();by('screen').hidden=false;by('hud').hidden=true;by('labels').hidden=true;page.innerHTML=html
}
function resumePlay(){state='play';by('screen').hidden=true;by('hud').hidden=false;by('labels').hidden=false;last=performance.now()}
function home(){
 panel('home',`<small>АСТАНА　 /　 ТРЕНАЖЁР ЭВАКУАЦИИ</small>
 <h1>ALEM<em>/08</em></h1><h2>Выведи группу<br>из сферы</h2>
 <p>Спустись с восьмого этажа до площади. Найди всех людей с жёлтой меткой, подойди к ним и проведи к лестнице. ADEKA поможет сравнить пути.</p>
 <small>СЦЕНАРИЙ</small><select id="scenario" onchange="selected=+this.value">${modes.map((m,i)=>'<option value="'+i+'" '+(i===selected?'selected':'')+'>'+m+'</option>').join('')}</select>
 <div class="row"><button class="primary" onclick="startGame()">Новая игра　↗</button>${checkpoint?'<button onclick="startGame(true)">Продолжить · '+checkpoint.f+'</button>':''}<button onclick="historyPage()">История</button></div>
 <aside>WASD · движение　 Мышь или ← → · обзор<br>V · вид сверху　 E · ADEKA　 P · пауза<br>Учебная модель. Планировка и события вымышлены.</aside>`)
}
function loadFloor(f,seed,mode){
 L=layout(f,seed,mode);player=start.slice();people=L.guests.map(p=>({pos:p.slice(),joined:false,done:false,path:[]}));route=[];choice=-1;yaw=0;pitch=-.09;walking=0;events=[];enterZone=false;recompute=0;notice=0;by('toast').textContent='';build(L)
}
function startGame(restore=false){
 let s=restore?checkpoint:{f:8,seed:Math.floor(Math.random()*100000),mode:selected,report:[],elapsed:0}
 selected=s.mode;report=s.report.slice();elapsed=s.elapsed;loadFloor(s.f,s.seed,s.mode);saveFloor();resumePlay();say('Найди людей по жёлтым меткам • V открывает вид сверху')
}
function saveFloor(){checkpoint={f:L.f,mode:L.mode,seed:L.seed,report:report.slice(),elapsed};store('save',checkpoint)}
const waiting=()=>people.filter(p=>!p.joined)
function target(){
 return waiting().sort((a,b)=>dist(player,a.pos)-dist(player,b.pos))[0]?.pos
}
function compare(){
 decision=plan(L,player)
 panel('compare',`<small>ADEKA　 /　 0${L.f}</small><h2>Сравни маршруты</h2>
 <p>От твоей позиции до лестницы. Датчик ${letters[L.hazard]} · ${L.alarm?'сигнал':'без сигнала'}. Вероятность блокировки рассчитана по учебной модели.</p>
 ${decision.routes.map(r=>`<div class="row"><button ${!r.points.length?'disabled':r.i===decision.best?'class="primary"':''} onclick="choose(${r.i})">${r.i+1}　 /　 ${letters[r.i]}　 ${r.points.length?round(r.d)+' м　 ·　 '+round(r.risk*100)+'%'+(r.i===decision.best?'　 ✓ ADEKA':''):'ЗАКРЫТО'}</button></div>`).join('')}
 <p>A* измеряет обход препятствий. ADEKA учитывает время пути и штраф за возврат к развилке. Проценты относятся только к игре.</p>
 <button onclick="resumePlay()">Назад · E</button>`)
}
function choose(i){
 if(!decision.routes[i].points.length)return
 choice=i;resumePlay();recompute=0;say('Маршрут '+letters[i]+' выбран')
}
function advance(p,dt){
 let dest=choice>=0&&!waiting().length&&dist(player,exits[choice])<2.3?exits[choice]:player
 if(!p.path.length||dist(dest,p.path.at(-1))>1.4||dist(p.pos,dest)<2.5&&segment(L,p.pos,dest))p.path=path(L,p.pos,dest.slice()).slice(1)
 let q=p.path[0];if(!q)return
 let d=dist(p.pos,q),step=min(d,dt*3.95)
 if(d<.06){p.path.shift();return}
 if(dest===player&&dist(p.pos,player)<1.2)return
 p.pos=p.pos.map((v,i)=>v+(q[i]-v)*step/d)
 if(dest!==player&&dist(p.pos,dest)<1.25)p.done=true
}
function tick(dt){
 elapsed+=dt;notice-=dt;if(notice<=0)by('toast').textContent=''
 let k=s=>Number(keys.has(s))
 if(!topView)yaw+=dt*2.15*(k('ArrowRight')-k('ArrowLeft'))
 let a=topView?0:yaw,x=k('KeyD')-k('KeyA'),y=k('KeyW')-k('KeyS')+k('ArrowUp')-k('ArrowDown')
 if(topView)x+=k('ArrowRight')-k('ArrowLeft')
 let speed=dt*(k('ShiftLeft')?5.8:3.75)/max(1,hypot(x,y)),old=player.slice()
 let dx=(x*cos(a)+y*sin(a))*speed,dy=(y*cos(a)-x*sin(a))*speed
 if(clear(L,player[0]+dx,player[1]))player[0]+=dx
 if(clear(L,player[0],player[1]+dy))player[1]+=dy
 walking+=dist(old,player)
 for(let p of people){
  if(!p.joined&&dist(p.pos,player)<1.85&&segment(L,p.pos,player)){
   p.joined=true;say('В группе '+(people.length-waiting().length)+' из '+people.length);recompute=0
  }
  if(p.joined&&!p.done)advance(p,dt)
 }
 if(!waiting().length&&choice<0){compare();return}
 if(choice>=0&&!waiting().length&&dist(player,exits[choice])<6&&change(L,choice)){
  events.push('Перекрытие '+letters[choice]);choice=-1;route=[];people.forEach(p=>{p.done=false;p.path=[]});say('Выход закрыт. Нужен новый путь');compare();return
 }
 let exposed=L.alarm&&dist(player,exits[L.hazard])<2.45
 if(exposed&&!enterZone){events.push('Зона датчика');say('Вход в зону датчика')}
 enterZone=exposed
 if(choice>=0&&dist(player,exits[choice])<2.3&&people.every(p=>p.done)){finishFloor();return}
 recompute-=dt
 if(recompute<=0){
  recompute=.3;let goal=target()||exits[choice];route=goal&&autoGuide?path(L,player.slice(),goal):[]
 }
}
function finishFloor(){
 report.push({f:L.f,gate:letters[choice],meters:round(walking),people:people.length,events,seconds:round(elapsed)-report.reduce((n,r)=>n+r.seconds,0)})
 if(L.f>1){loadFloor(L.f-1,L.seed,L.mode);saveFloor();say('Этаж '+L.f+' · '+floors[L.f-1]);return}
 let entry={date:new Date().toLocaleString('ru'),mode:L.mode,report}
 historyList=[entry,...historyList].slice(0,20);checkpoint=null;store('save',null);let ok=store('history',historyList);results(entry,ok)
}
function results(entry,ok=true){
 const rows=entry.report
 panel('results',`<small>ПЛОЩАДЬ EXPO　 /　 ${modes[entry.mode]}</small><h2>Группа в сборе</h2>
 <p>${rows.reduce((n,r)=>n+r.people,0)} человек · ${rows.reduce((n,r)=>n+r.meters,0)} м · ${rows.reduce((n,r)=>n+r.seconds,0)} с</p>
 <table><tr><th>Этаж</th><th>Выход</th><th>Путь</th><th>События</th></tr>${rows.map(r=>'<tr><td>0'+r.f+'</td><td>'+r.gate+'</td><td>'+r.meters+' м</td><td>'+(r.events.join(', ')||'—')+'</td></tr>').join('')}</table>
 <p>${ok?'Учебный отчёт · '+entry.date:'Сохранение недоступно. Скачай отчёт.'}</p><div class="row"><button onclick="home()">Меню</button><button id="export">Скачать JSON</button></div>`)
 by('export').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(entry,null,2)],{type:'application/json'}));a.download='alem-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
}
function historyPage(){panel('history','<h2>История</h2>'+(historyList.map((r,i)=>'<div class="row"><button onclick="results(historyList['+i+'])">'+r.date+' · '+modes[r.mode]+'</button></div>').join('')||'<p>Здесь появятся завершённые тренировки.</p>')+'<button onclick="home()">Меню</button>')}
function pause(){panel('pause',`<small>ЭТАЖ 0${L.f}</small><h2>Пауза</h2><div class="row"><button class="primary" onclick="resumePlay()">Продолжить</button><button onclick="muted=!muted;pause()">Звук · ${muted?'выкл':'вкл'}</button><button onclick="home()">В меню</button></div><p>Продолжение из меню начнётся с начала текущего этажа.</p>`)}
function hud(){
 const todo=waiting().length,goal=target()||exits[choice]
 by('status').innerHTML='<small>0'+L.f+'　 /　 '+floors[L.f-1]+'</small><br>Группа　'+(people.length-todo)+' / '+people.length+'　　 '+Math.floor(elapsed)+' с'
 by('guide').innerHTML=(todo?'Подойди к человеку':goal&&dist(player,goal)<2.3?'Дождись группы у лестницы':'Лестница '+letters[choice])+(goal?'　·　'+round(dist(player,goal))+' м':'')+'<br><small>V　камера　 E　ADEKA　 G　линия　 P　пауза</small>'
 by('dot').hidden=topView
 const ctx=by('radar').getContext('2d')
 ctx.setTransform(9,0,0,-9,182,182);ctx.clearRect(-21,-21,42,42)
 function dot([x,y],r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()}
 dot([0,0],17.7,'#2c4055');dot([0,0],4.6,'#0d1b2a')
 for(let [x,y,w,h] of L.walls)ctx.fillRect(x-w,y-h,w*2,h*2)
 if(route.length){ctx.strokeStyle='#54ffd7';ctx.lineWidth=.23;ctx.beginPath();route.forEach(([x,y])=>ctx.lineTo(x,y));ctx.stroke()}
 let tags=''
 function label(p,text,cls,z){
  const q=view(...p,z);if(!q)return
  tags+='<span class="tag '+cls+'" style="left:'+q[0]+'px;top:'+q[1]+'px">'+text+'</span>'
 }
 exits.forEach((p,i)=>{dot(p,.96,L.closed===i?'#ff7358':'#4affdc');label(p,letters[i]+(L.closed===i?' ×':' · '+round(dist(player,p))+' м'),L.closed===i?'bad':'',3.7)})
 people.forEach(p=>{if(!p.done){dot(p.pos,.72,p.joined?'#6cf4dc':'#ffc35c');if(!p.joined)label(p.pos,'◆ '+round(dist(player,p.pos))+' м','warn',2.32)}})
 dot(player,.76,'white');if(!topView)dot([player[0]+1.3*sin(yaw),player[1]+1.3*cos(yaw)],.33,'white')
 by('labels').innerHTML=tags
}
addEventListener('keydown',e=>{
 if(e.repeat)return
 const k=e.code
 if(state==='compare'){if(['Digit1','Digit2'].includes(k))choose(+k.at(-1)-1);else if(k==='KeyE'||k==='Escape')resumePlay();return}
 if(state==='pause'&&k==='KeyP'){resumePlay();return}
 if(state!=='play')return
 keys.add(k)
 if(k==='KeyP'||k==='Escape')pause()
 if(k==='KeyV'){topView=!topView;document.exitPointerLock?.()}
 if(k==='KeyG'){autoGuide=!autoGuide;recompute=0}
 if(k==='KeyE'){if(people.some(p=>p.done))say('Дождись остальных у выбранного выхода');else compare()}
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{if(state==='play')pause()})
canvas.onclick=()=>{if(!topView&&state==='play')canvas.requestPointerLock?.()}
addEventListener('mousemove',e=>{if(state==='play'&&!topView&&(document.pointerLockElement===canvas||e.buttons===1)){yaw+=e.movementX*.003;pitch=max(-1,min(.95,pitch-e.movementY*.003))}})
function frame(now){
 let dt=min(.05,max(0,(now-last)/1000));last=now
 if(state==='play')tick(dt)
 scene(L,player,people,route,topView,now/1000,yaw,pitch,state==='home'||state==='history')
 if(state==='play')hud()
 requestAnimationFrame(frame)
}
loadFloor(8,1,1);home();requestAnimationFrame(frame)
