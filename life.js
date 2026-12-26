import {sights} from './land.js?v=bally2'
import * as T from 'three'
import {random,Batch} from './world.js?v=bally2'
const {cos,sin,PI}=Math
export function makeLife(scene,world){
 const rand=random(672),{path}=world
 const seed=[],geo=new T.BufferGeometry(),clock={value:0}
 for(let i=0;i<4700;i++)seed.push(rand()*15-6,rand()*6.2,-85*rand())
 for(let i=0;i<1250;i++)seed.push(rand()*15-6,rand()*8,22*rand())
 geo.setAttribute('position',new T.Float32BufferAttribute(seed,3))
 const dust=new T.Points(geo,new T.ShaderMaterial({
  uniforms:{t:clock},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`uniform float t;varying float power;
    void main(){
       vec3 p=position.xyz;
       p.x+=.39*sin(t*.71+p.z)+.49*cos(t*.27+p.y)+.11*sin(t*1.53+p.x);
       p.y+=.23*cos(t*.5+p.x)+.16*sin(t*.8+p.z);p.z+=.41*cos(t*.44+p.y);
       vec4 v=modelViewMatrix*vec4(p,1.);
       gl_Position=projectionMatrix*v;
       float seed=fract(position.x*73.26);
       float lum=.5+.5*sin(p.z*2.7+p.x*4.2-t*.5+p.y);
       power=(.12+2.9*pow(lum,3.))*(.2+.8*seed)*smoothstep(.2,1.1,-v.z)*(1.-smoothstep(8.,20.,-v.z));
       gl_PointSize=clamp(66.*(.21+.83*seed)/-v.z,2.,48.);
    }`,
  fragmentShader:`varying float power;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.68,.22,power*(exp(-d*d*170.)+.11*exp(-d*d*15.)));}`
 }))
 dust.frustumCulled=false;scene.add(dust)
 const bugs=[]
 for(let j=0;j<15;j++){
   let s=j<7?sights.butterflies.s-1+rand()*2:j*9-60
   let x=(j<7?sights.butterflies.x:path(s)+1.7)+rand()-.5,m=new T.Group()
   for(let sign of [-1,1]){
     let b=new Batch()
     for(let k=0;k<=24;k++){
       let a=k*PI/12,d=.038+.014*sin(2*a)
       let v=b.v(sign*(.028+d*cos(a)),.008,.044*sin(a),0,0,.048,.025,.019)
       let w=b.v(sign*(.026+.86*d*cos(a)),.004,.039*sin(a),0,0,j%3?2.1:.28,j%3?.64:1.04,j%3?.08:2.9)
       let u=b.v(.003*sign,0,.007*sin(a),0,0,.56,.25,.04)
       if(k)b.idx.push(v-3,v,w,v-3,w,w-3,w-3,w,u,w-3,u,u-3)
     }
     b.mesh(m,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
   }
   scene.add(m);bugs.push({m,s,x})
 }
 const fall=[]
 for(let i=0;i<32;i++){
   const m=new T.Mesh(new T.SphereGeometry(.041,6,4),new T.MeshStandardMaterial({color:i%2?0xc3781f:0xdbab34,side:T.DoubleSide}))
   m.scale.set(.53,.07,1);scene.add(m)
   fall.push([m,rand()*77])
 }
 return (t,s)=>{
   clock.value=t
   for(let {m,s:z,x} of bugs){
      m.visible=Math.abs(s-z)<40
      if(!m.visible)continue
      const u=t*(.72+.16*sin(z))+z
      m.position.set(x+.77*sin(u)+.34*sin(u*3),1.04+.28*sin(u*2.3)+.09*sin(u*6),-z+.52*cos(u))
      m.rotation.set(.41*cos(u*3),u+.2*sin(u*3),.28*sin(u*1.42))
      m.children[0].rotation.z=.15+1.16*sin(u*43)
      m.children[1].rotation.z=-m.children[0].rotation.z
   }
   for(let [m,z] of fall){
     const u=t+z*13
     m.position.set(path(z)+.7+1.69*sin(u*.59)+.38*cos(u*2.6),7-u*.47%7,-z+.44*sin(1.9*u))
     m.rotation.set(u*2,u*.47,u*.83)
   }
 }
}
