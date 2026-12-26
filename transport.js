// Diffuse transport over a 1/3 m voxel grid. World axes (x,-z,y) correspond
// to the fast, middle and slow dimensions. The points are cell centers.
import {world,smooth} from './land.js?v=bally2'
const W=64,D=264,H=25,layer=W*D,N=layer*H
const {round,min,max,sqrt,cos,sin,abs}=Math
const paint=[[0,0,0],[.184,.207,.066],[.17,.094,.052],[.166,.164,.101],[.265,.137,.072],[.054,.102,.127],[.162,.209,.059],[.3,.51,.64]]
export function solve(objects,report=()=>{}){
 const solid=new Uint8Array(N),height=new Float32Array(layer)
 const outgoing=new Float32Array(3*N), scatter=new Float32Array(3*N)
 const probes=new Float32Array(N*8)
 for(let z=0;z<D;z++)for(let x=0;x<W;x++){
   const k=x+z*W,X=(x-27)/3,s=(z-12)/3
   const y=height[k]=max(0,world.height(X,s))
   const soil=y<=0?5:abs(X-world.path(s))<.79?4:1
   for(let j=0;j<=1+round(y*3);j++)solid[k+j*layer]=soil
 }
 function ellipsoid(x,s,y,rx,ry,type){
    const u=x*3+27,v=s*3+12,w=y*3+1
    for(let i=max(0,round(u-rx));i<=min(W-1,u+rx+.5);i++)
     for(let j=max(0,round(v-rx));j<=min(D-1,v+rx+.5);j++)
      for(let k=max(0,round(w-ry));k<=min(H-1,w+ry+.5);k++)
       if(((i-u)**2+(j-v)**2)/(rx*rx)+(k-w)**2/(ry*ry)<1)solid[i+j*W+k*layer]=type
 }
 for(let {x,s,r,y,type,h} of objects){
   if(type===1){
     ellipsoid(x,s,y+3.6,max(.8,r*3),17,2)
     ellipsoid(x,s,y+6.65,r*7+1.9,5,6)
   }else ellipsoid(x,s,y,max(.65,r*3),max(.6,h*3),3)
 }
 for(let s of [2.85,9.7,19,30,38.5,50]){
    let x=world.path(s)+(s===9.7||s===30?1:-1)
    ellipsoid(x,s,world.height(x,s)+.17,.89,.95,7)
 }
 // Estimate the exposed surface normal from the local occupancy gradient.
 const skin=[]
 for(let i=layer;i<N-layer;i++){
   let type=solid[i]
   if(!type)continue
   let x=i%W,z=Math.floor(i/W)%D,k=Math.floor(i/layer)
   let nx=+!!solid[i-1]-!!solid[i+1], nz=+!!solid[i-W]-!!solid[i+W], ny=+!!solid[i-layer]-!!solid[i+layer]
   const m=sqrt(nx*nx+nz*nz+ny*ny)||1
   if(m===1&&!nx&&!ny&&!nz&&type!==7)continue
   const slope=.18-.127*smooth(31,54,z/3-4)
   let direct=max(0,(nx*.405+nz+ny*slope)/m)*6.12
   for(let j=2;j<=58&&j+z<D&&x+j*.405<W&&direct>.01;j++){
     let hit=solid[i+round(.405*j)+j*W+round(j*slope)*layer]
     if(hit)direct*=hit===6?.67:0
   }
   let sky=.58*(.66+.34*ny/m)
   const albedo=paint[type]
   skin.push(i)
   for(let c=0;c<3;c++)outgoing[3*i+c]=type===7?[.06,1.4,2.4][c]:
      (sky*[.71,.82,1][c]+direct*[1,.523,.187][c])*albedo[c]
 }
 // Reuse first intersections for the second bounce. Integrate lower and
 // upper lobes independently, retaining the directionality of ground bounce.
 const R=40,rays=[]
 for(let j=0;j<R;j++){
    const up=(j+.5)*2/R-1,r=sqrt(1-up*up),a=j*2.39996323
    const steps=[]
    for(let n=1;n<19;n++){
       const dx=round(n*r*cos(a)),dz=round(n*r*sin(a)),dy=round(n*up)
       steps.push(dx,dz,dy,dx+W*dz+layer*dy)
    }
    rays.push({steps,up,weight:(.22+abs(up)*.78)*2/(.61*R)})
 }
 const indices=[],hits=new Int32Array(16*layer*R);let hitCount=0
 for(let i=layer;i<N;i++){
   let x=i%W,z=Math.floor(i/W)%D,k=Math.floor(i/layer)
   if(i%layer===0&&k<=16)report(.1+.65*(k-1)/16)
   if(solid[i]||k>16)continue
   indices.push(i)
   for(const {steps,up,weight} of rays){
     let hit=-1
     for(let j=0;j<steps.length;j+=4){
       let u=x+steps[j],v=z+steps[j+1],w=k+steps[j+2]
       if(u<0||u>=W||v<0||v>=D||w<0||w>=H)break
       let id=i+steps[j+3]
       if(solid[id]){hit=id;break}
     }
     hits[hitCount++]=hit
     const p=i*8+(up>0?0:4)
     if(hit<0){probes[p+3]+=weight;continue}
     for(let c=0;c<3;c++)probes[p+c]+=weight*outgoing[3*hit+c]
   }
 }
 report(.75)
 // Each surface reradiates the irradiance in adjacent free cells.
 for(let i of skin){
   let count=0
   for(let j of [i-1,i+1,i-W,i+W,i+layer,i-layer]){
     if(solid[j])continue
     count++
     for(let c=0;c<3;c++)scatter[i*3+c]+=.5*(probes[j*8+c]+probes[j*8+c+4])
   }
   if(count)for(let c=0;c<3;c++)scatter[3*i+c]*=paint[solid[i]][c]/count
 }
 let h=0
 for(let i of indices){
   for(const {up,weight} of rays){
     let id=hits[h++]
     if(id<0)continue
     const p=i*8+(up>0?0:4)
     for(let c=0;c<3;c++)probes[p+c]+=weight*scatter[3*id+c]
   }
 }
 report(.95)
 // Extend through the surface by one cell for trilinear filtering.
 for(let i of skin){
    let n=0
    for(let j of [i-1,i+1,i-W,i+W,i+layer,i-layer]){
       if(solid[j])continue
       n++
       for(let c=0;c<8;c++)probes[8*i+c]+=probes[8*j+c]
    }
    if(n)for(let c=0;c<8;c++)probes[8*i+c]/=n
 }
 const bytes=new Uint8Array(layer*17*8)
 for(let i=0;i<layer*17;i++)for(let c=0;c<8;c++){
   const index=4*i+(c%4)+(c>3?layer*17*4:0)
   bytes[index]=min(255,round(255*sqrt(max(0,probes[8*i+c])/(c%4===3?1:2))))
 }
 return bytes
}
if(typeof self!=='undefined'&&typeof document==='undefined'){
 self.onmessage=e=>{const data=solve(e.data,fraction=>self.postMessage(fraction));self.postMessage(data,[data.buffer])}
}
