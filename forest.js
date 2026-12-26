import {mobile,asset} from './mobile.js?v=bally2'
import * as T from 'three'
import {world,random,Batch,surface,smooth,tex} from './world.js?v=bally2'
const {abs,sin,cos,min,max,PI,hypot}=Math,V=T.Vector3,tau=PI*2
const {path,bank,far,height}=world
// Separate the original trail layout seed from the finer canopy details.
const r=random(2888564853),detail=random(8023)
// Branch atlases composed of individual photographed fir tips and leaflets.
async function canopy(){
 const c=document.createElement('canvas'),p=c.getContext('2d')
 c.width=c.height=2048
 const [diff,mask]=await Promise.all(['diff','alpha'].map(k=>new T.ImageLoader().loadAsync(asset('twig_'+k+'.png'))))
 const tip=document.createElement('canvas'),g=tip.getContext('2d')
 tip.width=diff.width;tip.height=diff.height
 g.drawImage(mask,0,0);const a=g.getImageData(0,0,tip.width,tip.height).data
 g.drawImage(diff,0,0);const d=g.getImageData(0,0,tip.width,tip.height)
 for(let i=0;i<a.length;i+=4)d.data[i+3]=min(255,a[i]*1.45)
 g.putImageData(d,0,0)
 // The atlas keeps individual sprays separated even at the middle mip levels.
 // Each row has a different branching pattern. Only stems connect their tips.
 const rand=random(1235)
 function stem(x,y,u,v,w){
   p.strokeStyle='#4b3624';p.lineWidth=w;p.beginPath();p.moveTo(x,y);p.lineTo(u,v);p.stroke()
 }
 function tuft(x,y,angle,broad,scale){
   p.save();p.translate(x,y);p.rotate(angle)
   if(broad){
     const l=(14+rand()*21)*scale,h=45+rand()*35,light=31+rand()*21
     p.scale(.42+rand()*.45,1)
     const grad=p.createLinearGradient(-l*.6,0,l*.6,0)
     for(const [offset,bias] of [[0,0],[.5,8],[.54,-8],[1,1]])
       grad.addColorStop(offset,'hsl('+h+' 55% '+(light+bias)+'%)')
     p.fillStyle=grad;p.beginPath();p.moveTo(0,0)
     p.bezierCurveTo(-l*.71,-l*.17,-l*.55,-l*.79,0,-l)
     p.bezierCurveTo(l*.48,-l*.73,l*.57,-l*.12,0,0);p.fill()
   }else{
     const l=(46+rand()*40)*scale
     p.drawImage(tip,73*tip.width/256,100*tip.height/256,90*tip.width/256,99*tip.height/256,-l*.485,-l,l*.92,l)
   }
   p.restore()
 }
 for(let row=0;row<2;row++)for(let broad=0;broad<2;broad++){
   p.save();p.translate(1024*broad+512,1024*row+1019);p.lineCap='round'
   function grow(x,y,a,len,depth){
     const count=depth===0?13:depth===1?6:3,side=depth===1?Math.sign(a):0
     for(let j=0;j<count;j++){
       const t=(j+1)/count
       a+=(rand()-.5)*(depth?.33:.12)-side*.046
       const u=x+len/count*sin(a),v=y-len/count*cos(a)
       stem(x,y,u,v,[16,6,2][depth]*(1-.82*t))
       for(const sign of [-1,1]){
         const angle=a+sign*(.49+.66*rand()+.14*row)
         if(j===0||rand()<(depth?.12:.17))continue
         if(depth<(broad?2:1)){
           const ratio=depth?.24+.26*rand():(.50-.32*t)*(.68+.39*rand())
           grow(u,v,angle,len*ratio,depth+1)
         }else tuft(u,v,angle,broad,.8+.26*rand())
       }
       x=u;y=v
     }
     tuft(x,y,a,broad,1.12)
   }
   grow(0,0,0,825,0)
   p.restore()
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
export async function makeTrees(scene){
 const map=await canopy(),wind={value:0}
 const leaves=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.21})
 leaves.onBeforeCompile=sh=>{
   sh.uniforms.gust=wind
   sh.vertexShader='uniform float gust;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
   vec3 transformed = position + fract(uv.y*2.)*vec3(.041,.032,.02)*(sin(position.z*1.6+gust*1.43)+.55*sin(position.x*3.+gust*2.9));`)
   // Light passed through a leaf softens the transition across the folds.
   sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 sunDirection=directionalLights[0].direction;
     float wrap=.05+.17*pow(max(0.,dot(-normalize(vViewPosition),sunDirection)),3.);
     outgoingLight+=diffuseColor.rgb*directionalLights[0].color*wrap;
     #include <opaque_fragment>`)
 }
 const bark=['bark_brown_02','pine_bark'].map(id=>surface(id,{vertexColors:true,side:T.DoubleSide,normalScale:new T.Vector2(1.42,1.42)}))
 const barkMoss=tex('forest_leaves_02_diff_1k.jpg'),silver=tex('birch.png')
 for(const [index,mat] of bark.entries()){
   mat.onBeforeCompile=sh=>{
     sh.uniforms.forestMoss={value:barkMoss}
     sh.uniforms.silver={value:silver}
     sh.uniforms.lightTrunk={value:1-index}
     sh.vertexShader='varying vec3 barkPos;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       barkPos=position;`)
     sh.fragmentShader='varying vec3 barkPos; uniform sampler2D forestMoss,silver; uniform float lightTrunk;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
       vec3 base=texture2D(map,vMapUv).rgb;
       vec3 lich=texture2D(forestMoss,vMapUv*.77).rgb;
       vec3 birch=texture2D(silver,vMapUv*.88).rgb;
       float t=smoothstep(.48,1.69,barkPos.y+lich.g*3.-base.r*4.);
       float patches=smoothstep(.16,.27,lich.g+base.g*.91-.045*t);
       float moss=clamp((1.-t)*(.5+2.*lich.g)+patches*.46,0.,.94);
       base=mix(base,birch*.61,lightTrunk*t);
       diffuseColor.rgb=mix(base,lich*vec3(.39,.64,.27),moss);
       diffuseColor.rgb*=.58+min(1.1,texture2D(map,vMapUv*2.85).g*4.3);`)
   }
 }
 for(const sector of [0,1,2,3,4,5,6,7,-1,-2,-3,-4,-5,8,9,10,11]){
  const logs=[new Batch(),new Batch()],f=new Batch()
  function tube(g,pts,radii,n,c=1){
    let h=0,axis=new V(.7,0,.7)
    for(let i=0;i<pts.length;i++){
     let center=pts[i],t=pts[min(i+1,pts.length-1)].clone().sub(pts[max(0,i-1)]).normalize(),side=new V().crossVectors(t,axis).normalize()
     axis.crossVectors(side,t).normalize()
     if(i)h+=center.distanceTo(pts[i-1])
     for(let j=0;j<=n;j++){
       let a=tau*j/n,d=radii[i]*(1+.065*sin(a*5+i*.38)+.042*cos(a*3-i*.42)+.026*sin(11*a+i*.6)),v=center.clone().addScaledVector(axis,cos(a)*d).addScaledVector(side,sin(a)*d)
       let l=c*(.48+.52*smooth(0,.63,h))*(.88+.12*sin(a*6))
       let k=g.v(v.x,v.y,v.z,j/n*max(.35,Math.round(radii[0]*3.8)),h*.83,l,l*.97,l*.91)
       if(i*j)g.quad(k-n-2,k-n-1,k,k-1)
     }
    }
  }
  // Bend and twist each spray along its woody axis, then fold the two
  // halves independently. Hanging branchlets break up edge-on silhouettes.
  function spray(base,a,len,rise,broad,b,tint,tilt,child=false){
    const row=detail()<.5?0:.5,col=broad?.5:0
    const width=len*(.41+detail()*.23),twist=detail()*1.08-.54
    const bend=len*(detail()-.5)*(child?.24:.042),sag=len*(broad?.075:.125)
    const ca=cos(a),sa=sin(a),steps=mobile?(child?1:2):child?2:4
    for(let j=0;j<=steps;j++){
      const t=j/steps,l=len*t,y=rise*t-sag*sin(PI*t),roll=tilt+twist*t
      for(let i=0;i<3;i++){
        const d=(i-1)*width,v=d*cos(roll)+bend*sin(t*PI)
        const h=d*sin(roll)-abs(d)*(.19+.23*sin(PI*t))
        const light=b*(.68+.46*t)*(.93+.12*detail())
        const k=f.v(base.x+ca*l-v*sa,base.y+y+h,base.z+sa*l+v*ca,
          col+.002+i*.248,row+.002+t*.496,light*(tint?1.39:.81),light*(tint?.95:1.04),light*.61)
        if(i*j)f.quad(k-4,k-3,k,k-1)
      }
    }
  }
  function bough(base,a,len,rise,broad,branchlets=false){
    const b=.51+.66*r(),tint=broad&&r()<.46,tilt=r()*1.04-.52
    spray(base,a,len,rise,broad,b,tint,tilt)
    if(!branchlets)return
    for(const sign of [-1,1]){
      const t=.27+.33*detail(),l=len*(.36+.19*detail())
      const start=base.clone().add(new V(cos(a)*len*t,rise*t-len*(broad?.075:.125)*sin(t*PI),sin(a)*len*t))
      const lift=l*(broad?.06+.67*detail():-.24-.54*detail())
      spray(start,a+sign*(.5+.62*detail()),l,lift,broad,b,tint,sign*(.69+.67*detail()),true)
    }
  }
  function tree(x,s,R,lean,leanZ,birch=false){
    let y=height(x,s),base=new V(x,y-.22,-s),near=abs(x-path(s))<7
    world.objects.push({x,s,y,r:R,h:14,type:1})
    let g=logs[birch?0:1],pts=[],rs=[],seed=r()*8,L=12+8*r(),c=birch?1.7:.46+r()*.48
    function trunkPoint(t){return base.clone().add(new V(t*lean+.09*(sin(seed+t*.75)-sin(seed)),t,t*leanZ+.06*sin(t)))}
    const knots=[0,.21,.38,.54,.79,1.03,1.3,1.68,2.14,2.8,3.54,4.59,6,9,12,(12+L)*.5,L]
    for(const t of knots){
      pts.push(trunkPoint(t));rs.push(R*(1+.58*Math.exp(-t*2.6)-.72*t/L-.266*smooth(.58,1,t/L)))
    }
    // Seat the branch bases on the actual polygonal centreline, even
    // where the trunk is only a few centimetres across.
    function at(t){
      const i=knots.findIndex(h=>h>=t)
      return pts[i-1].clone().lerp(pts[i],(t-knots[i-1])/(knots[i]-knots[i-1]))
    }
    tube(g,pts,rs,mobile?(near?18:7):near?32:10,c)
    if(near)for(let j=0;j<7;j++){
      const a=j*.897+r()*.5,len=R*(2.25+r()*2.2)
      let ps=[],sizes=[]
      for(let k=0;k<=6;k++){
        let t=k/6,d=R*.54+t*len,u=x+cos(a+.12*sin(k))*d,z=s+sin(a+.09*sin(k))*d
        ps.push(new V(u,height(u,z)+R*(1.11*Math.exp(-6*t)-.19*t)-.045,-z))
        sizes.push(.34*R*(1-t)*(.7+.5*r())+.014)
      }
      tube(g,ps,sizes,mobile?7:11,.82)
    }
    const low=near?4.2+r()*3.7:3.3+r()*5,count=near?32:17
    // Fill the complete height of each trunk. Short upper whorls surround
    // the leader while the older lower branches arch out and down.
    for(let j=0;j<count;j++){
      const u=(j+detail()*.68)/count,t=low+(L-low)*u
      const origin=at(t),a=2.4*j+seed+r()*.67
      const taper=birch?1-.59*smooth(.58,1,u):1-.81*u**1.92
      const len=(1.87+r()*1.97)*taper
      const rise=birch?.64+r()*1.77:len*(-.26+.33*r()+.66*u**2)
      bough(origin,a,len,rise,birch,near&&u<.86)
      // Intermediate whorls close the gaps between narrow upper sprays.
      if(u>.39||!near){
        const l=len*(.73+.29*detail())
        spray(at(t-.12),a+2.92+detail()*.48,l,rise*.71+l*(detail()-.5)*.28,
          birch,.64+.43*detail(),birch&&detail()<.35,detail()-.5,true)
      }
      if(near||j<7){
        const m=origin.clone().add(new V(cos(a)*len*.48,rise*.48-len*(birch?.075:.125),sin(a)*len*.48))
        const end=origin.clone().add(new V(cos(a)*len*.87,rise*.86-len*.046,sin(a)*len*.87))
        const radius=min(.028+.145*R,len*.029)
        tube(g,[origin,m,end],[radius,radius*.48,.006],near?5:3,.46)
        if(near&&j<13)bough(m,a+.46,len*.53,rise*.3-.36,birch)
      }
    }
    for(let j=0;j<4;j++){
      const a=seed+1.57*j
      spray(at(L-.69+detail()*.43),a,.31+detail()*.51,.69+detail()*.83,birch,.94,false,.75*j,true)
    }
    // Old snapped limbs beneath the green crown.
    if(near)for(let j=0;j<5;j++){
      const a=seed+2.4*j,b=at(low-2.2+detail()*2.2),d=R+.28+.79*detail()
      const m=b.clone().add(new V(cos(a)*d*.63,.07,sin(a)*d*.63))
      const end=b.clone().add(new V(cos(a)*d,.17+.35*detail(),sin(a)*d))
      tube(g,[b,m,end],[R*.17,.026,.008],5,.62)
      if(j%2)tube(g,[m,m.clone().add(new V(cos(a+.73)*.34,.09,sin(a+.73)*.34))],[.017,.003],4,.59)
    }
  }
  if(sector===0){
    tree(path(3)-1.68,3.05,.415,.32,-.055,true)
    tree(path(6)-2.34,6.3,.33,.13,-.07,true)
    tree(far(8)+.53,8,.49,-.13,.025)
  }
  for(let i=0;i<20;i++){
    let s=sector*7+r()*7,left=i%2,offset=1.42+r()**1.48*11
    if(!sector&&offset<3.1)continue
    let x=left?path(s)-offset:far(s)+offset-.87
    if(sector>=0&&!left&&abs(x-path(0)-.42*s)<2.33&&s<30)continue
    if(sector>=8){
      if(offset<6.4||(!left&&s<77)||r()<.36)continue
      // Keep the two mature pines with the stand on the eastern margin.
      if(!left)x+=6.8
    }
    tree(x,s,.098+r()**1.3*.41,(r()-.5)*.32,(r()-.5)*.23,r()<.25)
  }
  if(sector<8&&abs(sector%2)===1){
    let s=sector*7+4,x=far(s)+1.4,ps=[],rs=[]
    for(let j=0;j<=8;j++){
      ps.push(new V(x-j*.59,height(x,s)+.12-j*.121+.05*sin(j*2),-s+j*.31));rs.push(.21-j*.008)
    }
    tube(logs[0],ps,rs,12,.73)
  }
  if(sector===11){
    // The woodland thins into irregular groups of young spruce. Each
    // crown has a distinct silhouette and moves in parallax with the bank.
    const seed=random(63200)
    function spruce(x,s,H){
      const base=new V(x,height(x,s)-.09,-s)
      const stem=new V(H*(seed()-.5)*.11,H,H*(seed()-.5)*.08)
      const low=.10+.24*seed(),width=H*(.18+.16*seed()),tone=.38+.52*seed()
      const count=21+Math.floor(H*5),phase=seed()*tau
      tube(logs[1],[base,base.clone().addScaledVector(stem,.66),base.clone().add(stem)],
        [H*.022,H*.011,.004],5,.43)
      for(let j=0;j<count;j++){
        const f=(j+seed()*.8)/count,h=low+(1-low)*f
        const a=phase+2.4*j+seed()*.5
        const len=width*(.72+seed()*.49)*(1-.9*f**1.25)
        const rise=len*(-.49+.42*seed()+.95*f*f)
        const origin=base.clone().addScaledVector(stem,h)
        spray(origin,a,len,rise,false,tone*(.57+.56*f),false,seed()-.5,true)
        // A second, drooping spray gives the undersides shadow and depth.
        if(f<.8) spray(origin,a+.22,len*.83,rise-.29*len,false,tone*.65,false,1.3*seed()-.65,true)
      }
    }
    for(const [x,s,span,count,high] of [
       [-15,92,4.7,15,7.6],[-8,99,5,14,5.5],[-5,88,2.1,5,3.8],
       [-1,102,3,7,3.6],[5,98,1.9,6,2.2],[8,89,1.3,4,1.5],
       [19,101,2.7,6,3.3],[19,84,3.6,11,6.8],[20,70,2.3,6,4.3]
    ]){
      for(let j=0;j<count;j++){
        const angle=j*2.4,d=span*Math.sqrt(j/count)
        const X=x+d*cos(angle),S=s+d*sin(angle)*.79
        if(height(X,S)>.1)spruce(X,S,high*(.59+.47*seed())*(1-.38*j/count))
      }
    }
  }
  for(let i=0;i<2;i++)if(logs[i].idx.length)logs[i].mesh(scene,bark[i],true)
  if(f.idx.length)f.mesh(scene,leaves,true)
 }
 return t=>{wind.value=t}
}
