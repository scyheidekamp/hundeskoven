import {mobile} from './mobile.js?v=bally2'
import * as T from 'three'
export function lens(renderer,lighting){
 const {sun,dir,fade}=lighting
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1)})
 const haze=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 const plane=new T.PlaneGeometry(2,2),camera=new T.OrthographicCamera()
 const vertexShader='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
 const U={image:{value:target.texture},depth:{value:target.depthTexture},shadowTex:{value:null},shadowMatrix:{value:sun.shadow.matrix},inv:{value:new T.Matrix4()},origin:{value:null},sunDir:{value:dir},fade,air:{value:haze.texture},px:{value:new T.Vector2()}}
 function pass(fragmentShader){
   let m=new T.Mesh(plane,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:U,depthTest:false,depthWrite:false}))
   m.frustumCulled=false;return m
 }
 const mist=pass(`varying vec2 v;uniform sampler2D shadowTex,image,depth;uniform mat4 inv,shadowMatrix;uniform vec3 origin,sunDir;uniform float fade;
 void main(){
   float d=texture2D(depth,v).r;
   vec4 wp=inv*vec4(v*2.-1.,d*2.-1.,1.);
   vec3 ray=wp.xyz/wp.w-origin;
   float lengthRay=min(length(ray),23.);ray=normalize(ray);
   vec3 p=(shadowMatrix*vec4(origin,1.)).xyz;
   vec3 dp=(shadowMatrix*vec4(ray*lengthRay/36.,0.)).xyz;
   p+=dp*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
   float sum=0.;
   for(int i=0;i<36;i++){
      float z=dot(texture2D(shadowTex,p.xy),vec4(.99609375,.00389099,.0000152,0.));
      sum+=step(p.z-.0002,z);
      p+=dp;
   }
   float b=distance(ray,sunDir);
   float f=(.08+.91*exp(-b*4.)+.61*exp(-b*16.))*sum*lengthRay*.00162*(1.-fade*.79);
   vec3 blur=vec3(0.);
   for(int i=0;i<12;i++){
     float a=float(i)*2.3999;
     blur+=min(texture2D(image,v+vec2(cos(a)*.56,sin(a))*.0026*float(i)).rgb,vec3(3.));
   }
   gl_FragColor=vec4(blur/12.,f);
 }`)
 const final=pass(`varying vec2 v;uniform sampler2D image,air,depth;uniform vec2 px;
 float viewZ(vec2 uv){return .045/(1.-texture2D(depth,uv).r*(1.-.045/130.));}
 // Estimate contact darkening from opposing depth samples. Planar
 // slopes cancel and the range gate rejects silhouettes.
 float obscurance(vec2 uv,float z,float r){
   float dz=z-viewZ(uv);
   return clamp(dz/r,-1.,1.)*(1.-smoothstep(.15,.55,abs(dz)));
 }
 vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){
   vec2 p=v-.5;
   vec3 src=texture2D(image,v).rgb;
   vec4 haze=texture2D(air,v)*.38;
   for(int i=0;i<8;i++){
     float a=float(i)*2.4;
     haze+=texture2D(air,v+vec2(cos(a),sin(a))*px*mix(2.,6.,float(i)/8.))*.0775;
   }
   float z=viewZ(v);
   float ao=0.;
   if(z<11.){
     for(int j=0;j<6;j++){
       float phi=float(j)*2.3999;
       float r=.014+.012*float(j);
       vec2 ofs=vec2(px.x/px.y*cos(phi),sin(phi))*r/max(z,1.);
       ao+=max(0.,obscurance(v+ofs,z,r)+obscurance(v-ofs,z,r)-.06);
     }
   }
   vec3 c=src*exp(-.094*ao)+haze.a*vec3(1.,.48,.21)+.092*haze.rgb;
   c*=1.-.84*dot(p,p);
   c=aces(c*1.11);
   c=mix(c,vec3(dot(c,vec3(.23,.66,.11))),.105);
   c=pow(c,vec3(.4545));
   c=c*vec3(1.02,.985,.975)+vec3(.009,.013,.028);
   c+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)*.014;
   gl_FragColor=vec4(c,1.);
 }`)
 return function draw(scene,cam){
   const {width:w,height:h}=renderer.domElement
   const factor=mobile?4:3
   target.setSize(w,h);haze.setSize(Math.ceil(w/factor),Math.ceil(h/factor))
   renderer.setRenderTarget(target);renderer.render(scene,cam)
   U.shadowTex.value=sun.shadow.map.texture;U.origin.value=cam.position
   U.inv.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse)
   U.px.value.set(1/w,1/h)
   renderer.setRenderTarget(haze);renderer.render(mist,camera)
   renderer.setRenderTarget(null);renderer.render(final,camera)
 }
}
