import {world} from './world.js?v=bally2'
const {abs,hypot,sin,cos,min,max,round}=Math
const {path,bank}=world
export const point=(x,s)=>({x,s})
export const distance=(a,b)=>hypot(a.x-b.x,a.s-b.s)
export const along=(a,d,angle)=>point(a.x+d*sin(angle),a.s+d*cos(angle))
export const direction=(a,b)=>Math.atan2(b.x-a.x,b.s-a.s)
export const angleDiff=(to,from)=>Math.atan2(sin(to-from),cos(to-from))

// Use the same trunks and rocks as the lighting solver. Bucket them by
// trail distance so a step only tests the nearby obstacles.
export function navigation(){
 const obstacles=new Map()
 for(const o of world.objects){
   if(o.type===2&&o.h<.29)continue
   const radius=o.r*(o.type===1?1.12:1.04)+.24
   for(let z=Math.floor(o.s-radius);z<=o.s+radius;z++){
     if(!obstacles.has(z))obstacles.set(z,[])
     obstacles.get(z).push({...o,radius})
   }
 }
 function clear({x,s}){
   if(s< -12||s>79||x<path(s)-5||x>bank(s)-.27)return false
   if(abs(x-path(s))<.56)return true
   return !obstacles.get(Math.floor(s))?.some(o=>(o.x-x)**2+(o.s-s)**2<o.radius**2)
 }
 function open(a,b){
   const n=Math.ceil(distance(a,b)*6)
   for(let i=1;i<=n;i++)if(!clear(point(a.x+(b.x-a.x)*i/n,a.s+(b.s-a.s)*i/n)))return false
   return true
 }
 function step(a,amount,angle){
   for(const turn of [0,.3,-.3,.65,-.65,1.08,-1.08,1.4,-1.4]){
     const p=along(a,amount*cos(turn),angle+turn)
     if(p.s>=-8&&p.s<=75&&clear(p))return p
   }
   return a
 }
 // Prefer the trail if it lies within the intended direction of travel.
 function destination(a,d,angle){
   const end=along(a,d,angle)
   let best=a,cost=Infinity
   for(const k of [1,.84,.68,.5,.32]){
     for(let i=0;i<33;i++){
       const p=along(a,d*k,angle+Math.ceil(i*.5)*(i%2?-.097:.097))
       const score=distance(p,end)+.85*abs(path(p.s)-p.x)
       if(score<cost&&clear(p)&&open(a,p)){best=p;cost=score}
     }
     if(cost<d*(1-k+.2))break
   }
   return best
 }
 // A quarter-metre walkability grid for detours when a tree or a
 // boulder lies between the dog and the player. Greedily skip visible nodes.
 const w=56,n=w*372,walkable=new Uint8Array(n),parent=new Int32Array(n),queue=new Int32Array(n)
 const cell=i=>point(i%w/4-9,Math.floor(i/w)/4-13)
 const id=p=>round((p.x+9)*4)+w*round((p.s+13)*4)
 for(let i=0;i<n;i++)walkable[i]=Number(clear(cell(i)))
 function next(a,b){
   if(open(a,b))return b
   const first=id(a),goal=id(b)
   parent.fill(-1);parent[first]=first;queue[0]=first
   let best=first,len=1,closest=Infinity
   for(let i=0;i<len;i++){
     const here=queue[i],dist=distance(cell(here),b)
     if(dist<closest){best=here;closest=dist}
     if(here===goal||dist<.17)break
     for(const j of [here-1,here+1,here-w,here+w,here-w-1,here-w+1,here+w-1,here+w+1]){
       if(!walkable[j]||parent[j]!==-1)continue
       parent[j]=here;queue[len++]=j
     }
   }
   while(best!==first&&parent[best]!==first&&!open(a,cell(best)))best=parent[best]
   return best===first?a:cell(best)
 }
 return {step,destination,next,open}
}
