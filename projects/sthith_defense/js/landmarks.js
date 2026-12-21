import * as THREE from '../vendor/three/three.module.js';
import { EXPEDITION_STYLE } from './config.js';
import { surfaceHeight } from './alpine.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
function polygon(points){const shape=new THREE.Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();return shape;}

export function createEpflLetters(scene){
  const group=new THREE.Group();group.name='EPFL letters by the lake';group.position.set(6.4,0,27.5);group.rotation.y=.38;scene.add(group);
  const h=2.15,w=1.18,t=.27;
  const shapes=[
    polygon([[0,0],[w,0],[w,t],[t,t],[t,.93],[w*.85,.93],[w*.85,1.20],[t,1.20],[t,h-t],[w,h-t],[w,h],[0,h]]),
    polygon([[0,0],[t,0],[t,.89],[.85,.89],[w,1.13],[w,1.89],[.92,h],[0,h]]),
    polygon([[0,0],[t,0],[t,.93],[w*.84,.93],[w*.84,1.20],[t,1.20],[t,h-t],[w,h-t],[w,h],[0,h]]),
    polygon([[0,0],[w,0],[w,t],[t,t],[t,h],[0,h]]),
  ];
  const counter=new THREE.Path();counter.moveTo(t,1.17);counter.lineTo(.82,1.17);counter.quadraticCurveTo(.91,1.17,.91,1.29);counter.lineTo(.91,1.76);counter.quadraticCurveTo(.91,1.88,.80,1.88);counter.lineTo(t,1.88);counter.closePath();shapes[1].holes.push(counter);
  const material=new THREE.MeshStandardMaterial({color:EXPEDITION_STYLE.epfl,roughness:.5,metalness:.03,toneMapped:false});
  shapes.forEach((shape,i)=>{const geometry=new THREE.ExtrudeGeometry(shape,{depth:.36,bevelEnabled:true,bevelThickness:.025,bevelSize:.023,bevelSegments:3,steps:1,curveSegments:16});const letter=new THREE.Mesh(geometry,material);letter.name='EPFL'[i];letter.position.x=(i-1.5)*1.48-.59;const world=letter.position.clone().applyAxisAngle(V(0,1,0),group.rotation.y).add(group.position);letter.position.y=surfaceHeight(world.x,world.z)+.035;letter.castShadow=true;letter.receiveShadow=true;group.add(letter);});
  return{group,get state(){return{letters:'EPFL',color:material.color.getHexString(),position:group.position.toArray(),depth:.36,count:group.children.length};}};
}

export function summitSkyPoint(anchor,x,y,depth){
  const camera=new THREE.PerspectiveCamera(39,16/9,.1,260);camera.position.copy(anchor).add(V(8,4,11));camera.lookAt(anchor.clone().add(V(.5,.8,0)));camera.updateMatrixWorld();
  const half=Math.tan(39*Math.PI/360)*depth;return V(x*half*16/9,y*half,-depth).applyMatrix4(camera.matrixWorld);
}
export function createSummitSun(scene,anchor){
  const group=new THREE.Group();group.name='Summit sunshine';group.position.copy(summitSkyPoint(anchor,.76,.68,80));scene.add(group);
  const sphere=new THREE.Mesh(new THREE.SphereGeometry(2.0,32,20),new THREE.MeshBasicMaterial({color:'#F3CD72',toneMapped:false}));group.add(sphere);
  const rays=[];for(let i=0;i<14;i++){const a=i*Math.PI/7;for(const r of [2.6,3.25])rays.push(Math.cos(a)*r,Math.sin(a)*r,0);}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(rays,3));group.add(new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:'#D6AF50',transparent:true,opacity:.6,toneMapped:false})));
  group.visible=false;return{group,update(camera,visible){group.visible=visible;group.quaternion.copy(camera.quaternion);}};
}
