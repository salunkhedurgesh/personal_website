import * as THREE from '../vendor/three/three.module.js';
import { Reflector } from '../vendor/three/Reflector.js';
import { CAMPS } from './config.js';
import { routeSections, ROUTE_NORMAL, gradedFraction } from './route-layout.js';

const smooth=t=>t*t*(3-2*t),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mix=THREE.MathUtils.lerp;
export const LAKE=Object.freeze({x:8,z:21,rx:10,rz:4.8,level:.43});
function shoreRadius(a){return 1+.06*Math.sin(a*3+.4)+.035*Math.cos(a*5);}
export function lakeDistance(x,z){const dx=(x-LAKE.x)/LAKE.rx,dz=(z-LAKE.z)/LAKE.rz;return Math.hypot(dx,dz)/shoreRadius(Math.atan2(dz,dx));}
export function lakePoint(a,scale=1){const r=shoreRadius(a)*scale;return new THREE.Vector3(LAKE.x+Math.cos(a)*LAKE.rx*r,LAKE.level,LAKE.z+Math.sin(a)*LAKE.rz*r);}
const hash=(x,z)=>{const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);};
export function noise(x,z){const ix=Math.floor(x),iz=Math.floor(z),u=smooth(x-ix),v=smooth(z-iz);return mix(mix(hash(ix,iz),hash(ix+1,iz),u),mix(hash(ix,iz+1),hash(ix+1,iz+1),u),v);}
function ridge(x,z,cx,cz,height,radius,phase){
  const dx=x-cx,dz=(z-cz)*.95,d=Math.hypot(dx,dz),t=Math.max(0,1-d/radius),a=Math.atan2(dz,dx);
  if(!t)return 0;
  const ribs=(Math.cos(a*3+phase)*.14+Math.cos(a*7-phase)*.055+Math.cos(a*11+phase)*.024)*Math.min(1,d/3);
  const erosion=(noise(x*.34,z*.34)-.5)*1.5+(noise(x*.92,z*.92)-.5)*.52+(noise(x*2.1,z*2.1)-.5)*.14;
  return height*Math.pow(t,1.10)*(1+ribs)+erosion*Math.min(1,t*7);
}
export function naturalHeight(x,z){
  let h=.28+Math.max(ridge(x,z,-2,-7,31,30,.4),ridge(x,z,-21,-12,24,19,1.4),ridge(x,z,18,-14,27,20,-.7));
  const d=lakeDistance(x,z);
  if(d<=1)h=-.35+.77*smooth(clamp((d-.87)/.13,0,1));
  else if(d<1.65)h=mix(.42,h,smooth((d-1)/.65));
  return h;
}
// Small benches are part of the terrain itself; no floating platforms or ramps.
const sites=CAMPS.map(c=>({...c,y:naturalHeight(c.x,c.z)}));
function ungradedHeight(x,z){
  let h=naturalHeight(x,z);
  for(const c of sites){const d=Math.hypot(x-c.x,z-c.z);if(d<4.4)h=mix(c.y,h,smooth(clamp((d-1.85)/2.55,0,1)));}
  return h;
}
// A narrow snow bench supports the traverses, as on a built Alpine footpath.
// It is part of the mountain surface, not a floating road or a rendered overlay.
const benches=routeSections(CAMPS,ROUTE_NORMAL,ungradedHeight).flatMap(nodes=>nodes.slice(1).map((b,i)=>({a:nodes[i],b,from:nodes.heightFrom,to:nodes.heightTo,distance:nodes.distance})));
export function terrainHeight(x,z){
  const original=ungradedHeight(x,z);let total=0,sum=0,blend=0;
  for(const {a,b,from,to,distance} of benches){const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1),d=Math.hypot(x-a.x-dx*t,z-a.z-dz*t);if(d>1.7)continue;const influence=1-smooth(clamp((d-.6)/1.1,0,1)),weight=influence/((d*d+.005)**2);sum+=weight*mix(from,to,gradedFraction(a.distance+(b.distance-a.distance)*t,distance));total+=weight;blend=Math.max(blend,influence);}
  return total?mix(original,sum/total,blend):original;
}
// Match the triangles actually drawn by the landscape. Sampling the analytic
// noise instead can put a boot below a nearby rendered triangle.
export const TERRAIN_MESH=Object.freeze({segments:210,extent:36});
export function surfaceHeight(x,z){
  const {segments:n,extent:e}=TERRAIN_MESH,cell=2*e/n;
  const gx=(x+e)/cell,gz=(z+e)/cell,ix=Math.floor(gx),iz=Math.floor(gz),u=gx-ix,v=gz-iz;
  const px=-e+ix*cell,pz=-e+iz*cell,a=terrainHeight(px,pz),b=terrainHeight(px+cell,pz),c=terrainHeight(px,pz+cell),d=terrainHeight(px+cell,pz+cell);
  return u+v<=1?a+u*(b-a)+v*(c-a):d+(1-u)*(c-d)+(1-v)*(b-d);
}
export function terrainSlope(x,z){const e=.14;return Math.hypot((terrainHeight(x+e,z)-terrainHeight(x-e,z))/(2*e),(terrainHeight(x,z+e)-terrainHeight(x,z-e))/(2*e));}
export function snowCoverage(x,z,height,slope=0){
  const line=5.3+1.1*Math.sin(x*.20)+.7*Math.cos(z*.24),drift=noise(x*.75,z*.75)*.55;
  const altitude=smooth(clamp((height-line)/3,0,1));
  const rock=smooth(clamp((slope-1.18-drift)/1.45,0,1));
  return altitude*(1-rock*.97);
}
export function hasSnow(x,z,height,slope=0){return snowCoverage(x,z,height,slope)>.5;}
const rock=new THREE.Color('#4B5055'),lightRock=new THREE.Color('#969DA2'),snow=new THREE.Color('#F7F9FA'),moraine=new THREE.Color('#ABB0B2');
export function terrainColour(x,z,height,slope){
  const grain=noise(x*1.7,z*1.7),bands=noise(x*.38+height*.35,z*.62),c=rock.clone().lerp(lightRock,bands*.55+grain*.22);
  if(height<4)c.lerp(moraine,.35);
  return c.lerp(snow,snowCoverage(x,z,height,slope));
}
export function createAlpineLake(scene){
  const group=new THREE.Group();group.name='Reflective Alpine lake';scene.add(group);
  // Reflector's normal is local +Z: build the irregular lake in its XY plane.
  const shape=new THREE.Shape();
  for(let i=0;i<=128;i++){const a=i/128*Math.PI*2,p=lakePoint(a);i?shape.lineTo(p.x-LAKE.x,-(p.z-LAKE.z)):shape.moveTo(p.x-LAKE.x,-(p.z-LAKE.z));}
  const shader={...Reflector.ReflectorShader,uniforms:THREE.UniformsUtils.clone(Reflector.ReflectorShader.uniforms)};
  shader.fragmentShader=shader.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',`vec4 rippleUv=vUv;
    rippleUv.x+=sin(vUv.y*48.0)*0.00045*vUv.w;
    vec4 base = texture2DProj( tDiffuse, rippleUv );`).replace('blendOverlay( base.rgb, color )','mix( base.rgb * 0.66, color, 0.34 )');
  const water=new Reflector(new THREE.ShapeGeometry(shape),{color:'#5D6B72',textureWidth:768,textureHeight:512,clipBias:.003,multisample:0,shader});
  water.rotation.x=-Math.PI/2;water.position.set(LAKE.x,LAKE.level,LAKE.z);group.add(water);
  const shore=[],ripples=[],push=(out,...points)=>points.forEach(p=>out.push(p.x,p.y,p.z));
  for(let i=0;i<128;i++){
    const a=lakePoint(i/128*Math.PI*2),b=lakePoint((i+1)/128*Math.PI*2),oa=lakePoint(i/128*Math.PI*2,1.025),ob=lakePoint((i+1)/128*Math.PI*2,1.025);
    oa.y=terrainHeight(oa.x,oa.z)+.025;ob.y=terrainHeight(ob.x,ob.z)+.025;a.y+=.012;b.y+=.012;push(shore,a,b,oa,oa,b,ob);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(shore,3));geo.computeVertexNormals();group.add(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:'#DEE2E4',roughness:1,side:THREE.DoubleSide})));
  for(let i=0;i<35;i++){const z=LAKE.z-4.2+i*.25,x=LAKE.x-8+hash(i,3)*15,len=.25+hash(i,7)*1.5;if(lakeDistance(x,z)<.83&&lakeDistance(x+len,z)<.85)push(ripples,new THREE.Vector3(x,LAKE.level+.015,z),new THREE.Vector3(x+len,LAKE.level+.015,z));}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ripples,3));group.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:'#E7EBEE',transparent:true,opacity:.23})));
  return{group,dispose:()=>water.dispose(),get state(){return{center:[LAKE.x,LAKE.level,LAKE.z],snowLine:5.3,reflection:true};}};
}
