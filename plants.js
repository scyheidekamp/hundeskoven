import {mobile} from './mobile.js?v=bally2'
import {grazingClearance,sights} from './land.js?v=bally2'
import * as THREE from 'three';

const { sin, cos, pow, PI } = Math;
const tau = PI * 2;
const saturate = n => Math.max(0, Math.min(1, n));

function sequence(seed = 140879) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
}

// White-on-transparent cutouts. The mesh supplies species colour and occlusion.
// Each leaflet and vein stays attached to its curved, independently swaying stem.
function foliageMap(random) {
  const grain=sequence(507);
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * (mobile?2:4);
  const p = canvas.getContext('2d');
  if(mobile)p.scale(.5,.5);
  function tint(c) { return 'rgb('+c+' '+c+' '+c+')'; }
  function line(x, y, X, Y, w, c) {
    p.beginPath();
    p.moveTo(x, y);
    p.lineTo(X, Y);
    p.lineWidth = w;
    p.strokeStyle = tint(c);
    p.stroke();
  }
  function leaflet(x, y, dx, dy, width, n) {
    const v = 169 + random() * 48;
    p.save();
    p.translate(x, y);
    p.rotate(Math.atan2(dy, dx));
    const length = Math.hypot(dx, dy), curve = width*(random()-.5);
    function edge(t, sign) {
      return sign * width * pow(sin(PI * pow(t, .88)), .67) * (.8+.22*random()) + curve * sin(t*PI);
    }
    const grad = p.createLinearGradient(0,-width,0,width);
    grad.addColorStop(0,tint(v+25));
    grad.addColorStop(.48,tint(v+9));
    grad.addColorStop(.52,tint(v-27));
    grad.addColorStop(1,tint(v+28));
    p.fillStyle = grad;
    p.beginPath();
    p.moveTo(0,0);
    for (const sign of [-1,1]) {
      for (let i=1;i<=n;i++) {
        const t = sign<0 ? i/n : 1-i/n;
        p.lineTo(t*length, edge(t,sign));
        if (i<n) p.lineTo((t+.15/n)*length, edge(t,sign)*.78);
      }
    }
    p.fill();
    // Warm flecks, frost-damaged margins and secondary vein branches.
    p.save();
    p.clip();
    for(let i=0;i<width*.53;i++) {
      p.fillStyle=grain()<.5?'rgba(130,87,52,.56)':'rgba(255,244,160,.43)';
      p.beginPath();
      p.arc(length*grain(),(grain()*2-1)*width,grain()*Math.min(width*.13,4.7),0,tau);
      p.fill();
    }
    p.restore();
    p.strokeStyle = tint(v+24);
    p.lineWidth = 1.5;
    p.beginPath();
    p.moveTo(0,0);
    p.quadraticCurveTo(length*.5,curve*1.82,length,0);
    p.stroke();
    if (width>15) {
      for(let j=1; j<=10; j++) for(const sign of [-1,1]) {
        const t = j/14;
        line(length*t,curve*sin(t*PI),length*(t+.14),edge(t+.14,sign)*.86,1,v+17);
      }
    }
    p.restore();
  }
  for(let tile=0; tile<16; tile++) {
    p.save();
    p.translate(size*(tile%4), size*(1+Math.floor(tile/4)));
    p.scale(1,-1);
    p.beginPath();
    p.rect(5,5,502,502);
    p.clip();
    if (tile===0) {
      p.fillStyle='#fff';
      p.fillRect(0,0,size,size);
    } else if (tile<4) {
      const pairs = 13+tile*3;
      for(let i=0; i<pairs; i++) {
        const t = i/pairs;
        const y = 44+t*429;
        const radius = (170+tile*19)*pow(sin(PI*(.14+.86*t)),.61);
        for(const sign of [-1,1]) {
          leaflet(256,y+random()*5,sign*radius*(.86+.13*random()),(22+random()*23)*(1.7-t),156/pairs,17);
        }
      }
      leaflet(256,458,3,44,11,8);
      line(256,3,256,468,6,232);
    } else if (tile<8) {
      for(let k=0; k<(tile===7 ? 8 : 42); k++) {
        const a=random()*2-1;
        const w=1.8+random()*((tile===5)?8:5);
        const b=214+random()*84;
        const x=b+a*204;
        const y=(232+random()*267)*(1-.45*a*a);
        const u=b+a*random()*128;
        const v=y*(.6+random()*.46);
        p.beginPath();
        p.moveTo(b-w,0);
        p.quadraticCurveTo(u-w,v,x,y);
        p.quadraticCurveTo(u+w,v,b+w,0);
        const l=141+random()*107;
        const grad=p.createLinearGradient(b,0,x,y);
        grad.addColorStop(0,tint(l*.66));
        grad.addColorStop(.63,tint(l));
        grad.addColorStop(1,'rgb(255 242 197)');
        p.fillStyle=grad;
        p.fill();
        p.beginPath();
        p.moveTo(b-w*.25,0);
        p.quadraticCurveTo(u-w*.25,v,x,y);
        p.lineWidth=1.2;
        p.strokeStyle=tint(l+28);
        p.stroke();
        if (tile===7) {
          line(b,5,x,y,2,193);
          for(let j=0; j<13; j++) {
            const t=1-j*.009;
            line(b+(x-b)*t,y*t,b+(x-b)*t+(j%2?7:-7),y*t+12,3,244);
          }
        }
      }
    } else if (tile<12) {
      const w = [113,194,225,182][tile-8];
      line(256,3,256,245,8,198);
      leaflet(256,55+random()*110,random()*30-15,318,w,26);
    } else {
      // Distinct heart-shaped leaflets of wood sorrel.
      line(256,0,256,217,9,175);
      for(const theta of [-1.94,0,1.94]) {
        p.save();
        p.translate(256,202);
        p.rotate(theta);
        for(const side of [-1,1]) {
          p.beginPath();
          p.moveTo(0,0);
          p.bezierCurveTo(224*side,195,70*side,254,0,190);
          p.lineTo(0,0);
          p.fillStyle=tint(164+random()*65);
          p.fill();
          for(let j=1;j<6;j++) line(0,24*j,side*76,24*j+68,1,209);
        }
        line(0,0,0,180,4,235);
        p.restore();
      }
    }
    p.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function leafMaterial(map, clock) {
  const material = new THREE.MeshLambertMaterial({
    map, side: THREE.DoubleSide, vertexColors: true, alphaTest: .33
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uForestTime = clock;
    shader.vertexShader = 'uniform float uForestTime; attribute float flex; attribute vec2 detail;\n' +
      shader.vertexShader.replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>
        float breeze = uForestTime*1.25 - position.x*.84 + position.z*.56;
        float gust = smoothstep(.1, .95, sin(breeze*.62) + .37*sin(position.z+breeze*.31));
        float bend = flex * (.18+.86*gust);
        float flutter = sin(dot(position,vec3(7.5,2.1,5.2))+breeze*5.);
        vec3 motion = bend*vec3(.69+.53*sin(breeze*2.3)+.14*flutter,
                             -.12+.063*flutter,-.18-.26*cos(breeze*2.17));
        objectNormal=normalize(objectNormal);
        objectNormal += 1.76*(motion*objectNormal.y-vec3(0.,dot(motion,objectNormal),0.));
      `).replace('#include <begin_vertex>', `
        #include <begin_vertex>
        transformed+=motion;
        // Taper only the finest layers into the soil before retiring
        // their indices. The permanent layer retains every silhouette.
        if(detail.y>0.){
          float d=distance(position.xz,cameraPosition.xz);
          float detailLoss=smoothstep(.64*detail.y,detail.y,d);
          transformed.y=mix(transformed.y,detail.x-.1,detailLoss);
        }
      `);
    // Thin foliage transmits sunlight on the reverse side. The ordinary direct
    // lighting pass applies the same shadow map to reflected and transmitted light.
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>',
        THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
          'vec3 irradiance = dotNL * directLight.color;', `
          float back = max(0.,-dot(geometryNormal, directLight.direction));
          float glint = pow(max(0., -dot(geometryViewDir,directLight.direction)),6.);
          vec3 irradiance = directLight.color * (dotNL + vec3(1.,.86,.42) * ((.66+.48*glint)*back + .24*glint));
          // A waxy cuticle catches pinpricks of sun at grazing angles.
          vec3 halfDir=normalize(geometryViewDir+directLight.direction);
          float facing=abs(dot(geometryNormal,geometryViewDir));
          float fresnel=.022+.23*pow(1.-min(1.,facing),4.);
          float spec=pow(min(1.,abs(dot(halfDir,geometryNormal))),42.)*(dotNL+.08);
          reflectedLight.directDiffuse+=directLight.color*(spec*fresnel*1.9);`))
      .replace('#include <normal_fragment_begin>', `
        #include <normal_fragment_begin>
        normal *= faceDirection;
        // Use the vein relief from the albedo atlas as a tiny bump field.
        vec3 gx=dFdx(-vViewPosition),gz=dFdy(-vViewPosition);
        vec3 aGrad=cross(gz,normal),bGrad=cross(normal,gx);
        float area=dot(aGrad,gx);
        float hLeaf=sampledDiffuseColor.g*.00096;
        normal=normalize(normal-sign(area)*(dFdx(hLeaf)*aGrad+dFdy(hLeaf)*bGrad)/max(abs(area),.000005));
      `);
  };
  return material;
}

function batch() {
  const xyz=[], normal=[], rgb=[], uv=[], flex=[], indices=[];
  let baseHeight=0,limit=0,clearing=true;
  const detail=[];
  function root(y,end){baseHeight=y;limit=end}
  function vertex(x,y,z,nx,ny,nz,color,shade,bend,tile=0,u=.5,v=.5) {
    detail.push(baseHeight,limit);
    // Clear the last few centimetres around Bally, including flower
    // clusters rooted outside the clearing. Preserve the seed sequence.
    if(clearing&&Math.abs(z+sights.bally.s)<.34){
      const d=Math.hypot(x-sights.bally.x,z+sights.bally.s)
      if(d<.34)y=Math.min(y,sights.bally.y-.095+.48*saturate((d-.18)/.16)**2)
    }
    xyz.push(x,y,z);
    normal.push(nx,ny,nz);
    rgb.push(color.r*shade,color.g*shade,color.b*shade);
    uv.push((tile%4+u)*.25,(3-Math.floor(tile/4)+v)*.25);
    flex.push(bend);
    return flex.length-1;
  }
  function quad(a,b,c,d) { indices.push(a,b,c, a,c,d); }
  function mesh(material) {
    const geom = new THREE.BufferGeometry();
    for(const [name,arr,dim] of [['position',xyz,3],['normal',normal,3],['color',rgb,3],['flex',flex,1],['uv',uv,2],['detail',detail,2]]) {
      geom.setAttribute(name,new THREE.Float32BufferAttribute(arr,dim));
    }
    geom.setIndex(indices);
    const model = new THREE.Mesh(geom,material);
    model.receiveShadow = true;
    return model;
  }
  return { vertex, quad, mesh, indices, root, clearVerge(on){clearing=on} };
}

// Keep a low verge immediately in front of Hazel, the ball, Teddy and Willow.
const clearings=[[31.32,-.68],[25,-1],[49,.69],[61.2,.76]];
function verge(s,dx) {
  for(const [at,side] of clearings) {
    if(Math.abs(s-at+.23)<1.17 && Math.abs(dx-side)<.63) {
      return .16+.84*saturate(Math.max(Math.abs(s-at+.23)-.65,Math.abs(dx-side)-.31)*3.2);
    }
  }
  for(const [at,side] of mycena) {
    if(Math.abs(s-at)<.7&&Math.abs(dx-side)<.47){
      return .22+.78*saturate(Math.max(Math.abs(s-at-.08)-.36,Math.abs(dx-side)-.14)*4.2);
    }
  }
  return 1;
}

// True geometric silhouettes at the path edge. A common bending weight at
// each joint keeps leaflets, awns, anthers and petals attached in a gust.
function vergeDetail(g,world,base,palette) {
  const {vertex,quad,indices}=g;
  const {fern,grass,straw,meadow,ivory,gold}=palette;
  const rng=sequence(18724+(base+10)*11);
  const pick=a=>a[Math.floor(rng()*a.length)];
  const V=(...v)=>new THREE.Vector3(...v);
  const along=(a,b,d)=>a.clone().addScaledVector(b,d);
  const pt=(p,n,c,l,f)=>vertex(p.x,p.y,p.z,n.x,n.y,n.z,c,l,f);
  const direction=a=>V(cos(a),0,sin(a));
  const up=V(0,1,0);
  // Rounded triangular cross sections instead of camera-facing line stems.
  function stalk(p,axis,r,c,l,f,join) {
    const b0=axis.clone().cross(V(.92,0,.37)).normalize(),b1=axis.clone().cross(b0).normalize();
    for(let i=0;i<3;i++){
      const a=i*tau/3;
      const n=b0.clone().multiplyScalar(cos(a)).addScaledVector(b1,sin(a));
      const id=pt(along(p,n,r),n,c,l,f);
      if(join&&i) quad(id-4,id-3,id,id-1);
      if(join&&i===2) quad(id-3,id-5,id-2,id);
    }
  }
  function fernCrown(root) {
    const rotation=rng()*tau;
    for(let j=0;j<8;j++){
      const a=rotation+j*2.39996;
      const out=direction(a), side=direction(a+PI/2);
      const length=.32+rng()*.36, rise=.12+rng()*.33;
      const arch=length*(.19+.19*rng()),twist=.63*(rng()-.5);
      const c=pick(fern), stem=pick(grass);
      const divisions=12+Math.floor(rng()*4);
      let prev=-1;
      for(let k=0;k<=divisions;k++){
        const t=k/divisions, w=.0026-.0021*t;
        const center=along(root,out,length*t*(.46+.54*t));
        center.y+=t*rise+4*arch*t*(1-t);
        const slope=(rise+4*arch*(1-2*t))/(length*(.46+1.08*t));
        const normal=along(up,out,-slope).normalize(), tangent=along(out,up,slope).normalize();
        const f=.071*t*t;
        const id=pt(along(center,side,-w),normal,stem,1.3,f);
        pt(along(center,side,w),normal,stem,1.32,f);
        if(prev>=0)quad(prev,prev+1,id+1,id);
        prev=id;
        if(k<2)continue;
        const l=(.1+.77*Math.pow(sin(PI*(t-.086)),.73))*.21*length;
        for(const sign of [-1,1]){
          const reach=l*(.85+.28*rng());
          const forward=side.clone().multiplyScalar(sign).addScaledVector(tangent,.42+t*.48);
          const across=along(tangent,side,-sign*.43);
          const shade=(.53+.9*t)*(.81+.46*rng());
          const wave=(rng()-.5)*.24;
          for(let row=0;row<4;row++){
            const u=[0,.29,.71,1][row];
            const y=u*(sign*twist+wave)+.14*sin(u*PI)-.12*u*u;
            const p=along(center,forward,reach*u).addScaledVector(normal,y*reach);
            for(const edge of [-1,1]){
              const half=reach*[.036,.138,.093,.003][row];
              const n=along(normal,across,edge*.34).addScaledVector(side,sign*(u-.48)*.55);
              const id=pt(along(p,across,edge*half),n,c,shade*(.73+.64*u),f+u*.009);
              if(row&&edge===1)quad(id-3,id-2,id,id-1);
            }
          }
        }
      }
    }
  }
  function anemone(root,h,r,hue) {
    const axis=direction(tau*rng()), lean=(rng()*.59-.24)*h;
    const stem=pick(grass), f=h*.183;
    let head;
    for(let i=0;i<=4;i++) {
      const t=i*.25;
      head=along(root,axis,lean*t*t);
      head.y+=t*h;
      stalk(head,along(up,axis,2*t*lean/h).normalize(),.0024-t*.0011,stem,.61+.66*t,f*t*t,i);
    }
    const n=V(rng()-.5,.55+rng()*.7,.22+rng()*.69).normalize();
    const right=V(0,0,1).cross(n).normalize(),side=right.clone().cross(n);
    const ray=a=>right.clone().multiplyScalar(cos(a)).addScaledVector(side,sin(a));
    const count=rng()<.8?6:7,turn=rng()*tau;
    for(let j=0;j<count;j++) {
      const a=turn+j*tau/count+.11*rng();
      const dir=ray(a),across=ray(a+PI/2);
      const size=r*(.89+.19*rng()),lift=(rng()-.33)*.46, curl=rng()*.29;
      for(let row=0;row<5;row++){
        const t=[.09,.4,.76,.93,1][row];
        const half=[.071,.223,.326,.25,.102][row];
        const p=along(head,dir,size*t);
        for(let edge=-1;edge<=1;edge++) {
          const u=edge*half;
          const tip=size*(lift*t*t+.48*u*u+curl*sin(t*PI)+.032*sin(a*8+t*4));
          const P=along(p,across,size*u).addScaledVector(n,tip);
          const N=along(n,across,-u).addScaledVector(dir,-2*lift*t-curl*PI*cos(t*PI));
          const id=pt(P,N,hue,(.54+.77*t)*(edge===0?.91:1),f);
          if(row&&edge>-1)quad(id-4,id-3,id,id-1);
        }
      }
    }
    const dot=pt(along(head,n,r*.25),n,gold,1.46,f);
    let last;
    for(let j=0;j<=11;j++){
      const v=ray(j*tau/11),p=along(head,v,r*.31);
      const b=pt(along(p,n,r*.035),v,gold,.75,f);
      if(j)indices.push(dot,last,b);
      last=b;
      if(j===11)break;
      const h=.24+.13*rng();
      const a=pt(along(p,n,r*h),n,gold,1.84,f);
      pt(along(p,n,r*h).addScaledVector(v,-.1*r),n,gold,1.43,f);
      indices.push(a,a+1,b);
    }
  }
  function bentgrass(root,h) {
    const a=tau*rng(),dir=direction(a),c=pick(straw);
    const lean=h*(rng()*.5+.09);
    function point(t) {
      const p=along(root,dir,lean*t*t);
      p.y+=h*(t-.13*t*t*t);
      return p;
    }
    for(let j=0;j<=6;j++){
      const t=j/6;
      stalk(point(t),along(up,dir,.64*t).normalize(),.0016-.0008*t,c,.53+.76*t,h*t*t*.26,j);
    }
    for(let j=0;j<14;j++){
      const t=.74+.018*j,f=h*t*t*.26;
      const b=point(t),v=direction(a+j*2.4);
      const normal=along(v,up,.4);
      const p=along(point(t+.039),v,.005+rng()*.008);
      const u=direction(a+j*2.4+PI/2);
      const id=pt(b,normal,c,.77,f);
      pt(along(p,u,.0032),normal,c,1.47,f+.008);
      pt(along(point(t+.083),v,.019),normal,c,1.64,f+.019);
      pt(along(p,u,-.0032),normal,c,1.08,f+.008);
      quad(id,id+1,id+2,id+3);
    }
  }
  for(let i=0;i<(mobile?8:16);i++){
    const s=base+(i+rng())*(mobile?.5:.25), side=(i+(base+3)/4)%2===0?-1:1;
    const dx=side*(.91+.43*rng()),x=world.path(s)+dx;
    if(x>world.bank(s)-.04||verge(s,dx)<.93)continue;
    const root=V(x,world.height(x,s)-.024,-s);
    g.root(root.y,mobile?8:16);
    if(i%6===0&&s<52)fernCrown(root);
    if(i%3===1) {
      const hue=s<51||rng()<.44?ivory:pick(meadow);
      const h=.24+rng()*.19+(s>51?.19:0);
      for(let k=0;k<5;k++) {
        const p=along(root,direction(2.4*k),k*.039);
        p.y=world.height(p.x,-p.z)-.023;
        anemone(p,h*(.78+.48*rng()),.031+.022*rng(),hue);
      }
    }
    const culms=s<51?3:6;
    for(let k=0;k<culms;k++){
      const p=along(root,direction(2.4*k),.075*rng());
      bentgrass(p,(.29+.3*rng())*(s<51?1:1.55));
    }
  }
}

export function makePlants(scene, world) {
  const rand=sequence();
  const pick=a=>a[Math.floor(rand()*a.length)];
  const palette=a=>a.map(c=>new THREE.Color(c));
  const fern=palette([0x687b31,0x657432,0x909840,0x88934d,0x546835,0x5d7140]);
  const leaf=palette([0x597044,0x587139,0x5e7339,0x687e49,0x82853f,0x496036]);
  const grass=palette([0x86853b,0x998e3a,0x959645,0x7d8031,0x747d3b,0x6c7d41]);
  const straw=palette([0xedbf72,0xd5a257,0xe5bc72,0xe5cb8e]);
  const meadow=palette([0xffdb94,0xec8faa,0xde7086,0xffece4,0xfff0da,0xc2a2eb]);
  const ivory=new THREE.Color(0xfff2d9), gold=new THREE.Color(0xf19e34);
  const clock={value:0};
  const mat=leafMaterial(foliageMap(rand),clock);
  const chunks=[];
  const step = 4;
  // Build rear patches last so the original walk keeps its placement.
  const bases=[]
  for(let base=-3;base<84;base+=step)bases.push(base)
  for(const base of [...bases,-7,-11,-15,-19,-23,-27,85,89,93]) {
    const g=batch();
    const {vertex,quad,mesh,indices}=g;
    // Fronds and broadleaf herbs use a folded midrib with lengthwise segments.
    function frond(x,y,z,a,reach,lift,arch,w,color,tile,n,shade) {
      const dx=cos(a), dz=sin(a);
      const flex=(reach+lift)*(.045+rand()*.04);
      const turn=(rand()-.5)*reach*.42;
      const twist=(rand()-.5)*.8;
      for(let j=0;j<=n;j++) {
        const t=j/n;
        const h=lift*t+arch*4*t*(1-t);
        const slope=(lift+arch*4*(1-2*t))/(reach*(.45+1.1*t));
        const r=reach*(.45*t+.55*t*t);
        for(let side=-1;side<=1;side++) {
          const u=w*side+turn*t*t;
          const fold=side*.45-twist;
          const id=vertex(x+dx*r-dz*u,y+h+w*(side*twist-Math.abs(side)*.22),z+dz*r+dx*u,
            -dx*slope-dz*fold,1,-dz*slope+dx*fold,color,shade*(.31+.93*Math.sqrt(t)),
            flex*t*t,tile,(side+1)*.5,t);
          if(j && side!==-1) quad(id-4,id-3,id,id-1);
        }
      }
    }
    function tuft(x,y,z,a,h,w,color,tile,shade) {
      const dx=cos(a), dz=sin(a);
      const lean=h*(rand()*.59-.08);
      const arc=.31*sin(85*x+z*2.9+a*11);
      for(let j=0;j<3;j++) {
        const t=j*.5;
        const turn=a+t*arc;
        const tx=cos(turn),tz=sin(turn);
        for(const side of [-1,1]) {
          const id=vertex(x+tx*w*side-dz*lean*t*t,y+h*t*(1+.47*side*arc),z+tz*w*side+dx*lean*t*t,
            -tz+tx*.61*side,.61+t,tx+tz*.61*side,color,shade*(.22+1.12*t),h*.24*t*t,tile,(side+1)*.5,t);
          if(j&&side>0) quad(id-3,id-2,id,id-1);
        }
      }
    }
    function blade(x,y,z,h,a,color,shade,random=rand) {
      const dx=cos(a),dz=sin(a);
      const lean=h*(.16+random()*.82);
      const w=(.0016+.0044*random())*(random===rand?1:1.55);
      const twist=.92*sin(29*x-18*z+a);
      for(let j=0;j<=3;j++) {
        const t=j/3;
        const vx=cos(a+twist*t),vz=sin(a+twist*t);
        for(const side of [-1,1]) {
          const u=side*w*(1-t);
          const id=vertex(x+dx*lean*t*t-vz*u,y+h*t-lean*.47*t*t*t,z+dz*lean*t*t+vx*u,
            -vx-side*vz*.25,.19+2*t*lean/h,-vz+side*vx*.25,color,shade*(.22+.92*t),h*.21*t*t);
          if(j&&side>0) quad(id-3,id-2,id,id-1);
        }
      }
    }
    function flower(x,y,z,h,r,color) {
      const a=rand()*tau, dx=cos(a), dz=sin(a);
      const slope=h*(rand()*.56-.28);
      const flex=h*.18;
      const stem=pick(leaf);
      for(let j=0;j<3;j++) {
        const t=j*.5;
        for(const side of [-1,1]) {
          const id=vertex(x+side*.0019+dx*slope*t*t,y+h*t,z+dz*slope*t*t,
            side,.4,.6,stem,.39+.6*t,flex*t*t);
          if(j&&side>0) quad(id-3,id-2,id,id-1);
        }
      }
      x+=dx*slope; z+=dz*slope; y+=h;
      const tip=.1+rand()*.93;
      const tiltX=dx*tip,tiltZ=dz*tip+.24;
      const dot=vertex(x,y+r*.24,z,tiltX,1,tiltZ,gold,1.3,flex);
      const count=rand()<.72 ? 5 : 6;
      for(let i=0;i<count;i++) {
        const angle=a+i*tau/count;
        const u=cos(angle),v=sin(angle);
        const bent=rand()*.46-.1;
        for(let j=0;j<=3;j++) {
          const t=[.14,.6,.91,1][j], width=[.09,.29,.23,.09][j];
          for(const side of [-1,1]) {
            const X=r*(u*t-v*side*width),Z=r*(v*t+u*side*width);
            const Y=r*bent*t*t-tiltX*X-tiltZ*Z;
            const id=vertex(x+X,y+Y,z+Z,tiltX-u*bent-v*side*.17,1,tiltZ-v*bent+u*side*.17,
              color,.54+.66*t,flex);
            if(j&&side>0) quad(id-3,id-2,id,id-1);
          }
        }
        const X=r*u*.27,Z=r*v*.27;
        const id=vertex(x+X,y-X*tiltX-Z*tiltZ+r*.053,z+Z,u,.5,v,gold,.78,flex);
        if(i) indices.push(dot,id-9,id);
        if(i===count-1) indices.push(dot,id,dot+9);
      }
    }
    const ranges=[];
    // Build nested index ranges, so reducing the distance never reallocates a patch.
    for(let lod=0;lod<3;lod++) {
      const sites=(base<-11||base>85?[mobile?45:65,0,0]:mobile?[50,24,17]:[88,74,60])[lod];
      for(let i=0;i<sites*step;i++) {
        const s=base+step*rand();
        const path=world.path(s), bank=world.bank(s), far=world.far(s);
        const side=rand(), edge=.71+.099*sin(s*3.1)+.052*sin(s*8);
        let x;
        if(side<.49) x=path-edge-(lod===2 ? rand()*2.2 : 8.6*pow(rand(),1.72));
        else if(side<.79) x=path+edge+rand()*(bank-path-edge);
        else x=far+pow(rand(),1.5)*(lod===2?2.45:8.6);
        if(x>bank-.025&&x<far+.025) continue;
        const dist=Math.abs(x-path);
        const y=world.height(x,s)-.028, z=-s;
        g.root(y,lod===0?0:mobile?(lod===1?23:12):lod===1?38:22);
        const field=saturate((s-49)*.16);
        const patch=.5+.24*sin(x*2.7+z*2.1)+.17*sin(z*4.2-x*1.6)+.09*sin(z*9.2+x*7.2);
        const damp=Math.min(Math.abs(bank-x),Math.abs(x-far))<.32;
        const shade=(1.24+.56*rand())*(.78+.31*patch);
        const scale=(.57+.56*rand())*(.6+.69*patch)*(.54+.76*saturate((dist-.72)*2))*verge(s,x-path)*(.06+.94*grazingClearance(x,s));
        const height=(.33+field*.25+(damp?.14:0))*scale;
        const dice=rand();
        if(lod===2) {
          if(dice<.59) {
            for(let j=0;j<11;j++) blade(x+.11*rand(),y,z+.09*rand(),height*(.45+rand()),tau*rand(),
              rand()<.15?pick(straw):pick(grass),shade);
          }
        } else if(dice<.055*(1-field*.96) && dist>1.12 && !damp) {
          const leafCount=7+rand()*5;
          for(let j=0;j<leafCount;j++) {
            const a=j*2.4;
            const extent=scale*(.29+rand()*.42);
            frond(x,y,z,a,extent,.1+rand()*extent*.59,.27*extent,.181*extent,
              pick(fern),1+Math.floor(rand()*3),6,shade);
          }
        } else if(dice<.235-field*.08) {
          const clover=rand()<.42;
          const size=clover?.135:.284;
          const tile=8+Math.floor(rand()*4);
          for(let j=0;j<8;j++) {
            const a=j*2.4;
            const extent=scale*size*(.6+rand()*.75);
            frond(x,y,z,a,extent,.066+rand()*extent*.46,.26*extent,.43*extent,
              pick(leaf),clover?12+Math.floor(rand()*4):tile,3,shade);
          }
        } else if(dice<.31+field*.115 && dist>.87 && patch>.44) {
          const bloom=field>rand()?pick(meadow):ivory;
          const h=(.12+height)*(.8+rand()*.42);
          for(let j=0;j<3+rand()*4;j++) {
            const X=x+(rand()-.5)*.33, S=s+(rand()-.5)*.33;
            if(X>world.bank(S)&&X<world.far(S)) continue;
            flower(X,world.height(X,S)-.015,-S,h*(.78+rand()*.43),.021+rand()*.026,bloom);
          }
        } else {
          const angle=rand()*PI;
          const tall=rand()<.08+.1*field;
          for(let j=0;j<3;j++) {
            const seed=tall&&j===0;
            const tile=seed?7:4+Math.floor(rand()*3);
            tuft(x,y,z,angle+j*2.09,height*(seed?1.64:.8+rand()*.51),.18*scale+.04,
              seed||rand()<field*.22?pick(straw):pick(grass),tile,shade);
          }
        }
      }
      // A low tussock hides just the bottom of the ball. Keep it in
      // the permanent layer so it stays behind when the player picks it up.
      const ball=sights.bally;
      if(!lod && ball.s>=base && ball.s<base+step){
        const grassRandom=sequence(8786);
        g.clearVerge(false);
        for(let i=0;i<225;i++){
          const a=i*2.4,r=.065+.135*grassRandom();
          const x=ball.x+r*cos(a),z=-ball.s+r*sin(a);
          const y=world.height(x,-z)-.01;
          const h=(.093+.122*grassRandom())*(z>-ball.s?.81:1.34);
          g.root(y,0);
          blade(x,y,z,h,a+Math.PI+(grassRandom()-.5)*2,i%5?grass[i%grass.length]:straw[0],1.85+grassRandom()*.72,grassRandom);
        }
        g.clearVerge(true);
      }
      ranges.push(indices.length);
    }
    vergeDetail(g,world,base,{fern,grass,straw,meadow,ivory,gold});
    ranges.push(indices.length);
    const model=mesh(mat);
    model.name='Forest floor '+base;
    scene.add(model);
    chunks.push({base,model,ranges});
  }
  mushroomRings(scene,world,rand);
  meadowMargins(scene,world,mat,grass,straw);
  return (time,travel)=>{
    clock.value=time;
    for(const {base,model,ranges} of chunks) {
      const d=Math.abs(base+step*.5-travel)-step*.5;
      // Two metres of overlap covers branches crossing the patch boundary.
      model.geometry.setDrawRange(0,ranges[mobile?(d<10?3:d<14?2:d<25?1:0):d<18?3:d<24?2:d<40?1:0]);
    }
  };
}

// Low, permanent tussocks bridge the dense trail vegetation and the hills.
// Keep them in separate patches so side views don't draw the whole field.
function meadowMargins(scene,world,material,grass,straw){
  const rng=sequence(9027);
  for(const [x0,x1,s0,s1] of [[-19,-7,54,93],[12,23,54,93],[-19,23,93,105]]){
    const g=batch(),count=Math.floor((x1-x0)*(s1-s0)*3.9);
    for(let i=0;i<count;i++){
      const x=x0+(x1-x0)*rng(),s=s0+(s1-s0)*rng();
      const y=world.height(x,s)-.052;
      if(y<.03)continue;
      const patch=.51+.23*sin(x*.93+s*.47)+.19*cos(s*2.35-x*.45)+.11*sin(x*3.2);
      const h=(.34+.42*rng())*(.48+.85*patch);
      const colors=patch+.34*rng()>.71?straw:grass;
      const color=colors[Math.floor(rng()*colors.length)],a=rng()*tau;
      const shade=.68+rng()*.53;
      for(let j=0;j<2;j++){
        const dx=cos(a+j*1.52),dz=sin(a+j*1.52),w=.22+.24*rng();
        const tile=rng()<.13?7:4+Math.floor(rng()*3);
        for(let top=0;top<=1;top++)for(const side of [-1,1]){
          const k=g.vertex(x+dx*w*side-dz*.09*top,y+top*h*(1+side*.12),-s+dz*w*side+dx*.09*top,
            -dz,.57+top*.6,dx,color,shade*(.31+.83*top),top*h*.14,tile,(side+1)*.5,top);
          if(top&&side===1)g.quad(k-3,k-2,k,k-1);
        }
      }
    }
    const model=g.mesh(material);
    model.name='Meadow margins';
    scene.add(model);
  }
}

const mycena=[[2.85,-1],[9.7,1],[19,-1],[30,1],[38.5,-1],[50,-1],[-3.4,1],[-9,-1]];
// Fluted bells with thin translucent margins. The underside is deeply
// pleated into individual glowing gills, the centre of each cap stays dark.
function mushroomRings(scene,world,random) {
  const blue=new THREE.Color(0x36b8ff), pale=new THREE.Color(0xadeeff);
  const ink=new THREE.Color(0x548db1);
  const mat=new THREE.MeshStandardMaterial({roughness:.4,vertexColors:true,side:THREE.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal *= faceDirection;
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=diffuseColor.rgb;
        diffuseColor.rgb*=.31;
      `);
  };
  const profile=[
    [-.14,.046,.038,0],[.06,.035,.092,0],[.43,.022,.16,0],[.84,.022,.64,0],
    [.95,.029,1.16,-.3],[.976,.095,1.9,-1.2],[.908,.176,2.4,-1.4],[.851,.274,2.7,-.9],
    [.867,.28,2.37,.13],[.91,.261,.81,.35],[1,.208,.34,.64],[1.088,.141,.32,.94],
    [1.124,.07,.29,1.73],[1.142,0,.24,7]
  ];
  for(const [s,side] of mycena) {
    const {vertex,quad,mesh}=batch();
    const group=new THREE.Group(), centers=[];
    scene.add(group);
    const count=Math.floor(5+random()*3);
    for(let i=0;i<count;i++) {
      const S=s-.16+.55*i/count, X=world.path(S)+side*(.917+.19*random());
      if(X>world.bank(S)) continue;
      const Y=world.height(X,S);
      const h=.115+random()*.124;
      const lean=(random()-.5)*.48, spread=.7+.43*random(),phase=random()*tau;
      centers.push(X+h*lean,Y+h*.9,-S);
      for(let j=0;j<profile.length;j++) {
        const [t,r,l,ny]=profile[j];
        for(let k=0;k<=48;k++) {
          const a=k*tau/48;
          const pleat=j>=5&&j<=7;
          const ridge=j>4 && k%2;
          const radius=r*(j<5?1:spread)*(1+.036*sin(5*a+phase)+.019*sin(12*a));
          const x=radius*cos(a),z=radius*sin(a);
          const y=t-x*lean+radius*.084*cos(4*a+phase)-(ridge?(pleat?.041:.004):0);
          const id=vertex(X+h*(x+lean*t*t),Y+h*y,-S+h*z,cos(a)+ny*lean,ny,sin(a),
            j<=4?pale:j>=11?ink:blue,l*(ridge?(pleat?.21:.7):1),0);
          if(j&&k) quad(id-50,id-49,id,id-1);
        }
      }
    }
    const model=mesh(mat);
    model.name='Glowing mycena';
    group.add(model);
    const glints=new THREE.BufferGeometry();
    glints.setAttribute('position',new THREE.Float32BufferAttribute(centers,3));
    const glow=new THREE.ShaderMaterial({
      blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,
      vertexShader:`void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(196./max(.1,-mv.z),3.,100.);
        gl_Position=projectionMatrix*mv;
      }`,
      fragmentShader:`void main(){
        vec2 p=gl_PointCoord-.5;
        gl_FragColor=vec4(.019,.12,.22,exp(-dot(p,p)*27.));
      }`
    });
    group.add(new THREE.Points(glints,glow));
  }
}
