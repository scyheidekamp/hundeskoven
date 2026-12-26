import {asset} from './mobile.js?v=bally2'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {stags,smooth,world} from './land.js?v=bally2'
import {makeSquirrel} from './squirrel.js?v=bally2'

// The grazing clip pushes the hooves into the bank as the head
// drops. Shift each leg by the small height error under its hoof.
export function hoofContact(deer,ground){
 const legs=['RigLFLeg','RigRFLeg','RigLBLeg','RigRBLeg'].map(prefix=>{
   const joint=deer.getObjectByName(prefix+(prefix.includes('FLeg')?'Collarbone':'1'))
   return {joint,pose:joint.position.clone(),ankle:deer.getObjectByName(prefix+'Ankle'),indices:[]}
 })
 let body
 deer.traverse(m=>{if(m.material?.name==='Deer_Body')body=m})
 const p=new T.Vector3(),offset=new T.Vector3()
 deer.updateMatrixWorld(true)
 const ankles=legs.map(l=>l.ankle.getWorldPosition(new T.Vector3()))
 for(let i=0;i<body.geometry.attributes.position.count;i++){
   body.getVertexPosition(i,p).applyMatrix4(body.matrixWorld)
   if(p.y>ground+.09)continue
   const distances=ankles.map(a=>p.distanceToSquared(a))
   legs[distances.indexOf(Math.min(...distances))].indices.push(i)
 }
 return {
   restore(){for(const {joint,pose} of legs)joint.position.copy(pose)},
   plant(){
     deer.updateMatrixWorld(true)
     for(const {joint,pose,indices} of legs){
       pose.copy(joint.position)
       let low=Infinity
       for(const i of indices){
         body.getVertexPosition(i,p).applyMatrix4(body.matrixWorld)
         low=Math.min(low,p.y-world.height(p.x,-p.z))
       }
       if(!Number.isFinite(low))continue
       const parent=joint.parent
       offset.setFromMatrixPosition(parent.matrixWorld)
       offset.y-=low
       joint.position.add(parent.worldToLocal(offset))
     }
   }
 }
}

export async function makeWildlife(scene){
 const [gltf,squirrel]=await Promise.all([
   new GLTFLoader().loadAsync(asset('Forest-Deer.glb')),makeSquirrel(scene)
 ])
 gltf.scene.getObjectByName('Fawn')?.removeFromParent()
 gltf.scene.traverse(m=>{
   if(!m.isMesh)return
   m.material.transparent=false
   m.material.opacity=1
   m.material.depthWrite=true
   m.material.userData.wildlife=true
   m.castShadow=m.receiveShadow=true
   if(m.material.map)m.material.map.anisotropy=4
 })
 const herd=stags.map(({x,s,y,yaw,scale,phase})=>{
   const deer=clone(gltf.scene)
   deer.traverse(m=>{
     if(m.isSkinnedMesh)m.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),2.6)
   })
   deer.scale.setScalar(scale)
   deer.rotation.y=yaw
   deer.position.set(x,y+.003,-s)
   scene.add(deer)
   const mixer=new T.AnimationMixer(deer)
   const clip=name=>mixer.clipAction(gltf.animations.find(c=>c.name===name)).play()
   const idle=clip('Stand_Breathing_01'),browse=clip('Stand_Eating_01')
   mixer.setTime(0)
   const hooves=hoofContact(deer,y)
   return time=>{
     const t=time*.83+phase
     const weight=smooth(.03,.78,Math.sin(.36*t))
     idle.setEffectiveWeight(1-weight);browse.setEffectiveWeight(weight)
     hooves.restore()
     mixer.setTime(t)
     hooves.plant()
   }
 })
 return t=>{for(const update of herd)update(t);squirrel(t)}
}
