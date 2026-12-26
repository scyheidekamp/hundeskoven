import {sights} from './land.js?v=bally2'
import * as T from 'three';
import {random} from './world.js?v=bally2';

const {sin,cos,PI}=Math;
const tau=2*PI;
const v=(...p)=>new T.Vector3(...p);

// Batch the fabric, its short pile, and the stitching into a single draw.
function sewingKit(parent,rng){
  const pos=[],norm=[],rgb=[],idx=[];
  function vertex(p,n,c,l=1){
    pos.push(p.x,p.y,p.z);
    norm.push(n.x,n.y,n.z);
    rgb.push(c.r*l,c.g*l,c.b*l);
    return pos.length/3-1;
  }
  function add(g,color,shade){
    const base=pos.length/3;
    const {position,normal}=g.attributes;
    for(let i=0;i<position.count;i++){
      const p=v().fromBufferAttribute(position,i);
      vertex(p,v().fromBufferAttribute(normal,i),color,shade?shade(p):1);
    }
    for(const i of g.index.array)idx.push(i+base);
    g.dispose();
  }
  function plush(center,radii,hue,roll=0,pile=0,count=0){
    const origin=v(...center),scale=v(...radii),color=new T.Color(hue);
    const rot=new T.Quaternion().setFromAxisAngle(v(0,0,1),roll);
    const segments=count>2000?48:24;
    const g=new T.SphereGeometry(1,segments,segments/2);
    g.scale(...radii).rotateZ(roll).translate(...center);
    // Mottled fibres, slightly darker on the contact side of each cushion.
    function tone(p) {
      return (.93+.085*sin(103*p.x+42*p.z)*cos(93*p.y-62*p.x)+.05*sin(205*p.z-159*p.y))*
        (.8+.22*(p.y-origin.y)/scale.y);
    }
    add(g,color,p=>tone(p)*(.88+.21*rng()));
    for(let j=0;j<count;j++){
      const y=2*(j+rng())/count-1,r=Math.sqrt(1-y*y),a=j*2.39996323+rng()*.37;
      const unit=v(r*cos(a),y,r*sin(a));
      const p=unit.clone().multiply(scale).applyQuaternion(rot).add(origin);
      const n=unit.divide(scale).applyQuaternion(rot).normalize();
      const direction=v(rng()-.5,rng()-.79,rng()-.5);
      const axis=direction.clone().cross(n).normalize();
      const h=pile*(.46+.76*rng())*(.87+.13*cos(p.x*92+p.y*56));
      const w=.00053+h*.106;
      const tip=p.clone().addScaledVector(n,h*.76).addScaledVector(direction,h*.91);
      const l=tone(p)*(.9+.42*rng());
      p.addScaledVector(n,-.00022);
      const id=vertex(p.clone().addScaledVector(axis,-w),n,color,l*.67);
      vertex(p.clone().addScaledVector(axis,w),n,color,l*.72);
      vertex(tip,n,color,l*1.35);
      idx.push(id,id+1,id+2);
    }
  }
  function thread(line,hue,width,steps=12,closed=false){
    const curve=new T.CatmullRomCurve3(line,closed);
    const tube=new T.TubeGeometry(curve,steps,width,6,closed);
    add(tube,new T.Color(hue));
  }
  function finish(){
    const geo=new T.BufferGeometry();
    for(const [name,data] of [['position',pos],['normal',norm],['color',rgb]])
      geo.setAttribute(name,new T.Float32BufferAttribute(data,3));
    geo.setIndex(idx);
    const mat=new T.MeshStandardMaterial({roughness:.92,side:T.DoubleSide,vertexColors:true});
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal *= faceDirection;
      `).replace('#include <opaque_fragment>',`
        float fuzz = pow(1.-abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.)),3.);
        outgoingLight += diffuseColor.rgb * (.09+.21*fuzz);
        #include <opaque_fragment>
      `);
    };
    const assembled=new T.Mesh(geo,mat);
    assembled.castShadow=assembled.receiveShadow=true;
    parent.add(assembled);
  }
  return {plush,thread,finish};
}

export function tennisBall(group,rng){
  const {plush,thread,finish}=sewingKit(group,rng);
  plush([0,0,0],[.11,.11,.11],0xff7011,0,.0036,12500);
  const seam=[];
  for(let i=0;i<160;i++){
    const t=i*tau/160;
    seam.push(v(.75*cos(t)-.25*cos(3*t),.75*sin(t)+.25*sin(3*t),.8660254*cos(2*t)).multiplyScalar(.109));
  }
  thread(seam,0xfff4cd,.0065,224,true);
  finish();
  group.rotation.set(-.42,.49,-.69);
}

function teddy(group,rng){
  const {plush,thread,finish}=sewingKit(group,rng);
  const oat=0xe6bc8b, honey=0xdbab72, ecru=0xffe6bd, cocoa=0x61392d, yarn=0x89543e;
  plush([0,.148,0],[.119,.143,.098],honey,0,.009,5300);
  plush([0,.341,.013],[.141,.121,.113],oat,-.065,.01,7600);
  for(const sign of [-1,1]){
    // Round ears with a shorter, darker inner nap.
    plush([sign*.11,.428-sign*.006,.006],[.057,.054,.038],honey,0,.009,1150);
    plush([sign*.114,.43-sign*.006,.034],[.035,.035,.014],0xb77655,0,.004,410);
    // Loosely jointed arms, broad upturned feet and oval suede pads.
    plush([sign*.123,.167,.018],[.045,.108,.051],honey,sign*.46,.009,1550);
    plush([sign*.091,.069,.076],[.068,.068,.095],oat,sign*.24,.009,1950);
    plush([sign*.095,.068,.157],[.049,.051,.018],0xbd845d,sign*.16,.003,600);
    const stitch=t=>v(sign*.095+.045*cos(t),.068+.047*sin(t),.165);
    for(let j=0;j<20;j++){
      const t=j*tau/20;
      thread([stitch(t),stitch(t+.16)],ecru,.0014,2);
    }
    // Tiny highlights in the glass eyes.
    const eye=new T.Mesh(new T.SphereGeometry(.014,18,12),
      new T.MeshStandardMaterial({color:0x211515,roughness:.17}));
    eye.position.set(sign*.058,.352-sign*.004,.118);
    group.add(eye);
    plush([eye.position.x-.004,eye.position.y+.005,.13],[.003,.003,.003],0xfffdeb);
  }
  plush([0,.304,.116],[.066,.054,.037],ecru,0,.004,1100);
  plush([0,.324,.151],[.026,.018,.012],0x43251c);
  thread([v(0,.32,.153),v(0,.3,.155),v(0,.293,.154)],cocoa,.0022);
  for(const sign of [-1,1]){
    thread([v(0,.293,.154),v(sign*.013,.287,.152),v(sign*.027,.294,.15)],cocoa,.0021);
  }
  // An old repair in the centre of the forehead.
  function mend(t,offset=0){
    return v(offset+.005*sin(4*t),.341+.127*sin(t),.013+.119*cos(t));
  }
  thread([mend(.21),mend(.65),mend(1.05),mend(1.63)],yarn,.00145);
  for(let i=0;i<12;i++){
    const a=.27+i*.107;
    thread([mend(a,-.005),mend(a+.022,.005)],yarn,.0013,2);
  }
  // Faded red heart sewn to the front of the bear.
  const red=0xc03c36;
  for(const sign of [-1,1]){
    plush([sign*.014,.157,.097],[.021,.034,.011],red,-sign*.62,.002,160);
  }
  function heart(t){
    const y=13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t);
    return v(.035*sin(t)**3,.164+.00205*y,.107);
  }
  for(let i=0;i<19;i++){
    const a=i*tau/19;
    thread([heart(a),heart(a+.155)],ecru,.0012,2);
  }
  finish();
  group.rotation.set(-.137,-.19,-.038);
  group.scale.setScalar(.975);
}

// Conform a soft contact shadow to the changing trail height.
function contact(scene,world,x,s,r){
  const g=new T.PlaneGeometry(2*r,2*r,12,12);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const dx=p.getX(i),ds=p.getY(i);
    p.setXYZ(i,x+dx,world.height(x+dx,s+ds)+.006,-s-ds);
  }
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 q;
    void main(){ q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec2 q;
    void main(){gl_FragColor=vec4(.014,.007,.004,.71*pow(max(0.,1.-dot(q,q)),2.));}`
  });
  const shadow=new T.Mesh(g,m);
  scene.add(shadow);
  return shadow;
}

