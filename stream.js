import {mobile} from './mobile.js?v=bally2'
import {atmosphere} from './light.js?v=bally2'
import * as T from 'three'
import {world,random,Batch} from './world.js?v=bally2'
export function stream(scene,sky){
 const reflection=new T.WebGLRenderTarget(mobile?480:900,mobile?288:510,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter})
 const mirror=new T.PerspectiveCamera(),clock={value:0},project=new T.Matrix4()
 // Fit the reflective surface to the river, including behind the start.
 const bed=new T.PlaneGeometry(1,140,1,700).rotateX(-Math.PI/2)
 const pos=bed.attributes.position
 for(let i=0;i<pos.count;i++){
   const s=34-pos.getZ(i)
   pos.setX(i,i%2?world.far(s)+.8:world.bank(s)-.8)
 }
 const water=new T.Mesh(bed,new T.ShaderMaterial({
  uniforms:{project:{value:project},clock,...sky.material.uniforms,mirrorMap:{value:reflection.texture}},
  vertexShader:`varying vec3 P;void main(){ P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
  fragmentShader:`varying vec3 P;uniform mat4 project;uniform float clock;uniform sampler2D mirrorMap;
  ${atmosphere}
  float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float noise(vec2 p){
   vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
   return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
  }
  void main(){
   vec2 p=P.xz*vec2(4.2,12.);
   float t=clock; p.y-=t*1.1;
   float f=noise(p*.46+vec2(t*.28,0.))+.55*noise(p*1.6-t*.36)+.28*noise(p*3.+t*.57)+.11*noise(p*7.3);
   float g=noise(p*.71-t*.26)+.28*noise(4.*p);
   vec2 cell=P.xz*.78;
   vec2 tile=floor(cell);
   float phase=fract(.37*t+hash(tile+.3));
   float r=length(fract(cell)-.5);
   float crest=(r-.42*phase);
   float ring=sin(crest*148.)*exp(-abs(crest)*29.)*sin(phase*3.14159);
   f+=.26*ring;g+=.28*ring;
   vec3 N=normalize(vec3((g-.64)*.038,1.,(f-.97)*.075));
   vec4 m=project*vec4(P,1.);
   vec2 uv=m.xy/m.w*.5+.5+N.xz*vec2(.36,.8);
   vec3 R=textureLod(mirrorMap,clamp(uv,.004,.996),.28+abs(f-.84)*1.6).rgb;
   vec3 eye=normalize(cameraPosition-P);
   float fres=.145+.81*pow(1.-max(dot(eye,N),.0),3.7);
   vec3 col=mix(vec3(.009,.021,.022)+.007*g,R*vec3(.74,.68,.83),fres);
   float d=distance(reflect(-eye,N),sun);
   col+=vec3(1.,.51,.19)*(.26*exp(-d*11.)+3.9*exp(-d*82.));
   col=aerial(col,-eye,distance(cameraPosition,P));
   gl_FragColor=vec4(col,1.);
  }`
 }))
 water.position.z=-34;scene.add(water)
 const r=random(345),pads=new Batch()
 for(let j=-6;j<24;j++){
   let s=4+j*3.71,x=world.bank(s)+1.4+r()*2
   for(let i=0;i<8;i++){
     let a=r()*6.28,rad=.037+r()*.061,X=x+r()*.55,Z=-s+r()*.46,h=.006+r()*.009,b=r()*.18+.1
     let c=pads.v(X,h,Z,0,0,.07,.092,.03)
     for(let k=0;k<=18;k++){
       let l=a+k*.327
       let v=pads.v(X+rad*Math.sin(l),h+.004*r(),Z+rad*Math.cos(l),0,0,b,b,.067)
       if(k)pads.idx.push(c,v-1,v)
     }
   }
 }
 pads.mesh(scene,new T.MeshStandardMaterial({vertexColors:true,roughness:.48,side:T.DoubleSide}))
 return (renderer,camera,t,refresh=true)=>{
   clock.value=t
   if(!refresh)return
   mirror.copy(camera);mirror.position.y*=-1
   const aim=camera.getWorldDirection(new T.Vector3());aim.y*=-1
   mirror.up.set(0,1,0).applyQuaternion(camera.quaternion)
   mirror.up.x*=-1;mirror.up.z*=-1
   mirror.lookAt(aim.add(mirror.position))
   mirror.updateMatrixWorld()
   const plane=new T.Plane(new T.Vector3(0,1,0),-.004).applyMatrix4(mirror.matrixWorldInverse)
   const clip=new T.Vector4(...plane.normal.toArray(),plane.constant)
   const m=mirror.projectionMatrix.elements
   const q=new T.Vector4(Math.sign(clip.x)/m[0],Math.sign(clip.y)/m[5],-1,(1+m[10])/m[14])
   clip.multiplyScalar(2/clip.dot(q))
   m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w
   project.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
   water.visible=false;renderer.setRenderTarget(reflection)
   renderer.render(scene,mirror);water.visible=true
 }
}
