import {mobile} from './mobile.js?v=bally2'
import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {tex,world,smooth} from './world.js?v=bally2'
// Air adds scattered light without ever sampling the background through a surface.
export const atmosphere=`
uniform vec3 sun;
uniform float fade;
vec3 aerial(vec3 color,vec3 ray,float distanceToEye){
  float forwardGlow=exp(-length(ray-sun)*4.7);
  float thick=1.-exp(-pow(max(distanceToEye-1.,0.)*mix(.036,.029,fade),1.85));
  vec3 air=mix(vec3(.067,.058,.094),vec3(.255,.146,.166),fade)
          +vec3(.315,.131,.055)*forwardGlow;
  return mix(color,air,thick*.83);
}`
export const horizon=atmosphere+`
uniform sampler2D woods,hills,surround,dome;
vec4 landscape(vec3 v){
     float a=atan(v.x,-v.z)-atan(sun.x,-sun.z);
     float elevation=asin(clamp(v.y,-1.,1.));
     float b=elevation-asin(sun.y);
     // Keep both azimuth seams under the other panorama. The top of
     // the dome converges to one colour at the pole, in every direction.
     float rear=fract(a/6.2831853);
     a=atan(sin(a),cos(a));
     vec2 uv=vec2(a,b*2.)/2.27;
     vec2 forestUV=uv+vec2(.565,.414), meadowUV=uv+vec2(.522,.316);
     // Compress the distant slopes into the angle below the sun while
     // keeping the disc, cloud layers and light direction registered.
     meadowUV.y+=.82*min(0.,b);
     vec3 forest=texture2D(woods,clamp(forestUV,.002,.998)).rgb;
     vec3 fields=texture2D(hills,clamp(meadowUV,.002,.998)).rgb;
     vec3 grove=texture2D(surround,vec2(clamp((rear-.5)*1.25+.5,.003,.997),
                            clamp(.205+elevation*.9,.003,.997))).rgb;
     // Project the zenith separately to avoid sampling the equirectangular seam.
     vec2 skyUv=vec2(rear,.5+elevation/3.141593);
     vec3 sky=textureLod(dome,skyUv,0.).rgb;
     float shoulder=1.-smoothstep(.0,.45,abs(a));
     sky=mix(sky,textureLod(dome,vec2(.5+a/6.2831853,skyUv.y),0.).rgb,shoulder);
     sky=mix(sky,vec3(.048,.066,.175),smoothstep(.93,1.46,elevation));
     float wing=smoothstep(.64,.97,abs(a));
     vec3 pine=mix(forest*(.7+forest.r*forest.r*2.),grove*.74,wing);
     vec3 valley=mix(fields*(.63+fields.r*fields.r*.49),sky*.87,wing);
     pine=mix(pine,sky*.78,smoothstep(.49,.81,elevation));
     valley=mix(valley,sky*.87,smoothstep(.45,.79,elevation));
     // Haze on the distant tree line meets the opaque valley floor.
     pine=mix(pine,aerial(pine,v,45.),.72*(1.-smoothstep(.02,.53,elevation)));
     vec3 col=mix(pine,valley,fade);
     float d=distance(v,sun);
     return vec4(col+vec3(1.,.51,.19)*(.26*exp(-d*10.)+7.*exp(-d*104.)+16.*(1.-smoothstep(.009,.013,d))),1.);
}`
export const indirect={value:1}
async function bake(report){
 const texture=new T.Data3DTexture(new Uint8Array(64*264*34*4),64,264,34)
 texture.magFilter=texture.minFilter=T.LinearFilter
 const worker=new Worker(new URL('./transport.js',import.meta.url),{type:'module'})
 return new Promise((resolve,reject)=>{
 worker.onerror=reject
 worker.onmessage=({data})=>{
   if(typeof data==='number')return report(data)
   texture.image.data=data
   texture.needsUpdate=true
   worker.terminate()
   resolve(texture)
 }
 worker.postMessage(world.objects)
 })
}
export async function attachGI(scene,lights,report=()=>{}){
 const gi=await bake(report),seen=new Set()
 scene.traverse(o=>{
   const mat=o.material
   if(!mat||seen.has(mat)||(!mat.isMeshStandardMaterial&&!mat.isMeshLambertMaterial))return
   seen.add(mat)
   const wildlife=!!mat.userData.wildlife
   let old=mat.onBeforeCompile,key=mat.customProgramCacheKey()+(wildlife?'_deer':'')
   mat.customProgramCacheKey=()=>key
   mat.onBeforeCompile=function(sh,r){
     old.call(this,sh,r)
     Object.assign(sh.uniforms,lights.sky.material.uniforms,{bounceMap:{value:gi},indirect})
     sh.fragmentShader=atmosphere+'\n'+sh.fragmentShader.replace('#include <fog_fragment>', `
       vec3 viewRay=P-cameraPosition;
       gl_FragColor.rgb=aerial(gl_FragColor.rgb,normalize(viewRay),length(viewRay)*${wildlife?'.49':'1.'});
       `)
     sh.fragmentShader='uniform highp sampler3D bounceMap;uniform float indirect;\n'+sh.fragmentShader.replace('#include <lights_fragment_end>',`
       vec3 P=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
       vec3 N=inverseTransformDirection(geometryNormal,viewMatrix);
       vec3 sampleAt=P+.216*N;
       vec3 probe=(sampleAt.xzy*vec3(3.,-3.,3.)+vec3(27.5,12.5,1.5))/vec3(64.,264.,34.);
       probe.z=clamp(probe.z,.015,.485);
       vec4 upper=texture(bounceMap,probe),lower=texture(bounceMap,probe+vec3(0.,0.,.5));
       upper*=upper;lower*=lower;
       float local=1.-smoothstep(3.9,5.2,P.y);
       float occ=mix(1.,.32+.68*upper.a,local);
       vec3 bounce=mix(lower.rgb,upper.rgb,.5+.40*N.y)*2.;
       irradiance=irradiance*occ+indirect*bounce*local*2.35;
       iblIrradiance*=occ;
       #include <lights_fragment_end>`)
   }
 })
}
export async function lighting(scene){
 const hdr=await new HDRLoader().loadAsync('assets/autumn_forest_03.hdr')
 hdr.mapping=T.EquirectangularReflectionMapping;scene.environment=hdr;scene.environmentIntensity=.13
 const sun=new T.DirectionalLight(0xffbf78,6.6),skyLight=new T.HemisphereLight(0xd3dbff,0xb299a1,.67)
 sun.castShadow=true;sun.shadow.mapSize.setScalar(mobile?1024:2048)
 Object.assign(sun.shadow.camera,{top:10,bottom:-10,left:-14,right:14,near:1,far:59})
 sun.shadow.bias=-.00009;sun.shadow.normalBias=.008;sun.shadow.radius=1.5
 scene.add(sun,sun.target,skyLight)
 scene.fog=new T.FogExp2(0x958593,.047)
 const dir=new T.Vector3(.405,.211,-1).normalize()
 const fade={value:0}
 const sky=new T.Mesh(new T.SphereGeometry(102,48,32),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,
   uniforms:{surround:{value:tex('woods360.png')},dome:{value:tex('sky360.png')},woods:{value:tex('woods.png')},hills:{value:tex('hills.png')},fade,sun:{value:dir}},
   vertexShader:`varying vec3 look;void main(){look=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 look;
   ${horizon}
   void main(){gl_FragColor=landscape(normalize(look));}`
 }))
 sky.material.uniforms.dome.value.wrapT=T.ClampToEdgeWrapping
 sky.renderOrder=-10;scene.add(sky)
 function move(camera,s){
   fade.value=smooth(37,44,s)
   sky.position.copy(camera.position)
   dir.set(.405,.18-.127*fade.value,-1).normalize()
   sun.target.position.set(world.path(s)+.8,1.8,-s-2)
   sun.position.copy(sun.target.position).addScaledVector(dir,32)
   scene.fog.density=.046-.024*fade.value
   skyLight.intensity=.48+.21*fade.value
 }
 return {sun,dir,move,fade,sky}
}