function glow(scene,x,y,z,byBall){
  const geometry=new T.BufferGeometry(), positions=new T.Float32BufferAttribute(new Float32Array(21),3);
  geometry.setAttribute('position',positions);
  const material=new T.ShaderMaterial({
    blending:T.AdditiveBlending,depthWrite:false,transparent:true,
    uniforms:{time:{value:0},byBall:{value:byBall}},
    vertexShader:`uniform float time;uniform bool byBall;varying float strength;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mv;
      float closeUp=byBall?1.-smoothstep(3.6,7.,length(mv.xyz)):0.;
      gl_PointSize=clamp((115.-68.*closeUp)/max(.1,-mv.z),7.,94.);
      strength=(1.-.86*closeUp)*(.66+.34*sin(float(gl_VertexID)*4.74+time*2.6))*(1.-smoothstep(12.,24.,length(mv.xyz)));
    }`,
    fragmentShader:`varying float strength;
    void main(){
      vec2 uv=gl_PointCoord-.5;
      float d=dot(uv,uv);
      vec3 light=vec3(7.,4.1,1.3)*exp(-780.*d)+vec3(.69,.29,.03)*exp(-33.*d);
      gl_FragColor=vec4(light,strength);
    }`
  });
  const motes=new T.Points(geometry,material);
  motes.frustumCulled=false;
  motes.position.set(x,y,z);
  scene.add(motes);
  return (time,visible)=>{
    motes.visible=visible;
    if(!visible)return;
    for(let i=0;i<positions.count;i++){
      const a=i*2.4+time*(.34+.09*(i%3));
      positions.setXYZ(i,.19*cos(a)+.082*sin(a*2.1),i*.041+.074*sin(a*2.43),.12*sin(a)+.056);
    }
    positions.needsUpdate=true;
    material.uniforms.time.value=time;
  };
}

