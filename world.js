import {mobile,asset} from './mobile.js?v=bally2'
import * as T from 'three'
const {sin,cos,abs,min,max,PI,hypot}=Math
export function random(seed=7){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
const rnd=random(707)
import {world,smooth,stags,hazel} from './land.js?v=bally2'
export {world,smooth}
const {height,path,bank,far}=world
const loader=new T.TextureLoader()
export function tex(name,srgb=true){
  let map=loader.load(asset(name))
  if(srgb)map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=mobile?2:4
  return map
}
export function surface(id,props={}){
  const hd=['pine_bark','bark_brown_02','forrest_ground_03','forest_ground_05'].includes(id)
  const suffix=hd?'_2k.jpg':'_1k.jpg'
  return new T.MeshStandardMaterial({map:tex(id+'_diff'+suffix),normalMap:tex(id+'_nor_gl'+suffix,false),
    roughnessMap:hd?tex(id+'_rough'+suffix,false):null,roughness:.96,...props})
}
export class Batch {
  pos=[];col=[];uv=[];idx=[]
  v(x,y,z,u,v,r,g,b){this.pos.push(x,y,z);this.uv.push(u,v);this.col.push(r,g,b);return this.pos.length/3-1}
  quad(a,b,c,d){this.idx.push(a,b,d,b,c,d)}
  mesh(scene,mat,cast=false){
    const g=new T.BufferGeometry()
    for(let [k,d,size] of [['position',this.pos,3],['uv',this.uv,2],['color',this.col,3]])g.setAttribute(k,new T.Float32BufferAttribute(d,size))
    g.setIndex(this.idx);g.computeVertexNormals()
    const m=new T.Mesh(g,mat);m.castShadow=cast;m.receiveShadow=true;scene.add(m);return m
  }
}
export function terrain(scene){
  let mat=surface('forrest_ground_03',{vertexColors:true})
  const grass=surface('leafy_grass'),earth=surface('forest_ground_05'),mulch=surface('forest_leaves_02')
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{grass:{value:grass.map},gn:{value:grass.normalMap},earth:{value:earth.map},en:{value:earth.normalMap},er:{value:earth.roughnessMap},lm:{value:mulch.map},ln:{value:mulch.normalMap}})
    shader.fragmentShader='uniform sampler2D grass,gn,earth,en,er,lm,ln;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 soil=texture2D(earth,vMapUv*0.68).rgb;
        vec3 debris=texture2D(lm,vMapUv*.85).rgb;
        float clumps=texture2D(lm,vMapUv*.31).g;
        float edge=smoothstep(.22,.54,clumps*1.7+vColor.g*.64+soil.g*1.4);
        float dirt=smoothstep(.12,.89,vColor.r+.74*clumps);
        float grassMix=smoothstep(.15,.83,vColor.g+(soil.r-.13)*4.);
        vec3 leaf=texture2D(grass,vMapUv*1.18).rgb*vec3(.39,.55,.31);
        vec3 trail=mix(texture2D(map,vMapUv).rgb*vec3(.74,.67,.67),soil*vec3(1.5,1.23,1.1),dirt);
        vec3 duff=debris*mix(vec3(.63,.42,.48),vec3(.39,.61,.38),grassMix);
        diffuseColor.rgb=mix(mix(trail,leaf,grassMix),duff,edge*.85)*vColor.b;
        diffuseColor.rgb*=.72+.65*clumps;
        // The path dissolves into warm grass beyond the last bend.
        float field=smoothstep(37.,44.,vMapUv.y);
        float patches=texture2D(grass,vMapUv*vec2(.11,.29)).g;
        vec3 meadow=texture2D(grass,vMapUv*.83).rgb;
        meadow*=mix(vec3(.48,.52,.21),vec3(1.38,.84,.39),smoothstep(.035,.23,patches));
        diffuseColor.rgb=mix(diffuseColor.rgb,meadow,field);`)
      .replace('#include <color_fragment>','')
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=mix(texture2D(roughnessMap,vMapUv).g,texture2D(er,vMapUv*.68).g,dirt);
        roughnessFactor=clamp(.17+roughnessFactor*.71+edge*.18,.49,.95);`)
      .replace('#include <normal_fragment_maps>',`
        vec3 nT=mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(en,vMapUv*.68).xyz,dirt);
        nT=mix(nT,texture2D(gn,vMapUv*1.18).xyz,grassMix);nT=mix(nT,texture2D(ln,vMapUv*.85).xyz,.79*edge)*2.-1.;
        normal=normalize(tbn*(nT*vec3(1.45,1.45,1.))); `)
  }
  for(let z=-3;z<11;z++){
    const g=new Batch(),w=mobile?157:235,rows=mobile?76:110
    for(let j=0;j<=rows;j++){
      let s=z*10+j*10/rows-5
      for(let i=0;i<w;i++){
        const u=(i/(w-1)-.5)*234/105,x=2+u*(8+9*u*u),d=abs(path(s)-x),ed=max(bank(s)-x,x-far(s))
        let gr=smooth(.41,1.21,d+.14*sin(x*5+s*2)+.18*cos(x*8-s*3)+.09*sin(15*s))*smooth(.08,.47,ed)
        let m=.35+.33*sin(s*1.71+3*x)+.22*cos(x*4-s*2)
        let occ=(.5+.47*smooth(.01,.35,ed))*(1-.45*gr)*(.94+.1*sin(s*2+x))
        let k=g.v(x,height(x,s),-s,x*.48+.03*sin(s),s*.48,m,gr,occ)
        if(i*j)g.quad(k-w-1,k-w,k,k-1)
      }
    }
    g.mesh(scene,mat)
  }
  const stone=riverStone()
  for(const i of [0,1,2,3,4,5,6,7,8,9,-1,-2,-3]){
    const geo=new Batch()
    for(let j=0;j<320;j++){
      const s=i*9+rnd()*9-4,r=rnd(),small=j>92,large=j<12
      let x=large?(rnd()<.5?path(s)-1-rnd()*5:far(s)+rnd()*4):small&&j%2?path(s)+(rnd()-.5)*2.46:(rnd()<.45?bank(s):far(s))+(rnd()-.5)*(j%6?1.18:4)
      let radius=small?.011+r**3*.063:large?.42+r**2*1.04:.06+r**3*.49
      if(abs(x-path(s))<.73+radius&&!small)continue
      const y=height(x,s), base=y-(small?.004:radius*.2)
      if(!small&&y<0&&y>-.34&&j%3===0)radius+=.35
      const bare=small||rnd()<.31
      const level=small?0:radius<.18?1:radius<.44?2:radius<.75?3:4
      const unit=shapes[level],start=geo.pos.length/3
      const color=.68+rnd()*.52,ry=radius*(.54+.62*rnd()),rz=radius*(.72+.65*rnd()),a=rnd()*6.28
      if(!small&&abs(x-path(s))<radius*1.4+1.24&&[13.78,25,49,61.2].some(stop=>abs(stop-s)<2.1))continue
      if(hypot(x-hazel.x,s-hazel.s)<.39+radius*1.6||
         stags.some(d=>hypot(x-d.x,s-d.s)<1.03+radius*1.6))continue
      if(radius>.21)world.objects.push({x,s,y:base,h:ry,r:radius,type:2})
      const ca=cos(a),sa=sin(a),cliff=.45+.3*sin(5*a),slope=.24*cos(3*a)
      for(const [u,v,w] of unit.points){
        // A rounded block with two weathered faces, cut by an inclined fracture.
        const face=v+u*slope+w*.18
        let t=(1/(u**4+v**4+w**4))**.25
        t=1+(t-1)*cliff
        t/=roundedMax(1,face*t/(.92+.13*ca),.24)
        t/=roundedMax(1,(u-w*.36+v*.49)*t/(.94+.14*sa),.21)
        const fault=abs(v+w*.32-u*.11+.47*sin(a*8)+.045*sin(u*6+a))
        const seam=level<3?0:smooth(.115,.008,fault)
        t+=.051*sin(3*u+4*w+a)+.041*cos(5*w-3*v+a)+.027*sin(6*v+u*5)-.048*seam
        if(level>1)t+=.013*sin(u*12+w*15+a)*cos(v*9-w*6)
        const dx=u*radius*t,dz=w*rz*t
        const X=x+dx*ca-dz*sa,Y=base+v*ry*t,Z=-s+dz*ca+dx*sa
        const ground=level<2?y:height(X,-Z)
        const ao=.39+.61*smooth(-.02,min(radius*.39,.17),Y-ground)
        const moss=bare?.08:.72+.25*sa+.18*sin(u*6+v*3-a)+.14*cos(4*w-6*v)
        geo.v(X,Y,Z,0,0,color*ao*(1-.46*seam),moss,radius)
      }
      for(let k of unit.idx)geo.idx.push(k+start)
    }
    geo.mesh(scene,stone,true)
  }
}
function roundedMax(a,b,k){
  const h=max(k-abs(a-b),0)
  return max(a,b)+h*h/(4*k)
}
const shapes=(mobile?[0,1,2,3,5]:[1,2,4,6,9]).map(n=>{
  const pos=new T.IcosahedronGeometry(1,n).attributes.position,lookup=new Map(),points=[],idx=[]
  for(let i=0;i<pos.count;i++){
    const v=[pos.getX(i),pos.getY(i),pos.getZ(i)],k=v.join()
    if(!lookup.has(k)){lookup.set(k,points.length);points.push(v)}
    idx.push(lookup.get(k))
  }
  return {points,idx}
})

