import * as THREE from '../vendor/three/three.module.js';
import { SCIENCE } from './visuals.js';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const random=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};

export function createWeather(scene,{reduced=false}={}){
  const root=new THREE.Group();root.visible=false;scene.add(root);
  const clouds=[],cloudMaterials=[];
  // Keep the middle of the trail open, with storm banks on both sides.
  for(let i=0;i<7;i++){
    const group=new THREE.Group(),side=i%2?-1:1;
    group.position.set(side*(5.5+random(i)*3),5.5+random(i+20)*2.5,-4-random(i+40)*4);
    group.userData.origin=group.position.clone();
    const material=new THREE.MeshStandardMaterial({color:i%3?'#67717A':'#828C94',roughness:1,flatShading:false,transparent:true,opacity:1});
    cloudMaterials.push(material);
    for(let j=0;j<4;j++){
      const puff=new THREE.Mesh(new THREE.IcosahedronGeometry(1.6+random(i*5+j)*.5,2),material);
      puff.position.set((j-1.5)*1.3,random(i+j)*.4,random(i+j+50)*.6);puff.scale.set(1,.65,.9);group.add(puff);
    }
    root.add(group);clouds.push(group);
  }
  const rainCount=680,rainPositions=new Float32Array(rainCount*6),drops=[];
  for(let i=0;i<rainCount;i++)drops.push({x:-12+random(i+100)*24,y:-1+random(i+900)*14,z:-9+random(i+1700)*18,length:.55+random(i+2400)*.7});
  const rainGeometry=new THREE.BufferGeometry();rainGeometry.setAttribute('position',new THREE.BufferAttribute(rainPositions,3));
  const rainMaterial=new THREE.LineBasicMaterial({color:'#65747F',transparent:true,opacity:.8,depthWrite:false});
  root.add(new THREE.LineSegments(rainGeometry,rainMaterial));

  const snowCount=220,snowPositions=new Float32Array(snowCount*3),snowSeeds=[];
  for(let i=0;i<snowCount;i++)snowSeeds.push({x:-13+random(i+3100)*26,y:-1+random(i+3400)*14,z:-9+random(i+3600)*18});
  const snowGeometry=new THREE.BufferGeometry();snowGeometry.setAttribute('position',new THREE.BufferAttribute(snowPositions,3));
  const snowMaterial=new THREE.PointsMaterial({color:SCIENCE.white,size:.11,transparent:true,opacity:.95,depthWrite:false});
  root.add(new THREE.Points(snowGeometry,snowMaterial));

  const gusts=[],gustMaterial=new THREE.LineBasicMaterial({color:'#65747F',transparent:true,opacity:.7,depthWrite:false});
  for(let i=0;i<13;i++){
    const curve=new THREE.CatmullRomCurve3([V(-3,0,0),V(-1,.13,.08),V(.8,.10,.15),V(1.6,.35,.12),V(1.4,.65,.08),V(.8,.60,0)]);
    const gust=new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(30)),gustMaterial);
    gust.userData.base=V(-10+random(i+4000)*20,.5+random(i+4100)*4.8,-2+random(i+4200)*6);
    root.add(gust);gusts.push(gust);
  }
  let strength=0,clock=0;
  function update(dt,time,position,amount){
    strength=Math.max(0,Math.min(1,amount));root.visible=strength>.015;if(!root.visible)return;
    root.position.copy(position);clock=reduced?0:time;
    const speed=8.2+Math.sin(clock*1.6)*1.5;
    for(let i=0;i<drops.length;i++){
      const p=drops[i],fall=((p.y+14-clock*speed)%14+14)%14-1;
      const x=((p.x+12+clock*3.5)%24+24)%24-12;
      const at=i*6;rainPositions.set([x,fall,p.z,x-.55,fall+p.length,p.z-.18],at);
    }
    rainGeometry.attributes.position.needsUpdate=true;rainMaterial.opacity=.82*strength;
    for(let i=0;i<snowSeeds.length;i++){
      const p=snowSeeds[i],at=i*3;
      snowPositions.set([((p.x+13+clock*2.7)%26+26)%26-13,((p.y+14-clock*2.4)%14+14)%14-1,p.z+Math.sin(clock+i)*.3],at);
    }
    snowGeometry.attributes.position.needsUpdate=true;snowMaterial.opacity=.95*strength;
    for(let i=0;i<clouds.length;i++){
      const cloud=clouds[i];cloud.position.copy(cloud.userData.origin);cloud.position.x+=Math.sin(clock*.7+i)*1.8;cloud.position.y+=Math.sin(clock+i)*.25;
    }
    cloudMaterials.forEach(material=>material.opacity=.94*strength);
    gustMaterial.opacity=.68*strength;
    gusts.forEach((gust,i)=>{gust.position.copy(gust.userData.base);gust.position.x+=((clock*3+i*1.6)%9)-4.5;gust.scale.x=.75+Math.sin(clock*1.1+i)*.3;});
  }
  update(0,0,V(),0);
  return{update,get strength(){return strength;},get particleCount(){return rainCount+snowCount;},dispose(){scene.remove(root);root.traverse(object=>{object.geometry?.dispose();});[...cloudMaterials,rainMaterial,snowMaterial,gustMaterial].forEach(material=>material.dispose());}};
}