export function makeKeepsakes(scene,world){
  const rng=random(67544);
  const items=[];
  for(const [make,{x,s},rise,radius] of [[tennisBall,sights.bally,.15,.095],[teddy,sights.teddy,.45,.278]]){
    const group=new T.Group();
    const y=world.height(x,s);
    group.name=make===teddy?'Mended bear':'Old tennis ball';
    group.position.set(x,make===tennisBall?sights.bally.y:y,-s);
    make(group,rng);
    if(make===tennisBall)group.scale.setScalar(sights.bally.radius/.11);
    scene.add(group);
    const shade=contact(scene,world,x,s,radius);
    const animate=glow(scene,x,y+rise,-s,make===tennisBall);
    items.push({s,animate,shade,group});
  }
  return (time,travel)=>{
    for(const {s,animate,shade,group} of items){
      shade.visible=group.visible;
      animate(time,group.visible&&Math.abs(travel-s)<30);
    }
  };
}

// A forked branch with a straight grip, bark ridges and pale broken ends.
export function fetchStick(){
  const stick=new T.Group(),rng=random(1107)
  const bark=new T.MeshStandardMaterial({roughness:.89,vertexColors:true})
  const wood=new T.MeshStandardMaterial({color:0xe9b777,roughness:.92})
  function branch(points,radius,end){
    const path=new T.CatmullRomCurve3(points)
    const segments=48,sides=22
    const geo=new T.TubeGeometry(path,segments,radius,sides)
    const pos=geo.attributes.position,colors=[],p=v(),c=new T.Color(0xa56638)
    for(let i=0;i<=segments;i++){
      const u=i/segments,center=path.getPointAt(u)
      for(let j=0;j<=sides;j++){
        const a=tau*j/sides,k=i*(sides+1)+j
        const ridge=.067*sin(7*a+4*u)+.033*cos(11*a-5*u)
        p.fromBufferAttribute(pos,k).sub(center).multiplyScalar((1+ridge)*(1-u+u*end/radius)).add(center)
        pos.setXYZ(k,p.x,p.y,p.z)
        const shade=.64+ridge*3+rng()*.49+.2*sin(a*3+u*12)
        colors.push(c.r*shade,c.g*shade,c.b*shade)
      }
    }
    geo.computeVertexNormals()
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const stem=new T.Mesh(geo,bark)
    stem.castShadow=stem.receiveShadow=true
    stick.add(stem)
    for(const i of [0,1]){
      const cap=new T.Mesh(new T.CircleGeometry((i?end:radius)*.97,sides),wood)
      cap.position.copy(path.getPointAt(i))
      cap.quaternion.setFromUnitVectors(v(0,0,1),path.getTangentAt(i).multiplyScalar(i?1:-1))
      stick.add(cap)
    }
  }
  branch([v(-.29,.009,.018),v(-.16,0,-.013),v(),v(.14,.004,.004),v(.27,.015,-.029)],.028,.018)
  branch([v(.12,.004,.003),v(.17,.015,.05),v(.208,.018,.112)],.014,.008)
  branch([v(-.17,0,-.01),v(-.197,.024,-.032)],.011,.008)
  return stick
}
