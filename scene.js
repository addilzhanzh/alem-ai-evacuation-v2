'use strict'
const gl=document.querySelector('#world').getContext('webgl',{antialias:true,alpha:false})
if(!gl){document.body.textContent='Для игры нужен WebGL. Откройте файл в Safari или Chrome с аппаратным ускорением.';throw Error('WebGL unavailable')}
const program=gl.createProgram()
function shader(type,src){
 const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s)
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
 gl.attachShader(program,s)
}
shader(gl.VERTEX_SHADER,`
attribute vec3 p,c;
uniform vec3 eye,right,up,front;
uniform vec2 lens;
varying vec3 color,world;
varying float depth;
void main(){
 vec3 v=p-eye;float z=dot(v,front);depth=z;
 gl_Position=vec4(dot(v,right)*lens.x,dot(v,up)*lens.y,1.0007*z-.16,z);
 world=p;color=c;
}`)
shader(gl.FRAGMENT_SHADER,`
precision highp float;
varying vec3 color,world;
varying float depth;
uniform vec3 tint;
uniform float time;
void main(){
 vec3 col=color;float r=length(world.xy);
 if(world.z<.003&&world.z>-.01&&r<18.){
  vec2 tile=abs(fract(world.xy*.5)-.5);
  float edge=smoothstep(.485,.5,max(tile.x,tile.y));
  float light=exp(-abs(r-5.)*.7)+.55*exp(-abs(r-16.)*.85);
  col=col*(1.-edge*.25)+light*tint*.36;
  col+=.13*pow(max(0.,cos(atan(world.y,world.x)*24.)),8.)*smoothstep(10.,17.,r);
 }
 if(world.z>4.9&&r<18.)col+=tint*.13*exp(-abs(r-5.)*.65);
 col=mix(col,vec3(.42,.56,.69),smoothstep(10.,110.,depth)*.82);
 vec2 uv=gl_FragCoord.xy/vec2(1800.,1050.);
 col+=.014*(fract(sin(dot(uv,vec2(234.,451.)))*5678.)-.5);
 gl_FragColor=vec4(col,1.);
}`)
gl.linkProgram(program)
if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
gl.useProgram(program);gl.enable(gl.DEPTH_TEST)
const uniform=k=>gl.getUniformLocation(program,k)
const canvas=gl.canvas, fixed=gl.createBuffer(),moving=gl.createBuffer()
let mesh=[],staticSize=0,view=[],accent,roofSize=0
const palette=['efae55','47dab9','58befb','a89bff','38ccc8','ff965c','72b4ff','fdc570']
const rgb=k=>[0,2,4].map(i=>parseInt(k.slice(i,i+2),16)/255)
function quad(a,b,c,d,k,f=1){
 const col=rgb(k).map(n=>n*f)
 for(let v of [a,b,c,a,c,d])mesh.push(...v,...col)
}
function box(x,y,z,w,d,h,k,a=0){
 let u=cos(a),v=sin(a)
 let b=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+(w*i*u-d*j*v)/2,y+(w*i*v+d*j*u)/2,z])
 let t=b.map(([x,y])=>[x,y,z+h])
 quad(...t,k,1.12);quad(...b,k,.73)
 for(let i=0;i<4;i++){let j=(i+1)%4;quad(b[i],b[j],t[j],t[i],k,[.9,.68,.78,.59][i])}
}
function ring(x,y,z,r,w,k,n=80){
 for(let i=0;i<n;i++){
 const p=(j,d)=>[x+d*cos(j*TAU/n),y+d*sin(j*TAU/n),z]
 quad(p(i,r),p(i+1,r),p(i+1,r+w),p(i,r+w),k)
 }}
