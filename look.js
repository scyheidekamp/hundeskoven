// Free look keeps an absolute bearing even as the path curves underneath you.
const halfPi = Math.PI / 2 - .001
const clamp = pitch => Math.max(-halfPi, Math.min(halfPi,pitch))
const wrap = a => Math.atan2(Math.sin(a),Math.cos(a))
const directions = {KeyI:[0,1],KeyK:[0,-1],KeyJ:[-1,0],KeyL:[1,0]}
export function freeLook(canvas,reset,wake,notice){
 let bearing=0,tilt=0,mode='follow',instantCenter=true,drag=null,lastTap
 let turned=false,noticeTimer
 const keys=new Set()
 const cursor={x:0,y:0}
 const captured=()=>document.pointerLockElement===canvas
 function hint(text){
   if(!notice)return
   clearTimeout(noticeTimer)
   notice.textContent=text
   if(text)noticeTimer=setTimeout(()=>notice.textContent='',2600)
 }
 function takeControl(){
   mode='free'
   reset.hidden=false
 }
 function rotate(x,y){
   if(!x&&!y)return
   takeControl()
   bearing=wrap(bearing+x)
   tilt=clamp(tilt+y)
   turned=true
 }
 function center(instant=false){
   keys.clear()
   drag=null
   lastTap=null
   reset.hidden=true
   instantCenter=instant||matchMedia('(prefers-reduced-motion: reduce)').matches
   mode=instantCenter?'follow':'return'
   wake()
 }
 function release(){
   keys.clear()
   cursor.x=cursor.y=0
   drag=lastTap=null
   if(captured())document.exitPointerLock()
 }
 reset.onclick=()=>{reset.blur();center()}
 const fallback=()=>hint('Drag to look around or use I J K L')
 document.addEventListener('pointerlockerror',fallback)
 document.addEventListener('pointerlockchange',()=>{
   drag=null
   if(captured())takeControl()
   hint(captured()?'Press Esc to release the mouse':'')
   wake()
 })
 document.addEventListener('mousemove',e=>{
   if(captured())rotate(e.movementX*.00235,-e.movementY*.00235)
   else if(!drag){
     cursor.x=2*e.clientX/innerWidth-1
     cursor.y=1-2*e.clientY/innerHeight
   }
 })
 canvas.onpointerdown=e=>{
   if(drag||e.button!==0||(!e.isPrimary&&e.pointerType!=='touch'))return
   wake()
   if(captured()){release();return}
   canvas.setPointerCapture(e.pointerId)
   drag={x:e.clientX,y:e.clientY,id:e.pointerId,moved:false}
 }
 canvas.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId||captured())return
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(!drag.moved&&Math.hypot(dx,dy)<3)return
   const scale=Math.min(.008,Math.max(.003,3.8/innerWidth))
   rotate(-dx*scale,dy*scale)
   drag.x=e.clientX;drag.y=e.clientY;drag.moved=true
 }
 canvas.onpointerup=async e=>{
   if(!drag||drag.id!==e.pointerId)return
   const tap=!drag.moved
   drag=null
   if(!tap){lastTap=null;return}
   if(api.pick?.(e.clientX,e.clientY)){lastTap=null;return}
   if(e.pointerType==='mouse'&&canvas.requestPointerLock){
     try{await canvas.requestPointerLock()}catch{fallback()}
   }else if(lastTap&&e.timeStamp-lastTap.timeStamp<360&&Math.hypot(e.clientX-lastTap.clientX,e.clientY-lastTap.clientY)<30){
     center()
   }else{
     lastTap=e
     if(e.pointerType==='mouse')fallback()
   }
 }
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{
   if(drag?.id===e.pointerId){drag=null;lastTap=null}
 }
 addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||!document.body.classList.contains('ready'))return
   if(e.code==='Escape'&&captured())release()
   if(e.code==='KeyR'&&!e.repeat)center()
   if(!directions[e.code]||e.repeat)return
   keys.add(e.code)
   const [x,y]=directions[e.code]
   rotate(x*.035,y*.035)
   wake()
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 addEventListener('blur',release)
 function update(camera,dt,heading,elevation,roll){
   if(keys.size){
     const x=Number(keys.has('KeyL'))-Number(keys.has('KeyJ'))
     const y=Number(keys.has('KeyI'))-Number(keys.has('KeyK'))
     rotate(x*dt*1.85,y*dt*1.38)
   }
   if(mode!=='free'){
     const k=mode==='follow'&&instantCenter?1:1-Math.exp(-(mode==='follow'?10:7)*dt)
     instantCenter=false
     bearing=wrap(bearing+wrap(heading-bearing)*k)
     tilt+=(elevation-tilt)*k
     if(Math.abs(wrap(heading-bearing))+Math.abs(elevation-tilt)<.003)mode='follow'
   }
   camera.rotation.set(tilt,-bearing,roll,'YXZ')
   const moving=turned||mode==='return'
   turned=false
   return moving
 }
 const api={cursor,center,update,takeControl,release,hint,get bearing(){return bearing},get free(){return mode==='free'}}
 return api
}
