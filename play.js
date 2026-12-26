import {sights} from './land.js?v=bally2'
import * as T from 'three'
import {world,random,smooth} from './world.js?v=bally2'
import {point,along,distance,direction,angleDiff,navigation} from './navigation.js?v=bally2'
import {tennisBall,fetchStick} from './keepsakes.js?v=bally2'
import {walkingSpeed} from './retriever.js?v=bally2'
const {abs,min,max,sin,cos,PI}=Math
const {damp,clamp}=T.MathUtils
const {height,path}=world
const stops=[
 [0,''],[22.25,'I knew I left Bally here!',sights.bally],[29,'That’s Hazel. She hides her acorns here.',sights.hazel],
 [36,'Here’s where I sit and watch the butterflies.',sights.butterflies],[46.25,'I saved a spot for Teddy under the flowers.',sights.teddy],
 [58,'Willow visits the far bank when the sun gets low.',sights.willow],[69,'Stay with me a little longer. We can go around again.']
]
const $=id=>document.getElementById(id)
const movement=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD']
const trail=s=>point(path(s)+.15,s)
function lead(s){
 const D=s+2.86,shift=at=>smooth(3.2,0,abs(s-at))
 return point(path(D)+.065*sin(D*1.35)+.295*shift(29)+.025*shift(22.25)-.175*shift(58)-.12*shift(46.25),D)
}
export function play(scene,dog,camera,look,wake,resetPad=()=>{}){
 const nav=navigation(),held=new Set()
 const ball=new T.Group()
 tennisBall(ball,random(771))
 ball.scale.setScalar(.6)
 const stick=fetchStick()
 ball.name='Fetch ball';stick.name='Fetch stick'
 ball.visible=stick.visible=false
 scene.add(ball,stick)
 let toy=ball
 const hiddenBall=scene.getObjectByName('Old tennis ball')
 let collected=false,nearTime=0
 const projected=new T.Vector3()
 function nearby(){
   return !collected&&!fetching&&distance(player,sights.bally)<3.65
 }
 function inventory(found){
   collected=found
   nearTime=0
   if(hiddenBall)hiddenBall.visible=!found
   $('collect').hidden=true
   $('ball').hidden=!found
   $('fetch').title=found?'Choose Bally or Stick':'Fetch Stick'
 }
 function collect(){
   if(!nearby())return false
   choose(false)
   inventory(true)
   ui()
   look.hint?.('Bally added to Fetch')
   return true
 }
 $('collect').onclick=collect
 look.pick=(x,y)=>{
   if(!nearby())return false
   const b=sights.bally
   camera.updateMatrixWorld()
   projected.set(b.x,b.y,-b.s).project(camera)
   if(Math.abs(projected.z)>1)return false
   const radius=Math.max(26,.07*innerHeight*camera.projectionMatrix.elements[5]/Math.max(.45,distance(player,b)))
   return Math.hypot((projected.x+1)*innerWidth/2-x,(1-projected.y)*innerHeight/2-y)<radius&&collect()
 }
 inventory(false)
 const onGround=p=>new T.Vector3(p.x,height(p.x,p.s)+(toy===stick?.027:.066),-p.s)
 const grip=new T.Quaternion(),up=new T.Vector3(0,1,0),toyMenu=$('toys')
 function choose(open){
   toyMenu.hidden=!open
   $('fetch').setAttribute('aria-expanded',String(open))
   if(open)$(collected?'ball':'stick').focus()
 }
 addEventListener('pointerdown',e=>{if(!toyMenu.hidden&&!toyMenu.contains(e.target)&&!$('fetch').contains(e.target))choose(false)})
 addEventListener('focusin',e=>{if(!toyMenu.hidden&&!toyMenu.contains(e.target)&&e.target!==$('fetch'))choose(false)})
 let player,pet,step,heading,speed,pace,goal,pose,going,guided,calling,fetching,settled
 let foot=0,eye=0,stop,progress,waiting,restTime,stay,manualAngle=0
 const key=(a,b)=>Number(held.has(a)||held.has(b))
 function ui(){
   document.body.classList.toggle('walking',going)
   const line=stop===1&&collected?'Let’s play with Bally!':stops[stop][1]
   const atStop=waiting&&!fetching&&!stay&&distance(player,pet)<4.4
   $('speech').textContent=atStop&&!(stop===1&&toy.visible)?line:''
   $('walk').querySelector('span').textContent=going?'Pause':player.s>=69?'Walk again':player.s===0?'Follow me':'Show me'
   for(const name of ['sit','lie','paw','call','fetch']){
     const pressed=name==='call'?calling:name==='fetch'?!!fetching:pose===name
     $(name).setAttribute('aria-pressed',String(pressed))
   }
   $('fetch').disabled=!!fetching
   $('fetch').querySelector('span').textContent=fetching?'Fetching…':'Fetch'
   wake()
 }
 function visit(index){
   resetPad()
   choose(false)
   step=clamp(Math.trunc(index)||0,0,stops.length-1)
   if(step===0)inventory(false)
   player=trail(stops[step][0]);pet=lead(player.s);goal=pet
   const sight=stops[step][2]
   heading=sight?direction(pet,sight):direction(player,pet)+1.28
   eye=height(player.x,player.s);foot=player.s
   speed=pace=0;going=calling=false;guided=true;settled=!sight
   stop=step;progress=player.s;waiting=true;restTime=0;stay=false
   fetching=null;pose=step===3?'sit':'';toy.visible=false
   held.clear();look.center(true);ui()
 }
 function resumeRoute(){
   if(!calling)return
   calling=stay=false
   goal=lead(progress)
   settled=false
 }
 function cancel(){
   calling=false
   if(fetching){fetching=null;toy.visible=false}
   pose='';stay=false
 }
 function toggle(){
   resetPad()
   resumeRoute()
   if(going){going=false;ui();return}
   if(player.s>=69){visit(0)}
   step=stops.findIndex(([s],i)=>i>0&&s>player.s+.01)
   if(step<0)step=stops.length-1
   for(const code of movement)held.delete(code)
   going=guided=true
   look.center();ui()
 }
 function command(name){
   resetPad()
   if(name==='call'){
     if(calling){resumeRoute();ui();return}
     cancel()
     going=guided=settled=false
     for(const code of movement)held.delete(code)
     calling=stay=true
     goal=nav.destination(player,1.67,direction(player,pet))
     look.release()
     look.center()
   }else if(name==='ball'||name==='stick'){
     if(fetching||name==='ball'&&!collected)return
     const dest=nav.destination(player,7.4,look.bearing)
     if(distance(dest,player)<1)return
     toy.visible=false
     toy=name==='stick'?stick:ball
     pose='';calling=going=guided=settled=stay=false;held.clear()
     const start=camera.position.clone().add(new T.Vector3(.26,-.32,-.56).applyQuaternion(camera.quaternion))
     const end=onGround(dest)
     fetching={dest,start,end,yaw:-direction(player,dest),time:0,phase:'throw',age:0}
     toy.visible=true;toy.position.copy(start)
     look.center()
   }else{
     const next=pose===name?'':name
     cancel()
     pose=next;going=guided=settled=false;held.clear()
     goal=pet;stay=!!pose
   }
   ui()
 }
 let input={forward:0,right:0,run:0}
 function manual(){
   resumeRoute()
   going=guided=false
   look.takeControl()
   ui()
 }
 function steer(next){
   const active=next.forward||next.right
   if(active&&!moving())manual()
   const wasMoving=moving()
   input=next
   if(wasMoving&&!moving())ui()
 }
 function press(e){
   if(e.altKey||e.ctrlKey||e.metaKey||$('walk').disabled)return
   if(!toyMenu.hidden){
     if(e.code==='Escape'){choose(false);$('fetch').focus();return}
     if(['ArrowLeft','ArrowRight'].includes(e.code)){
       e.preventDefault();$(collected&&e.code==='ArrowLeft'?'ball':'stick').focus();return
     }
     if(e.code!=='Tab'&&e.code!=='Space'&&e.code!=='Enter')choose(false)
   }
   if(movement.includes(e.code)){
     e.preventDefault()
     if(e.repeat)return
     if(!moving())manual()
     held.add(e.code)
   }else if(!e.repeat){
     if(e.code==='ShiftLeft'||e.code==='ShiftRight')held.add(e.code)
     if(e.code==='KeyE')collect()
     if(e.code==='KeyC')command('call')
     if(e.code==='Space'&&e.target?.tagName!=='BUTTON'){e.preventDefault();toggle()}
   }
 }
 const moving=()=>!!(input.forward||input.right)||movement.some(code=>held.has(code))
 addEventListener('keydown',press)
 addEventListener('keyup',e=>{held.delete(e.code);if(movement.includes(e.code)&&!moving())ui()})
 const clearInput=()=>{held.clear();resetPad()}
 addEventListener('blur',clearInput)
 $('fetch').onclick=()=>{if(!fetching)choose(toyMenu.hidden)}
 for(const name of ['sit','lie','paw','call','ball','stick','walk']){
   $(name).onclick=()=>{choose(false);$(name).blur();name==='walk'?toggle():command(name)}
 }
 addEventListener('hashchange',()=>visit(Number(location.hash.slice(1))))
 visit(Number(location.hash.slice(1)))

 function walk(dt){
   const f=input.forward+key('ArrowUp','KeyW')-key('ArrowDown','KeyS')
   const r=input.right+key('ArrowRight','KeyD')-key('ArrowLeft','KeyA')
   const fast=key('ShiftLeft','ShiftRight')
   const paceLimit=fast?2.95:walkingSpeed+(2.95-walkingSpeed)*input.run
   const old=player
   if(f||r){
     manualAngle=look.bearing+Math.atan2(r,f)
     speed=damp(speed,paceLimit*min(1,Math.hypot(r,f)),10,dt)
     player=nav.step(player,speed*dt,manualAngle)

   }else if(going){
     const left=stops[step][0]-player.s
     const offset=player.x-trail(player.s).x
     const joining=abs(offset)>.55
     const keepUp=clamp((pet.s-player.s-.82)*1.65,.43,paceLimit)
     const speedLimit=joining?min(1.7,paceLimit):min(keepUp,Math.sqrt(max(0,left)*4.3))
     speed=damp(speed,speedLimit,4,dt)
     if(joining){
       const target=nav.next(player,trail(player.s))
       player=nav.step(player,min(distance(player,target),dt*speed),direction(player,target))
     }else{
       const slope=direction(trail(player.s),trail(player.s+.15))
       player=trail(min(stops[step][0],player.s+dt*speed*cos(slope)))
       player.x+=offset*Math.exp(-dt*5)
       if(left<.012){
         if(step===0)inventory(false)
   player=trail(stops[step][0]);going=false;speed=0
         ui()
       }
     }
   }else speed=damp(speed,0,12,dt)
   foot+=distance(old,player)
 }

 // Only observe the walker's position. The dog has his own route,
 // stops and gait, matching the walker’s speed along the trail.
 function guide(dt){
   const separation=distance(player,pet)
   if(fetching||calling)return
   if(stay){
     if(separation<5&&(!going||player.s<pet.s-.85))return
     stay=false;pose=''
   }
   if(waiting){
     if(stop===stops.length-1||player.s<progress+(stop===0?.34:.63)){
       if(separation>6.8){
         waiting=false;settled=false;pose=''
         stop=max(1,stop)
         ui()
       }else return
     }else{
       stop++;waiting=false;settled=false;pose='';ui()
     }
   }
   const end=stops[stop][0]
   const ahead=progress+2.86-player.s
   // Walk a few paces ahead, wait on the trail, or come check in
   // if the two become separated. Catch up at a gallop if needed.
   const leadSpeed=max(walkingSpeed,speed)
   let rate=leadSpeed
   if(ahead>6.5)rate=-1.48
   else if(ahead>4.05||separation>5.3)rate=0
   else if(ahead>3.32)rate=.72
   else if(ahead<2.65)rate=min(3.8,leadSpeed+(2.65-ahead)*2.65)
   // Slow to the stride of the Sniff clip on the last few metres.
   if(stops[stop][2]===sights.bally&&rate>0){
     const approach=smooth(5.5,4.2,sights.bally.s-pet.s)
     rate=min(rate,leadSpeed+(.83-leadSpeed)*approach)
   }
   progress=min(end,progress+rate*dt)
   goal=lead(progress)
   if(progress===end&&distance(pet,goal)<.13){
     waiting=true
     if(stop===3)pose='sit'
     ui()
   }
 }

 function animate(t,dt){
   let mode='move',target=goal
   const limit=fetching?3.55:3.9
   const game=fetching
   if(game){
     game.time+=dt;game.age+=dt
     if(game.phase==='throw'){
       const u=min(1,game.time/1.26)
       toy.position.lerpVectors(game.start,game.end,u)
       toy.position.y+=4*u*(1-u)*1.48
       if(u===1)toy.position.y+=(toy===stick?.065:.21)*abs(sin((game.time-1.26)*13))*Math.exp(-5*(game.time-1.26))
       if(toy===stick)stick.rotation.set(.37*sin(PI*u),game.yaw+PI*2*u,.34*sin(4*PI*u),'YXZ')
       else ball.rotation.x-=dt*10
       target=along(game.dest,.64,direction(game.dest,pet))
       if(distance(pet,game.dest)<.74&&game.time>1.41){
         game.phase='pick';game.age=0;game.origin=pet
       }
     }
     if(game.phase==='pick'){
       target=game.origin;mode='pickup'
       if(game.age>.62){game.phase='bring';game.age=0}
     }
     if(game.phase==='bring'){
       mode='carry'
       target=along(player,1.96,direction(player,pet))
       if(distance(pet,player)<2.06&&game.age>.38){
         game.phase='drop';game.age=0;game.origin=pet
         game.start=toy.position.clone()
         game.release=toy.quaternion.clone()
         game.end=onGround(along(pet,.91,direction(pet,player)))
       }
     }
     if(game.phase==='drop'){
       target=game.origin;mode='stand'
       const u=min(1,game.age/.36)
       toy.position.lerpVectors(game.start,game.end,u*u)
       if(toy===stick){
         grip.setFromAxisAngle(up,PI-heading+.28)
         stick.quaternion.slerpQuaternions(game.release,grip,u)
       }
       if(u===1)toy.position.y+=(toy===stick?.035:.09)*abs(sin((game.age-.36)*17))*Math.exp(-6*(game.age-.36))
       if(game.age>.79){fetching=null;goal=pet;ui()}
     }
   }

   const gap=distance(pet,target),face=direction(pet,player)
   const cruising=!stay&&!game&&!waiting&&gap<.4&&gap>.016&&progress<stops[stop][0]&&progress+2.86>pet.s
   const destination=nav.next(pet,target)
   let desired=gap>.055?direction(pet,destination):heading
   if(cruising)desired=direction(lead(progress),lead(progress+.26))
   if(gap<.15&&!game&&!cruising)restTime+=dt
   else restTime=0
   const idle=!game&&(waiting||stay||restTime>.74)
   if(game?.phase==='pick')desired=direction(pet,game.dest)
   if(game?.phase==='drop'||game?.phase==='bring'&&gap<.28)desired=face
   // Once at a landmark, face the same point the player is being shown.
   // Preserve the separate player-facing stance for commands and fetch.
   const sight=waiting&&!stay&&!game&&gap<.17&&distance(pet,lead(progress))<.2?stops[stop][2]:null
   if(sight)desired=direction(pet,sight)
   else if(calling&&gap<.17)desired=face
   else if(idle&&gap<.17&&!settled){
     // Choose the shorter turn and let the head finish the glance.
     const side=angleDiff(face,heading)<0?1:-1
     desired=face+side*(pose?.26:.48)
     if(abs(angleDiff(face,heading))<.5)desired=heading
   }
   if(pose&&dog.resting&&gap<.17)desired=heading
   if(settled&&!pose){mode='guide';desired=heading}
   if(idle&&gap<.17&&abs(angleDiff(desired,heading))<(sight&&pose?.035:.17)){
     mode=pose||(sight?'show':settled?'guide':'stand')
   }
   const turn=angleDiff(desired,heading)
   const rate=idle?min(1.56,abs(turn)*3.9):pace<.44?2.16:3.1
   const delta=clamp(turn,-dt*rate,dt*rate)
   if(!dog.resting)heading+=delta
   const velocity=min(limit,gap*5.4)
   pace=damp(pace,velocity*max(0,cos(turn)),7.4,dt)
   let stride=0
   if(!dog.resting&&gap>.012){
     const length=min(distance(pet,destination),dt*pace*max(0,cos(turn)))
     stride=dt>0?length/dt:0
     pet=along(pet,length,direction(pet,destination))
   }
   
   if(!game&&!stay&&!waiting&&stops[stop][2]===sights.bally&&
      pet.s>sights.bally.s-5&&target.s>pet.s&&mode==='move')mode='track'
   else if(cruising&&abs(turn)<.1&&pace>.94)mode='guide'
   dog(pet.x,height(pet.x,pet.s),-pet.s,heading,t,progress,stride,direction(player,pet),dt,mode,calling&&mode==='stand'?look.cursor:null,sight)
   heading=dog.heading
   if(dog.pawDone&&pose==='paw'){pose='sit';ui()}
   if(toy===stick&&(game?.phase==='pick'||game?.phase==='bring')){
     grip.setFromAxisAngle(up,PI-heading)
     stick.quaternion.slerp(grip,game.phase==='pick'?smooth(.25,.58,game.age):1)
   }
   if(game?.phase==='pick')toy.position.lerpVectors(game.end,dog.mouth,smooth(.25,.58,game.age))
   if(game?.phase==='bring')toy.position.copy(dog.mouth)
 }

 function frame(t,dt,elapsed){
   walk(dt);guide(dt);animate(t,dt)
   const {x,s}=player
   const phase=foot*PI/.72,bob=min(1.5,speed)
   eye=damp(eye,(height(x,s-.14)+height(x,s+.14)+height(x,s)*2)/4,11,dt)
   camera.position.set(x+.04*sin(phase)*bob+.018*sin(.83*t),eye+1.16+.023*sin(phase*2)*bob+.009*sin(2*t),-s)
   const focus=max(smooth(3,0,abs(s-29)),smooth(3,0,abs(s-22.25)))
   const hazelPan=.18-.108*smooth(.84,.5,camera.aspect)
   const frameFriends=(hazelPan*smooth(3,0,abs(s-29))+.19*smooth(3,0,abs(s-58)))*smooth(1.66,.82,camera.aspect)
   const pan=.18*min(1,camera.aspect)*(.75+.25*cos(s*.27))*(1-focus)-.132*focus+frameFriends+.051*smooth(1,.55,camera.aspect)*smooth(2.5,0,abs(s-22.25))
   const target=fetching?.phase==='throw'?fetching.dest:guided&&going?lead(s):pet
   const range=distance(player,target)
   const focusHeight=calling ? .59 : pose==='lie' ? .23 : toy.visible&&!fetching ? .19 : .42
   const pitch=guided&&!pose ? -.167 : clamp(Math.atan2(height(target.x,target.s)+focusHeight-eye-1.16,max(range,1.25)),-.6,-.13)
   const bearing=direction(player,target)+(guided?pan:0)
   const turning=look.update(camera,elapsed,bearing,pitch+.005*sin(2*phase+.4)*bob+.004*cos(t*1.53),.007*sin(phase+.8)*bob+.002*sin(t))
   nearTime=nearby()&&!going?nearTime+dt:0
   if($('collect').hidden!==(nearTime<1.8))$('collect').hidden=nearTime<1.8
   return {s,speed,foot,turning}
 }
 return {frame,clearInput,steer,get going(){return going}}
}