function riverStone(){
  const mat=new T.MeshStandardMaterial({vertexColors:true})
  const maps={}
  for(const [key,id] of [['stone','lichen_rock'],['moss','mossy_rock']]){
    maps[key+'Albedo']={value:tex(id+'_diff_2k.jpg')}
    maps[key+'Detail']={value:tex(id+'_nor_gl_2k.jpg',false)}
    maps[key+'Rough']={value:tex(id+'_rough_2k.jpg',false)}
  }
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,maps)
    shader.fragmentShader=`
      uniform sampler2D stoneAlbedo,stoneDetail,stoneRough,mossAlbedo,mossDetail,mossRough;
      vec3 triColor(sampler2D source,vec3 p,vec3 w) {
        return texture2D(source,p.zy).rgb*w.x+
               texture2D(source,p.xz).rgb*w.y+
               texture2D(source,p.xy).rgb*w.z;
      }
      // Reorient each texture's tangent slopes into world space before blending.
      vec3 triSlope(sampler2D source,vec3 p,vec3 w) {
        vec2 x=texture2D(source,p.zy).xy*2.-1.;
        vec2 y=texture2D(source,p.xz).xy*2.-1.;
        vec2 z=texture2D(source,p.xy).xy*2.-1.;
        return vec3(0.,x.yx)*w.x+vec3(y.x,0.,y.y)*w.y+vec3(z,0.)*w.z;
      }
    `+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 pointWS=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec3 nWS=inverseTransformDirection(normalize(vNormal),viewMatrix);
        vec3 weights=nWS*nWS;
        weights*=weights;
        weights/=dot(weights,vec3(1.));
        vec3 rockUV=pointWS*1.07;
        vec3 mossUV=pointWS*.79+vec3(.31,.17,.8);
        vec3 crust=triColor(stoneAlbedo,rockUV,weights);
        vec3 growth=triColor(mossAlbedo,mossUV,weights);
        float stain=(growth.g-.14)*1.5+(growth.g-growth.b)*2.1;
        float waterLine=pointWS.y+.032*stain;
        float wet=1.-smoothstep(.028,.172,waterLine);
        float mossCover=smoothstep(.57,1.16,vColor.g+nWS.y*.48+stain)
             *smoothstep(.06,.18,waterLine)*smoothstep(.08,.27,vColor.b);
        vec3 mineral=mix(crust*vec3(1.02,1.47,1.64),growth*vec3(.72,.74,.91),.4);
        vec3 velvet=growth*vec3(.58,.8,.42);
        diffuseColor.rgb=mix(mineral,velvet,mossCover)*vColor.r*mix(1.,.51,wet);
      `)
      .replace('#include <color_fragment>','')
      .replace('#include <roughnessmap_fragment>',`
        float roughStone=triColor(stoneRough,rockUV,weights).r;
        float roughMoss=triColor(mossRough,mossUV,weights).r;
        float roughnessFactor=mix(roughStone*.82,roughMoss,mossCover);
        roughnessFactor=mix(roughnessFactor,.09+.17*roughStone,wet);
      `)
      .replace('#include <normal_fragment_maps>',`
        vec3 slope=mix(triSlope(stoneDetail,rockUV,weights),
                       triSlope(mossDetail,mossUV,weights),mossCover);
        slope-=nWS*dot(slope,nWS);
        normal=normalize(normal+mat3(viewMatrix)*slope*mix(1.3,.74,wet));
      `)
  }
  return mat
}
