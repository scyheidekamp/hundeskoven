import {asset} from './mobile.js?v=bally2'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {world,hazel} from './land.js?v=bally2'
import {surface} from './world.js?v=bally2'

const {sin,cos}=Math
export async function makeSquirrel(scene){
 const {x,s}=hazel
 const stump=new T.CylinderGeometry(.231,.283,.54,32,6)
 const pos=stump.attributes.position
 for(let i=0;i<pos.count;i++){
   const a=Math.atan2(pos.getZ(i),pos.getX(i))
   const r=1+.061*sin(5*a)+.035*sin(11*a)+.022*cos(17*a)
   pos.setXYZ(i,pos.getX(i)*r,pos.getY(i)+.016*sin(7*a)*Math.min(1,Math.hypot(pos.getX(i),pos.getZ(i))*6),pos.getZ(i)*r)
 }
 stump.computeVertexNormals()
 const log=new T.Mesh(stump,surface('pine_bark',{color:0xbba27c}))
 log.castShadow=log.receiveShadow=true
 log.position.set(x,world.height(x,s)-.032,-s)
 scene.add(log)
 const {scene:root}=await new GLTFLoader().loadAsync(asset('Hazel.glb'))
 root.position.set(x,log.position.y+.27,-s)
 root.rotation.y=1.32
 root.name='Hazel the squirrel'
 root.traverse(m=>{
   if(!m.isSkinnedMesh)return
   m.castShadow=m.receiveShadow=true
   m.boundingSphere=new T.Sphere(new T.Vector3(0,.15,0),.34)
   m.material.userData.wildlife=true
   m.material.map.anisotropy=4
   m.material.color.setRGB(1.38,1.31,1.22)
 })
 scene.add(root)
 return animateHazel(root)
}

// The nut and both hands are sculpted together. Let them follow the head
// around the same pivot so the muzzle stays in contact during a glance.
export function animateHazel(root){
 const bone=name=>root.getObjectByName(name)
 const chest=bone('Chest'),head=bone('Head'),paws=bone('Paws')
 const base=bone('TailBase'),arc=bone('TailArc'),tip=bone('TailTip')
 const offset=paws.position.clone().sub(head.position)
 return t=>{
   const nibble=Math.max(0,sin(t*1.68))**2
   const twitch=Math.max(0,cos(t*1.7))**8
   const bite=nibble*sin(24*t)
   chest.rotation.x=-.135+.021*sin(t*3.2)+nibble*.047
   head.rotation.set(.095*nibble+.032*bite,.34*sin(t*1.31)*(1-nibble),.057*cos(3*t),'YXZ')
   paws.quaternion.copy(head.quaternion)
   paws.position.copy(offset).applyQuaternion(head.quaternion).add(head.position)
   paws.position.y+=.0024*bite
   base.rotation.set(.022*sin(t*1.87),.086*sin(t*2.7),.051*cos(t*1.5))
   arc.rotation.z=.09*sin(t*1.5-.72)+.115*sin(t*11)*twitch
   tip.rotation.set(.063*sin(t*1.87-1.3),.085*sin(t*2.7-.81),.072*sin(t*11-.92)*twitch)
 }
}
