import {Vector3,Quaternion,Matrix4,MathUtils} from 'three'
import {world,smooth} from './world.js?v=bally2'

const {abs,min,max,sin,cos,PI}=Math
const vec=()=>new Vector3()
const quat=()=>new Quaternion()
const up=new Vector3(0,1,0)
const pivotDuration=.29

// Solve shoulder/elbow/wrist/pad and hip/knee/hock/pad in world space.
// Start from the captured pose every frame, preserving its natural bend.
function chain(paw){
 const inverse=new Matrix4()
 const bones=[paw.parent.parent.parent,paw.parent.parent,paw.parent,paw]
 const raw=bones.map(b=>({q:b.quaternion.clone(),p:b.position.clone()}))
 const points=bones.map(vec),initial=bones.map(vec),rotations=bones.map(quat)
 const lengths=[0,0,0],tmp=vec(),u=vec(),v=vec(),rotation=quat(),inv=quat()
 function restore(){
   bones.forEach((b,i)=>{b.quaternion.copy(raw[i].q);b.position.copy(raw[i].p)})
 }
 function read(){
   bones.forEach((b,i)=>{
     raw[i].q.copy(b.quaternion);raw[i].p.copy(b.position)
     initial[i].setFromMatrixPosition(b.matrixWorld)
     points[i].copy(initial[i])
     rotations[i].setFromRotationMatrix(inverse.extractRotation(b.matrixWorld))
     if(i)lengths[i-1]=points[i].distanceTo(points[i-1])
   })
 }
 function solve(goal,orientation,give=0,heading=0){
   const reach=lengths[0]+lengths[1]+lengths[2]
   const length=goal.distanceTo(initial[0])
   if(length>=reach-.0002){
     const dir=tmp.subVectors(goal,initial[0]).normalize()
     for(let i=1;i<4;i++)points[i].copy(points[i-1]).addScaledVector(dir,lengths[i-1])
   }else{
     for(let pass=0;pass<9;pass++){
       points[3].copy(goal)
       for(let i=2;i>=0;i--)points[i].sub(points[i+1]).setLength(lengths[i]).add(points[i+1])
       points[0].copy(initial[0])
       for(let i=1;i<=3;i++)points[i].sub(points[i-1]).setLength(lengths[i-1]).add(points[i-1])
       if(points[3].distanceToSquared(goal)<1e-8)break
     }
   }
   // Share the last few millimetres of reach over the entire chain.
   tmp.subVectors(goal,points[3]).clampLength(0,.045)
   for(let i=1;i<=3;i++)points[i].addScaledVector(tmp,i/3)
   if(give>0){
     // Keep the carpus above the toes. Solve the two remaining segments
     // with a rear elbow pole so the wrist cannot fold under the forearm.
     const [a,b,c]=lengths
     const wrist=points[2],shoulder=points[0]
     tmp.subVectors(wrist,points[3]).normalize()
     tmp.lerp(u.set(0,.965,-.26).applyAxisAngle(up,PI-heading),give).setLength(c)
     points[3].addScaledVector(v.set(.022,.285,.202).applyAxisAngle(up,PI-heading),give)
     wrist.copy(points[3]).add(tmp)
     const span=u.subVectors(wrist,shoulder)
     const d=span.length()
     span.normalize()
     const along=(a*a-b*b+d*d)/(2*d)
     const pole=v.subVectors(points[1],shoulder)
     pole.lerp(tmp.set(0,-.16,-.16).applyAxisAngle(up,PI-heading),give)
     pole.addScaledVector(span,-pole.dot(span)).normalize()
     points[1].copy(shoulder).addScaledVector(span,along).addScaledVector(pole,Math.sqrt(max(0,a*a-along*along)))
   }
   bones[0].parent.getWorldQuaternion(inv).invert()
   for(let i=0;i<4;i++){
     if(i<3){
       u.subVectors(initial[i+1],initial[i]).normalize()
       v.subVectors(points[i+1],points[i]).normalize()
       rotation.setFromUnitVectors(u,v).multiply(rotations[i])
     }else rotation.copy(orientation)
     bones[i].quaternion.multiplyQuaternions(inv,rotation)
     if(i)bones[i].position.copy(points[i]).applyMatrix4(inverse.copy(bones[i].parent.matrixWorld).invert())
     bones[i].updateMatrixWorld(true)
     inv.copy(rotation).invert()
   }
 }
 return {restore,read,solve,pad:initial[3],orientation:rotations[3]}
}

