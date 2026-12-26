import {mobile,asset} from './mobile.js?v=bally2'
import {sights} from './land.js?v=bally2'
import {footwork} from './footwork.js?v=bally2'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {world,smooth} from './world.js?v=bally2'
const {sin,cos,PI}=Math
function contact(scene,w,h){
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{amount:{value:1}},
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 v;uniform float amount;void main(){
     vec2 q=v-.5;
     gl_FragColor=vec4(.003,.002,.001,exp(-dot(q,q)*19.)*amount);
   }`
 })
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h).rotateX(-PI*.5),mat)
 scene.add(mesh)
 return (x,z,heading,opacity)=>{
   mesh.position.set(x,world.height(x,-z)+.012,z)
   mesh.rotation.y=-heading
   mat.uniforms.amount.value=opacity
 }
}
const scale=.594
const trotRate=.5
// Measured from the backward motion of the planted paws in the source clip.
export const walkingSpeed=3.43*scale*trotRate
const gallopSpeed=2.38

function coatLight(coat){
 coat.map.anisotropy=mobile?2:8
 coat.normalScale.set(1.13,1.13)
 coat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader
     .replace('#include <map_fragment>',`
       #include <map_fragment>
       vec3 original=diffuseColor.rgb;
       float hair=smoothstep(.04,.31,original.r);
       diffuseColor.rgb=mix(original,mix(original,vec3(original.r)*vec3(1.,.88,.724),.46)*vec3(1.34,1.28,1.16),hair);`)
     .replace('#include <opaque_fragment>',`
        vec3 eyeDir=normalize(vViewPosition);
        vec3 back=directionalLights[0].direction;
        float scatter=pow(clamp(1.-abs(dot(normal,eyeDir)),0.,1.),3.8)*smoothstep(-.25,.12,dot(normal,back));
        outgoingLight+=hair*diffuseColor.rgb*directionalLights[0].color*scatter*.126;
        #include <opaque_fragment>`)
 }
}
export async function makeRetriever(scene){
 const gltf=await new GLTFLoader().loadAsync(asset('Hundeskoven-Golden.glb?pant=chin'))
 const model=gltf.scene
 let pet
 model.traverse(o=>{
   if(!o.isSkinnedMesh)return
   o.castShadow=o.receiveShadow=true
   o.frustumCulled=false
   if(o.material.name==='Golden_Coat')pet=o
 })
 coatLight(pet.material)
 const breeze=feathers(pet)
 model.scale.setScalar(scale)
 scene.add(model)
 const mixer=new T.AnimationMixer(model)
 const clips=Object.fromEntries(gltf.animations.map(c=>[c.name,c]))
 const action=name=>mixer.clipAction(clips[name]).play()
 const idle=action('Idle'),trot=action('Trot'),sniff=action('Sniff'),bow=action('Play_Bow')
 const gallop=action('Gallop'),sit=action('Sit'),seated=action('Sit_Idle')
 const down=action('Lie_Down'),lying=action('Lie_Idle')
 sit.paused=down.paused=bow.paused=true
 // Hold the nose near the ball, without the walking steps in Sniff.
 const pickup=mixer.clipAction(clips.Sniff.clone()).play()
 pickup.paused=true
 pickup.time=.72
 // The source Look and Turn clips are pose libraries. Layer their rotation
 // offsets over the breathing and ear motion of the active clip.
 function pose(name,frame,bones){
   const clip=clips[name].clone()
   clip.tracks=clip.tracks.filter(t=>bones.test(t.name)&&t.name.endsWith('.quaternion'))
   T.AnimationUtils.makeClipAdditive(clip,0,clips[name],30)
   const layer=mixer.clipAction(clip).play()
   layer.paused=true
   layer.time=Math.min(clip.duration-.000001,frame/30)
   return layer
 }
 const turnBones=/^(pelvis|spine|neck|upperarm|forearm|hand|frontpaw|thigh|shin|foot|hindpaw)/
 const turnRight=pose('Turn',2,turnBones),turnLeft=pose('Turn',1,turnBones)
 const glanceLeft=pose('Look',1,/^(neck|head)/)
 const glance=pose('Look',2,/^(neck|head)/)
 const lift=pose('Look',3,/^(neck|head)/)
 const shadow=contact(scene,1.04,1.85)
 const paws=pet.skeleton.bones.filter(o=>/paw/i.test(o.name)).map(joint=>({joint,shade:contact(scene,.26,.33)}))
 const feet=footwork(model,paws)
 const v=new T.Vector3()
 const bone=name=>pet.skeleton.bones.find(b=>b.name===name)
 const head=bone('head'),jaw=bone('jaw'),tail=bone('tail01')
 // Transform the centre of a gripped ball from the golden's bind pose
 // into head coordinates. It then follows the animated neck and muzzle.
 const grip=new T.Vector3(.034,1.062,1.009).applyMatrix4(pet.skeleton.boneInverses[pet.skeleton.bones.indexOf(head)])
 const turnAxis=new T.Vector3(),adjust=new T.Quaternion(),parentRotation=new T.Quaternion()
 const openJaw=new T.Quaternion().fromArray(clips.Idle.tracks.find(track=>track.name==='jaw.quaternion').values)
 const compression=new T.Matrix4(),localRotation=new T.Matrix4()
 const rawJaw=jaw.quaternion.clone(),rawTail=tail.quaternion.clone()
 let blend=1,atBall=0,bowing=0,left=false,rest=0,dip=0,gripWeight=0,guided=1,returnAngle=0,attention=0
 const gaze=[bone('neck02'),head].map(joint=>({joint,raw:joint.quaternion.clone()}))
 let gazeYaw=0,gazePitch=0
 let tracking=0
 let previous='guide',pawTime=0
 function dog(x,y,z,heading,t,s,speed,theta,dt,mode='guide',cursor=null,sight=null){
   breeze.value=t
   const guide=mode==='guide'
   guided=T.MathUtils.damp(guided,guide?1:0,11,dt)
   // Lie_Down begins in a sit. A single reversible playhead allows a
   // command to change mid-transition without jumping between clips.
   const target=(mode==='sit'||mode==='paw')?1:mode==='lie'?2:0
   rest+=T.MathUtils.clamp(target-rest,-dt*(speed>.05?4.8:1.75),dt*1.14)
   const sitWeight=smooth(0,.15,rest),sitLoop=smooth(.82,1,rest)
   const lieWeight=smooth(1,1.15,rest),lieLoop=smooth(1.81,2,rest)
   sit.time=.21+Math.min(1,rest)*1.13
   down.time=.24+Math.max(0,rest-1)*1.44
   sit.setEffectiveWeight(sitWeight*(1-sitLoop))
   seated.setEffectiveWeight(sitLoop*(1-lieWeight))
   down.setEffectiveWeight(lieWeight*(1-lieLoop))
   lying.setEffectiveWeight(lieLoop)
   dog.resting=rest>.001
   dip=T.MathUtils.damp(dip,mode==='pickup'?1:0,8,dt)
   gripWeight=T.MathUtils.damp(gripWeight,mode==='carry'?1:0,12,dt)
   attention=T.MathUtils.damp(attention,mode==='stand'?1:0,6,dt)
   const look=1-smooth(.03,.93,speed)
   blend=T.MathUtils.damp(blend,look,look>blend?4.1:6.5,dt)
   const f=smooth(0,1,blend)
   // Use the animated walking sniff until Sunny plants his feet to turn.
   // The original Play_Bow clip then controls the entire body once.
   const remaining=sights.bally.s+z
   const trailScent=mode==='track'?smooth(4.8,3.85,remaining)*smooth(.03,.57,remaining):0
   tracking=T.MathUtils.damp(tracking,trailScent,9,dt)
   const teddy=46.25-s
   const search=Math.max(tracking,guided*smooth(4.2,3.2,teddy)*smooth(.23,1.15,teddy)*(1-smooth(1.18,1.78,speed)))
   const showingBall=mode==='show'&&sight===sights.bally
   atBall=showingBall||bowing>.001?atBall+dt:0
   const bowTime=Math.max(0,atBall-.64)
   const request=smooth(0,.26,bowTime)*smooth(clips.Play_Bow.duration,clips.Play_Bow.duration-.35,bowTime)
   bowing=T.MathUtils.damp(bowing,showingBall?request:0,14,dt)
   const play=bowing
   if(guide&&(f<.001||speed===0))left=Math.abs(s-22.25)<1.9
   let turn=heading
   if(guide){
     turn=T.MathUtils.lerp(heading,theta+(left?-1.41:1.28),f)
     if(previous!=='guide')returnAngle=Math.atan2(sin(dog.heading-turn),cos(dog.heading-turn))
     returnAngle*=Math.exp(-6*dt)
     turn+=returnAngle
   }
   previous=mode
   dog.heading=turn
   model.position.set(x,y,z)
   const ahead=world.height(x+.38*sin(turn),-z+.38*cos(turn))
   const behind=world.height(x-.35*sin(turn),-z-.35*cos(turn))
   const tilt=T.MathUtils.clamp((ahead-behind)/.73,-.13,.13)
   model.rotation.set(-tilt,PI-turn,0,'YXZ')
   model.position.y=.48*ahead+.52*behind+.003+.005*(1-f)+.011*lieWeight
   const pace=speed/walkingSpeed
   const run=smooth(1.55,2.1,speed)
   const fetch=.895*smooth(0,1,dip)*(1-sitWeight)
   const stand=1-sitWeight-fetch,travel=stand*(1-f),stride=travel*(1-search)
   trot.setEffectiveTimeScale(trotRate*pace).setEffectiveWeight(stride*(1-run))
   gallop.setEffectiveTimeScale(speed/gallopSpeed).setEffectiveWeight(stride*run)
   sniff.setEffectiveTimeScale(speed/(1.01*scale)).setEffectiveWeight(travel*search)
   idle.setEffectiveWeight(stand*f*(1-play))
   pickup.setEffectiveWeight(fetch)
   bow.time=Math.min(bowTime,clips.Play_Bow.duration-.000001)
   bow.setEffectiveWeight(stand*f*play)
   const glanceWeight=guided*stand*f*(1-play)
   const rightWeight=left?0:glanceWeight,leftWeight=left?glanceWeight:0
   turnRight.setEffectiveWeight(rightWeight)
   turnLeft.setEffectiveWeight(leftWeight)
   glance.setEffectiveWeight(1.42*rightWeight)
   glanceLeft.setEffectiveWeight(1.46*leftWeight)
   lift.setEffectiveWeight(.17*glanceWeight+.14*gripWeight+.41*attention)
   // The mixer only rewrites changed channels. Restore the unmodified
   // pose before evaluating again, including repeated frames at pause.
   feet.restore()
   tail.quaternion.copy(rawTail)
   jaw.quaternion.copy(rawJaw)
   for(const {joint,raw} of gaze)joint.quaternion.copy(raw)
   mixer.update(dt)
   // Bend the neck and head in model space, preserving the breathing pose.
   let yaw=cursor ? .61*cursor.x : 0,pitch=cursor ? .08+.31*cursor.y : 0
   if(sight){
     const dx=sight.x-x,ds=sight.s+z
     const delta=turn-Math.atan2(dx,ds)
     // Let the head lead the pivot. Lower the muzzle for nearby toys,
     // leaving the play bow to handle its own head height.
     yaw=T.MathUtils.clamp(Math.atan2(sin(delta),cos(delta)),-.5,.5)
     const range=Math.max(.35,Math.hypot(dx,ds)-.36)
     pitch=(1-play)*T.MathUtils.clamp(Math.atan2(sight.y-y-.6,range),-.71,.32)
   }
   gazeYaw=T.MathUtils.damp(gazeYaw,yaw,7,dt)
   gazePitch=T.MathUtils.damp(gazePitch,pitch,7,dt)
   for(const [i,{joint,raw}] of gaze.entries()){
     raw.copy(joint.quaternion)
     if(Math.abs(gazeYaw)+Math.abs(gazePitch)<.0001)continue
     const weight=(i===0?.37:.63)*(1-play)
     joint.parent.getWorldQuaternion(parentRotation).invert()
     turnAxis.set(0,1,0).applyQuaternion(model.quaternion).applyQuaternion(parentRotation)
     joint.quaternion.premultiply(adjust.setFromAxisAngle(turnAxis,gazeYaw*weight))
     turnAxis.set(1,0,0).applyQuaternion(model.quaternion).applyQuaternion(parentRotation)
     joint.quaternion.premultiply(adjust.setFromAxisAngle(turnAxis,-gazePitch*weight))
   }
   rawTail.copy(tail.quaternion)
   rawJaw.copy(jaw.quaternion)
   // Keep the relaxed smile from Idle on the Labrador's closed-mouth
   // rest poses. A fixed opening holds the toy during changes of gait.
   const pant=sitWeight+stride*run
   jaw.quaternion.slerp(openJaw,pant).multiply(adjust.setFromAxisAngle(turnAxis.set(1,0,0),.021*sin(13*t)*pant))
   jaw.quaternion.slerp(openJaw,gripWeight)
   jaw.rotateX(-.2*gripWeight)
   if(run>0){
     tail.parent.getWorldQuaternion(parentRotation)
     turnAxis.set(1,0,0).applyQuaternion(model.quaternion).applyQuaternion(parentRotation.invert())
     tail.quaternion.premultiply(adjust.setFromAxisAngle(turnAxis,-.22*run*stand))
   }
   // The golden's plume is longer than the Labrador's. Fold the fringe
   // against the ground as the haunches settle, keeping the root anchored.
   const fold=smooth(.2,.7,rest)
   tail.matrixAutoUpdate=!fold
   if(fold){
     tail.parent.getWorldQuaternion(parentRotation)
     localRotation.makeRotationFromQuaternion(parentRotation)
     compression.makeScale(1,1-fold*(.5-.12*smooth(1.2,1.8,rest)),1)
     compression.multiply(localRotation).premultiply(localRotation.transpose())
     tail.updateMatrix()
     tail.matrix.premultiply(compression).setPosition(tail.position)
   }
   model.updateMatrixWorld(true)
   pawTime=mode==='paw'&&rest===1?pawTime+dt:0
   // Overlap the main lift with a final slow reach, then mirror the descent.
   const halfLift=.7
   dog.pawDone=pawTime>=2*halfLift
   const reach=Math.min(pawTime,2*halfLift-pawTime)
   const give=.93*smooth(0,.4,reach)+.07*smooth(.28,halfLift,reach)
   feet.apply(dt,turn,speed,(rest<.04||rest===1)&&play<.06&&dip<.12,give)
   dog.mouth.copy(grip).applyMatrix4(head.matrixWorld)
   shadow(x,z,turn,.67)
   for(let {joint,shade} of paws){
     joint.getWorldPosition(v)
     shade(v.x,v.z,turn,.84*(1-smooth(.03,.11,v.y-world.height(v.x,-v.z))))
   }
 }
 dog.feet=feet.feet
 dog.mouth=new T.Vector3()
 dog.heading=0
 dog.resting=false
 return dog
}

