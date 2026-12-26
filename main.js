import {mobile,thumbstick,adaptiveScale} from './mobile.js?v=bally2'
import {makeWildlife} from './wildlife.js?v=bally2'
import {freeLook} from './look.js?v=bally2'
import {makeLitter} from './detritus.js?v=bally2'
import {makeLife} from './life.js?v=bally2'
import {makeKeepsakes} from './keepsakes.js?v=bally2'
import * as T from 'three'
import {terrain,world} from './world.js?v=bally2'
import {makeTrees} from './forest.js?v=bally2'
import {lighting,attachGI,indirect} from './light.js?v=bally2'
import {lens} from './lens.js?v=bally2'
import {stream} from './stream.js?v=bally2'
import {makePlants} from './plants.js?v=bally2'
import {makeRetriever} from './retriever.js?v=bally2'
import {play} from './play.js?v=bally2'
import {makeAudio} from './audio.js?v=audio3'
const $=q=>document.getElementById(q),{min,max}=Math
let progress=0
function advance(value){
 if(value<=progress||document.body.classList.contains('failed'))return
 progress=Math.round(value)
 $('progress').setAttribute('aria-valuenow',progress)
 $('fill').style.width=progress+'%'
}
function failed(error){
 console.error(error)
 document.body.classList.add('failed')
 $('status').textContent='The trail couldn’t load. Please refresh to try again.'
}
const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.045,130)
if(mobile){
 document.body.classList.add('mobile')
 $('view').ariaLabel='Drag the thumbstick to walk. Push to its edge to run. Swipe to look around or double tap to face Sunny.'
 $('keys').innerHTML='<svg viewBox="0 0 24 24"><path d="M3 7h5m5 0h8M3 17h9m5 0h4"/><circle cx="10.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/></svg>'
 $('phone-options').append($('sound'),$('music'),$('gi'),$('full'))
}
$('full').hidden=!document.fullscreenEnabled||!document.documentElement.requestFullscreen
let resolution=1
const adapt=adaptiveScale(scale=>{resolution=scale;resize()})
const renderer=new T.WebGLRenderer({canvas:$('view'),powerPreference:'high-performance'})
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
renderer.debug.onShaderError=(gl,p,v,f)=>failed(gl.getShaderInfoLog(f)||gl.getShaderInfoLog(v))
function resize(){
 let a=innerWidth/innerHeight
 const budget=mobile?660000:1880000
 const ratio=mobile?min(1.55,devicePixelRatio):max(1.2,devicePixelRatio)
 renderer.setPixelRatio(resolution*min(ratio,Math.sqrt(budget/(innerWidth*innerHeight))))
 renderer.setSize(innerWidth,innerHeight)
 camera.aspect=a;camera.fov=(mobile&&a>1.5?61:52)+max(0,1.35-a)*29;camera.updateProjectionMatrix()
}
resize();addEventListener('resize',resize)
const audio=makeAudio({mobile})
const resetPad=mobile?thumbstick($('joystick'),state=>game?.steer(state)):()=>{}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){look.release();game?.clearInput()}
 prev=performance.now()
})
let frozen=false,t=0,prev=0,quiet,game
const look=freeLook($('view'),$('center'),wake,$('notice'))
const controls=$('controls')
function dragHelp(){
 $('mouse-help').textContent='Drag or swipe to look around. Double tap to face the dog.'
}
if(!$('view').requestPointerLock)dragHelp()
document.addEventListener('pointerlockerror',dragHelp)
function toggleControls(){
 if(controls.open){controls.close();return}
 look.release()
 game?.clearInput()
 controls.showModal()
}
$('keys').onclick=toggleControls
controls.onclose=()=>{$('keys').blur();wake()}
controls.onclick=e=>{
 if(e.target!==controls)return
 const r=controls.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)controls.close()
}
addEventListener('keydown',e=>{
 if(e.key==='?'&&!e.repeat&&!$('walk').disabled&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
   e.preventDefault();toggleControls()
 }
 if(controls.open)e.stopImmediatePropagation()
},true)
$('gi').onclick=()=>{
 indirect.value=1-indirect.value
 $('gi').setAttribute('aria-pressed',!!indirect.value)
 $('gi').title=indirect.value?'Diffuse bounce on (G)':'Diffuse bounce off (G)'
 $('gi').blur()
 wake()
}
function wake(){
 document.body.classList.remove('quiet')
 clearTimeout(quiet)
 if(game?.going)quiet=setTimeout(()=>document.body.classList.add('quiet'),2200)
}
$('music').onclick=()=>{
 const on=audio.toggle('music')
 $('music').setAttribute('aria-pressed',String(on))
 $('music').ariaLabel=on?'Mute music':'Turn music on'
 $('music').blur()
}
$('sound').onclick=()=>{let on=audio.toggle();$('sound').setAttribute('aria-pressed',on);$('sound').ariaLabel=on?'Mute sound':'Turn sound on'}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
document.onfullscreenchange=()=>{$('full').setAttribute('aria-pressed',!!document.fullscreenElement);$('full').ariaLabel=document.fullscreenElement?'Exit fullscreen':'Enter fullscreen';resize()}
addEventListener('keydown',e=>{
 if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||$('walk').disabled)return
 if(e.code==='KeyP'){frozen=!frozen;wake()}
 if(e.code==='KeyH')document.body.classList.toggle('clean')
 if(e.code==='KeyG')$('gi').click()
 if(e.code==='KeyF')$('full').click()
 if(e.code==='KeyN')$('music').click()
 if(e.code==='KeyM')$('sound').click()
})
addEventListener('pointermove',wake)
async function start(){
 let resolveReady
 const ready=new Promise(r=>resolveReady=r)
 const manager=T.DefaultLoadingManager
 // Keep one item pending until all scene builders have registered their maps.
 manager.itemStart('scene')
 manager.onLoad=resolveReady
 manager.onProgress=(_,done,total)=>advance(12+47*done/total)
 advance(5)
 await paint()
 const light=lighting(scene),trees=makeTrees(scene),animals=makeWildlife(scene)
 terrain(scene)
 advance(12)
 const plants=makePlants(scene,world),dog=await makeRetriever(scene)
 advance(60)
 const lights=await light,wind=await trees,water=stream(scene,lights.sky),draw=lens(renderer,lights)
 const litter=makeLitter(scene,world)
 const life=makeLife(scene,world),wildlife=await animals
 const toys=makeKeepsakes(scene,world)
 game=play(scene,dog,camera,look,wake,resetPad)
 manager.itemEnd('scene')
 await ready
 manager.onLoad=manager.onProgress=undefined
 advance(65)
 await attachGI(scene,lights,fraction=>advance(65+25*fraction))
 advance(92)
 await paint()
 let count=0,lastPosition=-1,lastFrame=0
 function frame(now){
   if(mobile){
     if(document.hidden||now-lastFrame<1000/60-1){requestAnimationFrame(frame);return}
     if(lastFrame&&!controls.open&&!frozen)adapt((now-lastFrame)*.001)
     lastFrame=now
   }
   const elapsed=min(.1,(now-prev)*.001),dt=frozen?0:elapsed;prev=now
   if(controls.open){requestAnimationFrame(frame);return}
   t+=dt
   const {s,speed,foot,turning}=game.frame(t,dt,elapsed)
   camera.updateMatrixWorld()
   litter(s)
   plants(t,s);wind(t);lights.move(camera,s);audio.update(t,s,frozen?0:speed,foot,camera.rotation.y);life(t,s);wildlife(t);toys(t,s)
   renderer.shadowMap.needsUpdate=!mobile||count%2===0
   const refresh=mobile ? count%3===0 || (turning&&count%2===1) :
     count%2===0||turning||Math.abs(lastPosition-s)>.045
   if(refresh)lastPosition=s
   water(renderer,camera,t,refresh)
   count++
   draw(scene,camera)
   if(count===1){
     advance(100)
     setTimeout(()=>{
       if(document.body.classList.contains('failed'))return
       document.body.classList.add('ready')
       $('walk').disabled=false
     },290)
   }
   requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
start().catch(failed)
