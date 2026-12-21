import * as THREE from '../vendor/three/three.module.js';
import { SUMMIT_MESSAGES } from './config.js';
import { summitSkyPoint } from './landmarks.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),clamp=THREE.MathUtils.clamp;
const colors=['#B87709','#198D52','#D93438','#267FB8','#8954B1'];
export const MESSAGE_SECONDS=6.8;
export function summitMessageIndex(age){return Math.min(SUMMIT_MESSAGES.length-1,Math.max(-1,Math.floor((age-1.0)/MESSAGE_SECONDS)));}

export function createCelebration(scene,anchor,{reduced=false}={}){
  const root=new THREE.Group();root.name='Perpetual summit fireworks';root.visible=false;scene.add(root);
  const host=document.getElementById('summit-messages');host.replaceChildren();
  SUMMIT_MESSAGES.forEach((message,i)=>{const cloud=document.createElement('div');cloud.className='summit-message-cloud';cloud.dataset.message=String(i);cloud.hidden=true;const text=document.createElement('p');text.textContent=message;cloud.append(text);host.append(cloud);});
  const canvas=document.createElement('canvas');canvas.width=canvas.height=32;const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(16,16,1,16,16,15);gradient.addColorStop(0,'rgba(255,255,255,1)');gradient.addColorStop(.4,'rgba(255,255,255,.9)');gradient.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,32,32);const texture=new THREE.CanvasTexture(canvas);
  const centres=[[-.74,.53,36],[.56,.35,36],[-.28,.81,43],[.78,.75,44],[-.62,.06,34],[.12,.62,44]],bursts=[];
  for(let b=0;b<centres.length;b++){
    const [x,y,depth]=centres[b],center=summitSkyPoint(anchor,x,y,depth),sparks=52,positions=new Float32Array(sparks*4*3),vertexColors=new Float32Array(sparks*4*3),directions=[];
    for(let i=0;i<sparks;i++){const z=1-2*(i+.5)/sparks,a=i*2.3999632297+Math.sin(i*7+b)*.2,r=Math.sqrt(1-z*z),speed=1.5+((Math.sin(i*31+b)*.5+.5)*1.4);directions.push(V(Math.cos(a)*r,Math.sin(a)*r,z).multiplyScalar(speed));const color=new THREE.Color(colors[(b+Math.floor(i/13))%colors.length]);for(let tail=0;tail<4;tail++){const c=color.clone().lerp(new THREE.Color('#FFFFFF'),tail*.17);c.toArray(vertexColors,(i*4+tail)*3);}}
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.BufferAttribute(vertexColors,3));
    const material=new THREE.PointsMaterial({size:.30,map:texture,vertexColors:true,transparent:true,opacity:1,depthWrite:false,toneMapped:false});const points=new THREE.Points(geometry,material);points.frustumCulled=false;root.add(points);
    const streakPositions=new Float32Array(sparks*6),streakColors=new Float32Array(sparks*6);
    for(let i=0;i<sparks;i++){const color=new THREE.Color(colors[(b+Math.floor(i/13))%colors.length]);color.toArray(streakColors,i*6);color.clone().lerp(new THREE.Color('#FFFFFF'),.22).toArray(streakColors,i*6+3);}
    const streakGeometry=new THREE.BufferGeometry();streakGeometry.setAttribute('position',new THREE.BufferAttribute(streakPositions,3));streakGeometry.setAttribute('color',new THREE.BufferAttribute(streakColors,3));const streakMaterial=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.9,depthWrite:false,toneMapped:false});const streaks=new THREE.LineSegments(streakGeometry,streakMaterial);streaks.frustumCulled=false;root.add(streaks);
    const rocketGeometry=new THREE.BufferGeometry().setFromPoints([center,center]);const rocket=new THREE.Line(rocketGeometry,new THREE.LineBasicMaterial({color:colors[b%colors.length],transparent:true,opacity:.9,toneMapped:false}));rocket.frustumCulled=false;root.add(rocket);
    bursts.push({center,points,positions,directions,material,rocket,streaks,streakPositions,streakMaterial});
  }
  let active=false,age=0,index=-2,visibleBursts=0;
  function update(seconds,enabled){
    active=enabled;age=Math.max(0,seconds);root.visible=enabled;host.hidden=!enabled;if(!enabled)return;
    const next=summitMessageIndex(age);if(next!==index){index=next;for(const [i,node]of [...host.children].entries())node.hidden=i!==index;host.dataset.message=String(index);}
    visibleBursts=0;
    bursts.forEach((burst,b)=>{
      const phase=reduced?1.4:(age+b*.84)%5.4,t=phase-.62;
      burst.points.visible=burst.streaks.visible=t>=0&&t<3.45;burst.rocket.visible=!reduced&&phase<.62;
      if(burst.rocket.visible){const end=burst.center.clone().add(V(0,-5.8*(1-phase/.62),0)),start=end.clone().add(V(0,-.75,0));burst.rocket.geometry.attributes.position.setXYZ(0,start.x,start.y,start.z);burst.rocket.geometry.attributes.position.setXYZ(1,end.x,end.y,end.z);burst.rocket.geometry.attributes.position.needsUpdate=true;}
      if(!burst.points.visible)return;visibleBursts++;burst.material.opacity=clamp(1-t/3.45,0,1)**.45;burst.streakMaterial.opacity=burst.material.opacity*.9;
      for(let i=0;i<burst.directions.length;i++)for(let tail=0;tail<4;tail++){const tt=Math.max(0,t-tail*.045),v=burst.directions[i],drag=1-Math.exp(-tt*.9);burst.positions.set([burst.center.x+v.x*drag*2.8,burst.center.y+v.y*drag*2.8-.40*tt*tt,burst.center.z+v.z*drag*2.8],(i*4+tail)*3);}
      burst.points.geometry.attributes.position.needsUpdate=true;
      for(let i=0;i<burst.directions.length;i++)for(let end=0;end<2;end++){const tt=Math.max(0,t-end*.25),v=burst.directions[i],drag=1-Math.exp(-tt*.9);burst.streakPositions.set([burst.center.x+v.x*drag*2.8,burst.center.y+v.y*drag*2.8-.40*tt*tt,burst.center.z+v.z*drag*2.8],i*6+end*3);}
      burst.streaks.geometry.attributes.position.needsUpdate=true;
    });
  }
  return{update,get state(){return{active,age,messageIndex:index,message:index>=0?SUMMIT_MESSAGES[index]:null,visibleBursts,repeating:true,particles:bursts.length*52*4};},get needsFrame(){return active&&(!reduced||age<1+SUMMIT_MESSAGES.length*MESSAGE_SECONDS);},dispose(){root.traverse(object=>{object.geometry?.dispose();object.material?.dispose();});texture.dispose();scene.remove(root);host.replaceChildren();host.hidden=true;}};
}
