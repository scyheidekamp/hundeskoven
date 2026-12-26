const {sin,cos,abs,min,max}=Math
export const smooth=(a,b,x)=>{x=max(0,min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
const path=s=>1.35*sin(.166*s-.88)+.47*sin(.35*s-1.6)+.28*sin(.086*s)
const bank=s=>path(s)+1.55+.28*cos(.67*s)+.18*sin(1.33*s)+.09*sin(2.84*s)
const far=s=>path(s)+5.49+.74*cos(.46*s)+.32*sin(.93*s)+.08*sin(4*s)
const naturalHeight=(x,s)=>{
  const p=path(s),l=bank(s)-x,r=x-far(s),d=max(l,r),a=abs(x-p)
  const b=l>r?p-x-1:r-.53, f=smooth(54,44,s)
  const rock=sin(x*2.7+s*1.7)*.043+sin(s*4-x*3)*.035+sin(x*8+s*6)*.021+cos(x*19-s*14)*.012
  const hill=(.45+.22*sin(s*.7+x*.57)+.26*cos(s*.38)+.15*sin(3*x-s))*smooth(-.2,2,b)+max(0,b)*(.12+.065*sin(s*.5))
  const ridge=smooth(24,33,-s)*(2.5+.54*cos(x*1.1)+.52*sin(x*.7+s))
  const ground=ridge+.216+.033*cos(s*1.37)+.047*sin(.43*s)+rock*(.11+.89*smooth(.42,1.3,a))+hill*(.12+.88*f)-.53*smooth(.56,-.39,d)+smooth(57,78,s)*.04*b
  if(s<=80)return ground
  // The creek disappears into low grass beyond the last accessible bend.
  // Let the land fall away gently to reveal the hills behind the meadow.
  const valley=.34+.14*sin(x*.17+s*.09)+.09*cos(x*.37-s*.11)+.28*smooth(10,21,a)
  return ground+(valley-ground)*smooth(80,98,s)
}
// Keep the four hoof contacts on one patch of level ground, blending
// back into the bank outside the deer's stance.
export const stags=[[20.3,-1.06,1,10],[67.4,-1.18,1.04,2]].map(([s,yaw,scale,phase])=>{
  const x=far(s)+1.15
  return {x,s,yaw,scale,phase,y:naturalHeight(x,s),sn:sin(yaw),cs:cos(yaw)}
})
export const hazel={s:31.32,x:path(31.32)-.68}
function footing(x,s,d){
  const u=(x-d.x)*d.sn-(s-d.s)*d.cs,v=(x-d.x)*d.cs+(s-d.s)*d.sn
  return max(abs(u)-.91,abs(v)-.31)
}
export function grazingClearance(x,s){
  for(const d of stags)if(abs(s-d.s)<1.9)return smooth(.02,.66,footing(x,s,d))
  return 1
}
function height(x,s){
  const h=naturalHeight(x,s)
  if(x>2)for(const d of stags)if(abs(s-d.s)<1.9){
    const t=smooth(0,.64,footing(x,s,d))
    return d.y+(h-d.y)*t
  }
  return h
}
// Placement and the guide's sight lines share the same trail coordinates.
function landmark(s,offset,lift){
  const x=path(s)+offset
  return {x,s,y:height(x,s)+lift}
}
export const sights={
  bally:{...landmark(25,-1,.063),radius:.066},
  hazel:{...hazel,y:height(hazel.x,hazel.s)+.41},
  butterflies:{s:39.5,x:path(39.5)+1.7,y:1.04},
  teddy:landmark(49,.69,.27),
  willow:{...stags[1],y:stags[1].y+1.1}
}
export const world={path,bank,far,height,objects:[]}