function upload(buf,usage){gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),usage)}
function build(L){
 mesh=[];accent=palette[L.f-1]
 let state=123+L.f,rand=()=>((state=state*16807%2147483647)/2147483647)
 ring(0,0,0,0,18,'35455b',128)
 for(let i=0;i<70;i++){
  let a=i*TAU/70,r=34+rand()*38,h=rand()*29+2,x=r*cos(a),y=r*sin(a)
  box(x,y,-32,5,5,32+h,'233451',a)
  for(let j=-8;j<h-1;j+=1.3)if(rand()>.42)box(x,y,j,5.05,5.05,.23,rand()>.65?'ffca81':'6c9aba',a)
 }
 for(let i=0;i<96;i++){
  let a=i*TAU/96,x=cos(a),y=sin(a)
  box(x*17.9,y*17.9,0,.13,.11,5.4,'172a41',a)
  if(i%4===0)box(x*17.78,y*17.78,.06,.06,.08,4.97,'c3ebff',a)
  box(x*4.15,y*4.15,0,.3,.29,5.4,i%3?'152136':'37485e',a)
  if(i%3===0)box(x*4.32,y*4.32,.24,.055,.08,4.5,accent,a)
  for(let z of [.2,1.1,4.75])box(x*17.9,y*17.9,z,.18,1.21,.09,'263d53',a)
 }
 for(let r of [4.42,4.64,16.9,17.34])ring(0,0,.012,r,.055,accent)
 for(let i=0;i<36;i++)box(5.3*cos(i*TAU/36),5.3*sin(i*TAU/36),.012,.46,.075,.012,'cedfee',i*TAU/36)
 for(let [x,y,w,d] of L.walls){
  box(x,y,.008,2*w+.32,2*d+.32,.009,'1b2b3e')
  box(x,y,.02,2*w,2*d,.83,'162338')
  box(x,y,.17,2*w+.03,2*d+.03,.065,accent)
  box(x,y,.85,2*w+.08,2*d+.08,.13,'c3cbd1')
  if(L.f===1||L.f===2||L.f===7){
   for(let i=0;i<6;i++)box(x,y,1+i*.31,1.4-i*.13,1.4-i*.13,.27,i%2?'456080':accent,i*.35)
  }else{
   for(let s of [-1,1]){
    box(x+s*w*.48,y,1,.15,.22,.48,'182139')
    box(x+s*w*.48,y,1.31,w*.9,.16,.8,'101b2b')
    box(x+s*w*.48,y-.09,1.36,w*.78,.03,.67,'204868')
    for(let j=0;j<4;j++)box(x+s*w*.48,y-.113,1.48+j*.118,w*rand()*.6,.018,.03,accent)
   }
  }
 }
 for(let [x,y] of exits){
  for(let s of [-1,1])box(x+s*1.52,y,0,.24,.45,3.45,'16263a')
  box(x,y,3.18,3.32,.46,.38,'16263a')
 }
 staticSize=mesh.length/6
 ring(0,0,5.25,0,18,'162235')
 for(let r of [4.8,5.15,10.7,16.7])ring(0,0,5.19,r,.085,r===10.7?'d8faff':accent)
 for(let i=0;i<48;i++){
  let a=i*TAU/48
  box(11*cos(a),11*sin(a),5,11.2,.16,.25,'2b3d53',a)
  if(i%2===0)box(13*cos(a),13*sin(a),4.97,5,.085,.04,'dff7ff',a)
 }
 roofSize=mesh.length/6;upload(fixed,gl.STATIC_DRAW)
}
function person([x,y],k,t){
 ring(x,y,.028,0,.47,'172537',14)
 for(let s of [-1,1]){
  box(x+s*.135,y+s*sin(t)*.13,.03,.21,.24,.78,'1d263a')
  box(x+s*.325,y,.82,.15,.22,.5,k)
 }
 box(x,y,.75,.53,.32,.72,k);box(x,y,1.47,.34,.32,.34,'d6a484');box(x,y,1.72,.38,.36,.15,'302837')
 box(x,y-.17,1.18,.51,.03,.08,'f0faff')
}
function batch(buf,n){
 gl.bindBuffer(gl.ARRAY_BUFFER,buf)
 for(let [name,offset] of [['p',0],['c',12]]){
  let id=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,3,gl.FLOAT,false,24,offset)
 }
 gl.drawArrays(gl.TRIANGLES,0,n)
}
function camera(eye,yaw,pitch){
 let s=sin(yaw),c=cos(yaw),u=sin(pitch),v=cos(pitch),aspect=canvas.width/canvas.height
 let lens=[1.42/aspect,1.42]
 let vectors={eye,right:[c,-s,0],front:[s*v,c*v,u],up:[-s*u,-c*u,v]}
 for(let k in vectors)gl.uniform3fv(uniform(k),vectors[k])
 gl.uniform2fv(uniform('lens'),lens);gl.uniform3fv(uniform('tint'),rgb(accent))
 view=(x,y,z)=>{
  let dot=a=>a[0]*(x-eye[0])+a[1]*(y-eye[1])+a[2]*(z-eye[2]),d=dot(vectors.front)
  return d<.2?null:[(1+dot(vectors.right)*lens[0]/d)*innerWidth/2,(1-dot(vectors.up)*lens[1]/d)*innerHeight/2]
 }
}
function scene(L,player,people,route,top,t,yaw,pitch,menu){
 let scale=min(devicePixelRatio,1.6,2100/innerWidth)
 if(canvas.width!==round(innerWidth*scale)||canvas.height!==round(innerHeight*scale)){
 canvas.width=round(innerWidth*scale);canvas.height=round(innerHeight*scale);gl.viewport(0,0,canvas.width,canvas.height)}
 gl.clearColor(.55,.69,.82,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 if(menu)camera([15*sin(t*.07),-15*cos(t*.07),4.25],-t*.07,-.24)
 else if(top)camera([0,-2,max(29,29*innerHeight/innerWidth)],0,-1.51)
 else camera([...player,1.67],yaw,pitch)
 batch(fixed,top&&!menu?staticSize:roofSize);mesh=[]
 exits.forEach(([x,y],i)=>{
  let k=L.closed===i?'ff6247':'58ffcf'
  for(let s of [-1,1])box(x+s*1.38,y,0,.08,.49,3.12,k)
  box(x,y,3.02,2.8,.51,.13,k)
  if(L.closed===i)for(let j=0;j<6;j++)box(x,y,.2+j*.49,2.75,.24,.19,k)
  ring(x,y,.04,1.35,.12,k,32)
  if(i===L.hazard&&L.alarm){
   for(let j=0;j<5;j++)ring(x,y,.032,1.6+j*.23,.055,'ff925c',36)
  }
 })
 people.forEach((p,i)=>{if(!p.done){person(p.pos,p.joined?'54dcc0':'ffbc57',p.joined?t*8+i:0)
 if(!p.joined)ring(...p.pos,.038,.92+.09*sin(t*3),.08,'ffbf58',24)}})
 for(let i=1;i<route.length;i++){
  let a=route[i-1],b=route[i],d=dist(a,b)
  for(let j=t*1.6%.77;j<d;j+=.77)box(a[0]+(b[0]-a[0])*j/d,a[1]+(b[1]-a[1])*j/d,.055,.32,.26,.027,'41ffda',-Math.atan2(b[0]-a[0],b[1]-a[1]))
 }
 if(top&&!menu){person(player,'fafaff',0);ring(...player,.062,.66,.13,'ffffff',20)}
 upload(moving,gl.DYNAMIC_DRAW);batch(moving,mesh.length/6)
}
