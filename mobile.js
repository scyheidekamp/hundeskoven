// Pick a single asset set per session, including through orientation changes.
// The query switch also lets a desktop browser preview the phone build.
const preset = typeof location==='undefined' ? null : new URLSearchParams(location.search).get('quality')
export const mobile = preset==='mobile' || (preset!=='desktop' &&
  typeof matchMedia==='function' && (matchMedia('(pointer:coarse)').matches ||
  (navigator.maxTouchPoints>0 && Math.min(screen.width,screen.height)<=1024)))

const compactAssets = false
export const asset = name => (compactAssets || mobile) ? 'assets/mobile/'+name.replace(/\.png$/,'.jpg') : 'assets/'+name

// A small dead zone lets the thumb rest. The outside quarter of the
// ring accelerates from walking to running, in any camera-relative direction.
export function stickVector(x,y){
  const distance=Math.hypot(x,y)
  if(distance<=.13)return {right:0,forward:0,run:0}
  const walk=Math.min(1,(distance-.13)/.48)
  const run=Math.min(1,Math.max(0,(distance-.72)/.28))
  return {right:x/distance*walk,forward:-y/distance*walk,run}
}
export function thumbstick(pad,move){
  const knob=pad.firstElementChild
  let id=null,box
  function reset(){
    if(id===null)return
    id=null
    pad.classList.remove('active','running')
    knob.style.transform=''
    move(stickVector(0,0))
  }
  function update(e){
    if(e.pointerId!==id)return
    const radius=box.width*.36
    const x=(e.clientX-box.left-box.width/2)/radius
    const y=(e.clientY-box.top-box.height/2)/radius
    const state=stickVector(x,y)
    const reach=radius/Math.max(1,Math.hypot(x,y))
    knob.style.transform='translate('+x*reach+'px,'+y*reach+'px)'
    pad.classList.toggle('running',state.run>.15)
    move(state)
  }
  pad.onpointerdown=e=>{
    if(id!==null||e.button!==0)return
    id=e.pointerId
    pad.setPointerCapture(id)
    box=pad.getBoundingClientRect()
    pad.classList.add('active')
    update(e)
  }
  pad.onpointermove=update
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
    if(id===e.pointerId)reset()
  }
  addEventListener('blur',reset)
  addEventListener('resize',reset)
  return reset
}

// Adjust the framebuffer only after a sustained change in frame time.
// Ignore initial shader compilation, interruptions and single slow frames.
export function adaptiveScale(resize){
  let frames=0,seconds=0,cooldown=1.5,scale=1
  return dt=>{
    if(dt<=0||dt>.25)return
    if(cooldown>0){cooldown-=dt;return}
    seconds+=dt
    frames++
    if(seconds<2)return
    const fps=frames/seconds
    const next=fps<26?Math.max(.62,scale-.13):fps>45?Math.min(1,scale+.08):scale
    frames=seconds=0
    if(next===scale)return
    scale=next
    cooldown=2
    resize(scale)
  }
}
