import {mobile} from './mobile.js?v=bally2'
import * as T from 'three'
import {Batch,random} from './world.js?v=bally2'
const {abs,min,max,cos,sin,PI}=Math
const TAU=2*PI

// The two atlas regions hold the blade vein network and longitudinal bark
// fissures. Vertex tint controls senescence and deep creases at the midrib.
function atlas(){
  const rand=random(442),pixels=new Uint8Array(512*256*4)
  for(let j=0;j<256;j++)for(let i=0;i<512;i++){
    const u=(i%256)/255,v=j/255,d=abs(u*2-1)
    const speckle=sin(u*32+v*16)+cos(v*43-u*9)+sin(u*74+v*57)
    const vein=v*8.6-d*1.65-d*d*.43+speckle*.021
    const branch=abs(vein-Math.round(vein))
    let l=.69+.06*speckle+.22*(rand()-.5)
    if(i<256){
      l+=.36*(1-min(1,d*35))+.18*(1-min(1,branch*16))
      l-=.21*d*d+.2*(speckle<-1.65)
    }else{
      const k=sin(u*84+sin(v*10)*1.5+sin(93*u+v*7))+.6*sin(146*u+v*3)
      l+=k*.18-.25*(k<-.8)
    }
    const p=(j*512+i)*4
    pixels[p]=pixels[p+1]=pixels[p+2]=max(0,min(255,l*255))
    pixels[p+3]=255
  }
  const m=new T.DataTexture(pixels,512,256)
  m.magFilter=T.LinearFilter
  m.minFilter=T.LinearMipMapLinearFilter
  m.generateMipmaps=true
  m.needsUpdate=true
  return m
}