// Additional fine hair shares the source skin weights. Copying these at the
// roots anchors the wisps through every neck, hip and tail pose.
function feathers(pet){
 const G=pet.geometry.attributes,points=[],normals=[],weights=[],ids=[],uv=[],flex=[],indices=[]
 const clock={value:0}
 let seed=812
 function random(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296}
 const root=new T.Vector3(),n=root.clone(),flow=root.clone(),cross=root.clone()
 for(let i=0;i<(mobile?7500:18500);i++){
   const j=Math.floor(random()*G.position.count)
   root.fromBufferAttribute(G.position,j)
   const {x,y,z}=root
   if(y<.21||y>1.06&&z>.65)continue
   n.fromBufferAttribute(G.normal,j)
   const haunch=smooth(-.24,-.58,z),ruff=smooth(.22,.48,z)*smooth(1.04,.83,y)
   // Shorter flyaways along the trimmed fringe, with a few uneven tips.
   const fringe=smooth(-.78,-.91,z)*smooth(.46,.26,y)
   const len=(.027+.046*haunch+.032*ruff)*(.44+.85*random())*(1-.28*fringe)
   const phase=sin(y*65+z*28)+.64*cos(56*x+y*46)
   flow.set(.19*phase,-.9,(-.7+1.35*ruff)-.19*phase)
   flow.addScaledVector(n,Math.max(0,-flow.dot(n))+.17).normalize()
   cross.crossVectors(flow,n).normalize()
   const width=.0014+random()*.0018
   const start=points.length/3
   for(let v=0;v<=3;v++){
     const t=v/3
     for(let k=0;k<(v===3?1:2);k++){
       const q=root.clone().addScaledVector(flow,len*t)
         .addScaledVector(n,len*(.16*sin(t*2.7)-.02))
         .addScaledVector(cross,(k-.5)*width*(1-t*t)+len*.09*t*sin(t*7+phase))
       points.push(q.x,q.y,q.z)
       normals.push(n.x,n.y,n.z)
       uv.push(G.uv.getX(j),G.uv.getY(j))
       flex.push(len*t*t)
       for(let m=0;m<4;m++){
          ids.push(G.skinIndex.getComponent(j,m))
          weights.push(G.skinWeight.getComponent(j,m))
       }
     }
     let a=start+v*2
     if(v)indices.push(a-2,a-1,a)
     if(v&&v<3)indices.push(a-1,a+1,a)
   }
 }
 const geo=new T.BufferGeometry()
 for(const [name,arr,size] of [['position',points,3],['normal',normals,3],['uv',uv,2],['flex',flex,1],['skinWeight',weights,4]]){
   geo.setAttribute(name,new T.Float32BufferAttribute(arr,size))
 }
 geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4))
 geo.setIndex(indices)
 const mat=new T.MeshLambertMaterial({map:pet.material.map,side:T.DoubleSide,transparent:true,opacity:.43,depthWrite:false,forceSinglePass:true})
 mat.onBeforeCompile=sh=>{
   sh.uniforms.wisp=clock
   sh.vertexShader='uniform float wisp;attribute float flex;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    transformed.x+=flex*(.085*sin(wisp*3.3+position.y*33.)+.066*sin(wisp*5.+position.z*29.));
    transformed.z+=flex*.064*cos(wisp*4.1-position.x*51.);
   `)
   sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>',`
     #include <normal_fragment_begin>
     normal*=faceDirection;
   `).replace('#include <opaque_fragment>',`
     float rim=pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
     outgoingLight=mix(outgoingLight,vec3(outgoingLight.r)*vec3(1.,.844,.666),.29)*1.12;
     outgoingLight+=diffuseColor.rgb*vec3(.51,.43,.27)*rim;
     #include <opaque_fragment>`)
 }
 const fur=new T.SkinnedMesh(geo,mat)
 pet.parent.add(fur)
 fur.bind(pet.skeleton,pet.bindMatrix)
 fur.frustumCulled=false;fur.receiveShadow=true
 return clock
}