export function footwork(model,paws){
 const feet=paws.map(({joint})=>{
   const front=joint.name.startsWith('front'),left=joint.name.endsWith('L')
   const home=vec().set((left?1:-1)*(front?.085:.109),0,front?.277:-.314)
   return {...chain(joint),joint,offer:front&&left,group:Number(front===left),home,pinned:false,anchor:vec(),rot:quat(),
     output:vec(),outRot:quat(),start:vec(),startRot:quat(),phase:0,release:0,valid:false,
     sole:left?.024:.03}
 })
 let yaw=0,valid=false,activePair=0,stepping=false
 const last=vec(),move=vec(),home=vec(),local=vec(),orientation=quat(),spin=quat()
 function apply(dt,heading,speed,allow,give){
   const delta=heading-yaw
   const turn=Math.atan2(sin(delta),cos(delta))
   move.subVectors(model.position,last);move.y=0
   const travel=move.length()
   const omega=MathUtils.clamp(turn/max(.001,dt),-3.5,3.5)
   const reset=!valid||travel>.47||abs(turn)>.54||!allow
   const pivot=travel<dt*.44&&abs(omega)>.12
   last.copy(model.position);yaw=heading;valid=true
   let startPair=false
   for(const f of feet){
     f.read()
     if(reset){f.pinned=f.valid=false;f.phase=f.release=0;continue}
     if(!f.valid){
       f.output.copy(f.pad);f.outRot.copy(f.orientation);f.valid=true
     }
     if(!stepping&&pivot)startPair=true
   }
   if(reset){stepping=false;return}
   if(startPair){activePair=1-activePair;stepping=true}
   for(const f of feet){
     const {pad,output,outRot}=f
     local.copy(pad).sub(model.position).applyQuaternion(spin.copy(model.quaternion).invert())
     const ground=p=>world.height(p.x,-p.z)+f.sole
     if(startPair&&f.group===activePair){
       f.start.copy(output);f.startRot.copy(outRot)
       f.phase=.00001;f.pinned=false;f.release=0
     }
     if(f.phase>0){
       f.phase=min(1,f.phase+dt/pivotDuration)
       const u=smooth(0,1,f.phase)
       // Land just ahead of the rotating shoulders. The opposite diagonal
       // remains fixed until this one touches down.
       home.copy(f.home).applyAxisAngle(up,PI-heading-pivotDuration*.4*omega).add(model.position)
       home.y=ground(home)
       output.lerpVectors(f.start,home,u)
       output.y+=.052*sin(PI*f.phase)**2
       orientation.setFromAxisAngle(up,-pivotDuration*.4*omega).multiply(f.orientation)
       outRot.slerpQuaternions(f.startRot,orientation,u)
       if(f.phase===1){
         f.phase=0;f.pinned=true;f.anchor.copy(output);f.rot.copy(outRot)
       }
     }else{
       // During travel the rig's own rising pad triggers toe-off. Transfer
       // the remaining correction into the swing instead of snapping back.
       const lifted=local.y>.044
       if(f.pinned&&!pivot&&(lifted||pad.distanceToSquared(f.anchor)>.0144)){
         f.pinned=false;f.release=1
         f.start.subVectors(output,pad);f.startRot.copy(outRot)
       }
       if(!f.pinned&&f.release===0&&(pivot||local.y<.037)){
         f.pinned=true
         f.anchor.copy(pivot?output:pad);f.anchor.y=ground(f.anchor)
         f.rot.copy(pivot?outRot:f.orientation)
       }
       if(f.pinned){
         output.copy(f.anchor);outRot.copy(f.rot)
       }else{
         f.release=max(0,f.release-dt*max(8,speed*5))
         output.copy(pad).addScaledVector(f.start,f.release)
         output.y=max(output.y,ground(output))
         outRot.slerpQuaternions(f.orientation,f.startRot,f.release)
       }
     }
     const lift=f.offer&&f.pinned?give:0
     if(lift>0){
       const axis=local.set(1,0,0).applyAxisAngle(up,PI-heading)
       outRot.copy(f.rot).premultiply(spin.setFromAxisAngle(axis,.34*lift))
     }
     f.solve(output,outRot,lift,heading)
   }
   stepping=feet.some(f=>f.phase>0)
 }
 return {restore(){for(const f of feet)f.restore()},apply,feet}
}