export function makeLitter(scene,world){
  const rand=random(85566),{height,path}=world
  const side=()=>rand()<.5?-1:1
  const chunks=[]
  const mat=new T.MeshStandardMaterial({map:atlas(),vertexColors:true,side:T.DoubleSide,roughness:.93})
  const palette=[0x772d16,0x985020,0xa44b28,0x693819,0xd18a33,0x996b30,0x743c27,0xdba23d,0x803e22]
  let g
  function tint(hex){return new T.Color(hex).multiplyScalar(.65+.57*rand())}
  function site(x,s,a,c){
    const dx=cos(a),ds=sin(a)
    return (u,v,h,f=1,U=.79,V=.27)=>{
      const X=x+dx*u-ds*v,S=s+ds*u+dx*v
      return g.v(X,height(X,S)+h,-S,U,V,c.r*f,c.g*f,c.b*f)
    }
  }
  function leaf(x,s,a,size){
    const c=tint(palette[Math.floor(rand()*palette.length)]),p=site(x,s,a,c)
    const width=size*(.18+rand()*.21),curl=.03+.17*rand()
    const brittle=rand()<.42,twist=(rand()-.5)*size*.32
    const base=.004+rand()*.006
    for(let i=0;i<=5;i++){
      const u=i/5,w=width*sin(PI*u)**.76*(1.17-.43*u)
      const h=base+size*curl*(u*2-1)**2
      const center=sin(PI*u)*twist
      for(let j=-1;j<=1;j++){
        const d=j*w*(brittle?.63+.5*rand():.97+.1*rand())
        const v=p(u*size,center+d,h+abs(d)*(.16+.27*rand())+d*(u-.5)*.49,j===0?.81:1.04+.34*rand(),.25+j*.24,.01+u*.98)
        if(j>-1&&i)g.quad(v-4,v-1,v,v-3)
      }
    }
    // A curled petiole emerging from the blade.
    const tip=p(-.24*size,.002,base,.63)
    g.idx.push(tip,p(0,-.0017,base+size*curl),p(.03*size,.0018,base+size*curl))
  }

  function needle(x,s,a){
    const p=site(x,s,a,tint(rand()<.4?0xbb8448:0x805124))
    const h=.003+rand()*.004,l=.037+rand()*.058
    const v=p(0,0,h,.53)
    p(l*.4,-.002,h+.002,1.22)
    p(l*.4,.0005,h+.002,.88)
    p(l,.006*(rand()-.5),h,1.24)
    g.idx.push(v,v+1,v+2,v+2,v+1,v+3)
  }

  function twig(x,s,angle,len,r,fork=true){
    const c=tint(rand()<.5?0x603927:0x735039)
    const n=fork?8:4
    const start=g.pos.length/3
    for(let k=0;k<=n;k++){
      const w=r*(1-.74*k/n)
      const p=site(x,s,angle,c)
      const arch=r*(.44+1.6*rand())*sin(k*PI/n)
      for(let j=0;j<=5;j++){
        const t=TAU*j/5
        const v=p(0,cos(t)*w,w*(.85+sin(t))+arch,.66+.36*sin(t)+.37*rand(),.515+.47*j/5,.01+.98*k/n)
        if(k&&j)g.quad(v-7,v-6,v,v-1)
      }
      if(fork&&(k===2||k===5))twig(x,s,angle+side()*(.45+.53*rand()),len*(.14+.26*rand()),w*.63,false)
      angle+=(rand()-.5)*.62
      x+=len/n*cos(angle); s+=len/n*sin(angle)
    }
    for(let j=1;j<4;j++)g.idx.push(start,start+j,start+j+1)
  }

  // Revolve the seed case about a sloping axis. Cone scales overlap in
  // staggered whorls, each with a dark base and dry, upturned lip.
  function seed(x,s,cone){
    const l=cone?.077+.053*rand():.032+.014*rand(),r=l*(cone?.245:.36)
    const a=rand()*TAU
    const core=site(x,s,a,tint(cone?0x57321c:0xb76c31))
    const cap=site(x,s,a,tint(cone?0x94582f:0x5b3820))
    const shape=cone?[.01,.71,.83,.76,.53,.27,.01]:[.02,.58,.88,.95,1,.67,.1]
    const axis=u=>r*(.94+.23*sin(PI*u))
    for(let j=0;j<shape.length;j++){
      const u=j/(shape.length-1)
      for(let k=0;k<8;k++){
        const t=k*TAU/8,rad=shape[j]*r
        const v=(cone||j<4?core:cap)(l*u,rad*cos(t),axis(u)+rad*sin(t),.84+.32*sin(t)+.26*rand(),.52+.46*k/8,u)
        if(j){
          const w=k===7?v-7:v+1
          g.quad(v-8,w-8,w,v)
        }
      }
    }
    if(!cone)return
    for(let i=0;i<39;i++){
      const u=.08+.72*i/39,t=i*2.39996
      const rad=r*(1.01-.55*u+.19*sin(PI*u))
      const scale=(offset,angle,f,h)=>cap(l*(u+offset),rad*f*cos(t+angle),axis(u)+rad*f*sin(t+angle),h)
      const v=scale(-.05,0,.61,.47)
      scale(.082,.42,1.13,.97)
      scale(.151,0,1.30,1.57)
      scale(.082,-.42,1.13,.84)
      g.idx.push(v,v+1,v+2,v,v+2,v+3)
    }
  }

  for(let block=0;block<23;block++){
    g=new Batch()
    const start=(block<20?block:block-23)*4-2
    function patch(i){
      const s=start+rand()*4
      const x=path(s)+side()*(i%4?.4+rand()*.56:rand()*.64)
      return [x,s]
    }
    for(let i=0;i<(mobile?25:43);i++){
      const [x,s]=patch(i),angle=rand()*TAU
      const count=3+Math.floor(rand()*10)
      for(let j=0;j<count;j++){
        const offset=(rand()-.5)*.53
        leaf(x+offset,s+(rand()-.5)*.55,angle+rand()*4,.046+.092*rand()**1.48)
      }
      for(let j=0;j<13;j++){
        const X=x+(rand()-.5)*.39,S=s+(rand()-.5)*.42
        needle(X,S,angle+rand()*2.9)
      }
      if(i<6)twig(x,s,angle,.21+.51*rand(),.005+.012*rand())
      if(i>=6&&i<20)seed(x,s,i<12)
    }
    // Scattered broken bark and angular fragments of darker humus.
    for(let i=0;i<(mobile?140:360);i++){
      const s=start+rand()*4,x=path(s)+2*(rand()-.5)
      const p=site(x,s,rand()*TAU,tint(rand()<.7?0x492c1c:0x926142))
      const r=.004+.018*rand()**2
      const v=p(-r,0,.003,.55)
      p(0,r*.58,.004,.8)
      p(r,0,.003,1.4)
      p(.24*r,-r*.51,.005,1.22)
      p(0,0,r*.36+.006,1.46)
      for(let j=0;j<4;j++)g.idx.push(v+j,v+(j+1)%4,v+4)
    }
    const mesh=g.mesh(scene,mat,true)
    mesh.name='Forest floor '+block
    chunks.push({mesh,center:start+2})
  }
  const update=s=>{
    chunks.forEach(({mesh,center})=>{mesh.visible=Math.abs(s-center)<(mobile?17:29)})
  }
  update(0)
  return update
}
