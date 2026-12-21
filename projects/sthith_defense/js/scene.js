import * as THREE from '../vendor/three/three.module.js';
import { CAMPS, EXPEDITION_STYLE } from './config.js';
import { createEpflLetters, createSummitSun } from './landmarks.js';
import { createCelebration } from './celebration.js';
import { SCIENCE } from './visuals.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { createJourney, sampleJourney, sampleTrail, sampleTrailDistance, trailDistanceAt, trailIndexAtDistance, walkingView, startLanding } from './journey.js';
import { createWeather } from './weather.js';
import { terrainHeight, surfaceHeight, TERRAIN_MESH, terrainSlope, terrainColour, lakeDistance, createAlpineLake, noise } from './alpine.js';
import { buildTrail, trailMetrics } from './trail.js';
import { createClimber } from './climber.js';
import { clearCameraSight, hasClearSight } from './visibility.js';
export { terrainHeight } from './alpine.js';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const smooth=t=>t*t*(3-2*t);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const random=(n)=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
const palette={rock:'#62686D',snow:'#F7F9FA',orange:'#B97749',gold:'#B97749',ink:'#292F34',teal:'#68747B'};
export function createExpedition(host,{onCamp, onContextLost}={}) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  host.append(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();onContextLost?.();});
  const world=new THREE.Scene();
  world.background=new THREE.Color(SCIENCE.white);world.fog=new THREE.FogExp2(SCIENCE.white,.003);
  const camera=new THREE.PerspectiveCamera(39,16/9,.1,260);
  const overview={pos:V(40,37,69),look:V(-1,10,1)};
  camera.position.copy(overview.pos);camera.lookAt(overview.look);
  let look=overview.look.clone(), currentCamp=0, currentEffect='overview', moving=null;
  let routePosition=0, visible=true, flat=false, raf=0, lastTime=0, elapsed=0;
  let currentStep={kind:'scene',effect:'overview',campId:'trailhead'},phase='idle',hiddenAt=0;
  let previewTexture=null, introStart=performance.now(), introDone=reduced,flagPlantedAt=0,summitRevealedAt=null,sunshine=0;
  const stage=host.parentElement;
  const orbit=new OrbitControls(camera,renderer.domElement);
  orbit.target.copy(look);orbit.enableDamping=false;orbit.minDistance=4;orbit.maxDistance=155;
  orbit.minPolarAngle=.08;orbit.maxPolarAngle=Math.PI/2-.10;
  orbit.rotateSpeed=.75;orbit.zoomSpeed=.8;orbit.panSpeed=.75;orbit.enabled=false;
  orbit.addEventListener('start',()=>{if(moving?.plan&&phase==='walk'){moving.manualOrbit=true;moving.orbitAnchor=sampleRoute(routePosition);}renderer.domElement.style.cursor='grabbing';});
  orbit.addEventListener('end',()=>{renderer.domElement.style.cursor='grab';});
  orbit.addEventListener('change',()=>{if(orbit.enabled)look.copy(orbit.target);request();});
  function enableOrbit(value){
    const changed=orbit.enabled!==value;orbit.enabled=value;
    renderer.domElement.style.pointerEvents=value?'auto':'none';renderer.domElement.style.cursor=value?'grab':'default';
    const button=document.querySelector('[data-command="reset-view"]');if(button)button.disabled=!value;
    if(value&&changed){orbit.target.copy(look);orbit.update();}
  }
  function travelState(value){
    document.body.classList.toggle('travelling',value);
    stage.dataset.travelPhase=value?phase:'idle';
  }
  const lights=new THREE.Group();
  const hemisphere=new THREE.HemisphereLight('#FFFFFF','#687078',1.25);lights.add(hemisphere);
  const sun=new THREE.DirectionalLight(SCIENCE.white,2.35);
  sun.position.set(-35,48,12);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-40,right:40,top:42,bottom:-35,near:1,far:120});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.035;sun.shadow.bias=-.0002;
  lights.add(sun);world.add(lights);

  const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:1,metalness:0,flatShading:false,...extra});
  const mats={ink:mat(palette.ink),orange:mat(palette.orange),gold:mat(palette.gold),teal:mat(palette.teal),snow:mat(palette.snow),rock:mat(palette.rock),wood:mat('#6D706F'),dark:mat('#292F34'),skin:mat('#C8AD97'),pants:mat('#30383E'),white:mat(SCIENCE.white)};
  function mesh(geometry,material,parent=world,pos=V(),cast=true){const m=new THREE.Mesh(geometry,material);m.position.copy(pos);m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m;}
  function box(w,h,d,material,parent,pos=V()){return mesh(new THREE.BoxGeometry(w,h,d),material,parent,pos);}
  function ball(r,material,parent,pos=V(),segments=7){return mesh(new THREE.IcosahedronGeometry(r,0),material,parent,pos);}
  function rod(a,b,r,material,parent){const delta=b.clone().sub(a),m=mesh(new THREE.CylinderGeometry(r,r,delta.length(),7),material,parent,a.clone().add(b).multiplyScalar(.5));m.quaternion.setFromUnitVectors(V(0,1,0),delta.normalize());return m;}
  const island=new THREE.Group();world.add(island);
  // The snow apron dissolves into the white stage instead of ending on a disc.
  const mountain=new THREE.Group();world.add(mountain);
  const vertices=[],colors=[],indices=[],N=TERRAIN_MESH.segments,extent=TERRAIN_MESH.extent;
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
    const x=-extent+2*extent*i/N,z=-extent+2*extent*j/N,h=terrainHeight(x,z),c=terrainColour(x,z,h,terrainSlope(x,z));
    vertices.push(x,h,z);colors.push(c.r,c.g,c.b);
  }
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;
    const x=-extent+2*extent*(i+.5)/N,z=-extent+2*extent*(j+.5)/N;
    // Feather the low plain into the white presentation background.
    if(((x+1)/36)**2+(z/30)**2>1.02||lakeDistance(x,z)<.985)continue;
    indices.push(a,c,b,b,c,d);
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();
  const terrainMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.98});
  // Fine striations at close range; no network textures or repeating photo tiles.
  terrainMat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vAlpinePosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAlpinePosition=position;');
    shader.fragmentShader='varying vec3 vAlpinePosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float grain=fract(sin(dot(vAlpinePosition.xz,vec2(127.1,311.7)))*43758.5453);
      float strata=sin(vAlpinePosition.y*24.0+vAlpinePosition.x*4.0+sin(vAlpinePosition.z*3.0));
      diffuseColor.rgb*=0.97+grain*0.035+strata*0.015;`).replace('#include <dithering_fragment>',`#include <dithering_fragment>
      float edge=length(vec2((vAlpinePosition.x+1.0)/36.0,vAlpinePosition.z/30.0));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.0),smoothstep(0.76,0.99,edge));`);
  };
  mesh(geometry,terrainMat,mountain,V(),false);
  const lake=createAlpineLake(world);

  // Layered, irregular silhouettes recede into haze behind the main massif.
  const distant=new THREE.Group();world.add(distant);
  for(let row=0;row<2;row++){
    const positions=[],shades=[],ix=[],cols=170,rows=32;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const x=-80+i/cols*160,z=-38-j/rows*44-row*30;
      const profile=8+noise(x*.1,row+3)*16+noise(x*.29,row+6)*6;
      const y=-.3+profile*Math.pow(Math.sin(j/rows*Math.PI),1.4);
      positions.push(x,y,z);const c=new THREE.Color(row?'#E4E8EA':'#CED5D9').lerp(new THREE.Color('#FFFFFF'),smooth(clamp(1-y/Math.max(1,profile),0,1)));shades.push(c.r,c.g,c.b);
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+1,c=a+cols+1;ix.push(a,c,b,b,c,c+1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(shades,3));g.setIndex(ix);g.computeVertexNormals();mesh(g,new THREE.MeshBasicMaterial({vertexColors:true}),distant,V(),false);
  }

  const campModels=[],screenPlanes=[],screenCenters=[],flags=[];
  const normal=V(Math.sin(.38),0,Math.cos(.38));
  const labelHost=document.getElementById('camp-labels');
  labelHost.replaceChildren();
  function tent(parent,color,scale=1){
    const group=new THREE.Group();group.scale.setScalar(scale);parent.add(group);
    const coords=[-1,0,-.8,1,0,-.8,0,1.25,-.8,-1,0,.8,0,1.25,.8,1,0,.8];
    const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));geom.setIndex([0,1,2,3,4,5,0,2,4,0,4,3,2,1,5,2,5,4]);geom.computeVertexNormals();
    mesh(geom,mat(color,{side:THREE.DoubleSide}),group);
    const door=mesh(new THREE.ConeGeometry(.48,.9,3),mats.ink,group,V(0,.37,.81));door.rotation.z=Math.PI;
    rod(V(0,1.27,-.85),V(0,1.27,.85),.035,mats.white,group);
    for(const side of [-1,1]){rod(V(0,1.2,side*.8),V(.8,.02,side*1.3),.012,mats.white,group);ball(.065,mats.dark,group,V(.8,.03,side*1.3));}
    return group;
  }
  for(let i=0;i<CAMPS.length;i++){
    const camp=CAMPS[i],y=terrainHeight(camp.x,camp.z)+.015;
    const root=new THREE.Group();root.position.set(camp.x,y,camp.z);world.add(root);
    const campTent=tent(root,EXPEDITION_STYLE.tent,i===0?.65:.6);campTent.position.set(-1.4,.02,-.45);campTent.rotation.y=-.35;
    if(i===5){const second=tent(root,EXPEDITION_STYLE.tent,.44);second.position.set(1.4,0,-.7);second.rotation.y=.6;}
    const screenGroup=new THREE.Group();screenGroup.position.set(.3,1.85,.1);screenGroup.rotation.y=.38;root.add(screenGroup);
    box(3.86,2.29,.16,mats.ink,screenGroup);
    const plane=mesh(new THREE.PlaneGeometry(3.6,2.025),new THREE.MeshBasicMaterial({color:SCIENCE.white,toneMapped:false}),screenGroup,V(0,0,.09),false);
    box(.12,.13,.04,mats.gold,screenGroup,V(-1.75,1.03,.11));
    for(const x of [-1.45,1.45]){box(.07,.9,.07,mats.dark,screenGroup,V(x,-1.55,0));box(.45,.07,.4,mats.dark,screenGroup,V(x,-1.96,0));}
    const flagRoot=new THREE.Group();flagRoot.position.set(1.3,surfaceHeight(camp.x+1.3,camp.z+.5)-y,.5);root.add(flagRoot);
    rod(V(),V(0,1.8,0),.025,mats.white,flagRoot);
    const flagGeo=new THREE.BufferGeometry();flagGeo.setAttribute('position',new THREE.Float32BufferAttribute([0,1.8,0,.75,1.56,0,0,1.3,0],3));flagGeo.computeVertexNormals();
    const flag=mesh(flagGeo,mat(i===6?EXPEDITION_STYLE.summitFlag:EXPEDITION_STYLE.campFlag,{side:THREE.DoubleSide}),flagRoot);flags.push(flagRoot);
    if(i===6)flagRoot.scale.y=.01;
    root.updateMatrixWorld(true);
    root.userData.screen=screenGroup;
    screenCenters.push(screenGroup.getWorldPosition(V()).addScaledVector(normal,.1));
    screenPlanes.push(plane);
    const label=document.createElement('button');label.className='camp-label';label.textContent=camp.label;label.hidden=!camp.label;label.dataset.camp=camp.id;label.style.setProperty('--camp-color',camp.color);label.setAttribute('aria-label',`Jump to ${camp.label||'Trailhead'}`);label.onclick=event=>{onCamp?.(camp.id);if(event.detail)label.blur();};labelHost.append(label);
    campModels.push({root,tent:campTent,label,position:root.position.clone()});
    // Cairns and abandoned equipment make each stop feel inhabited.
    for(let r=0;r<3;r++){const stone=ball(.18-r*.03,mats.rock,root,V(1.3,.12+r*.20,-1.7));stone.scale.set(1.1,.6,1);}
    if(i===2||i===3||i===4){const papers=new THREE.Group();root.add(papers);papers.position.set(-1.3,.2,-1.15);for(let p=0;p<3;p++){const page=box(.45,.04,.60,mats.white,papers,V(p*.025,p*.06,0));page.rotation.y=p*.12;} }
  }

  const epfl=createEpflLetters(world),summitSun=createSummitSun(world,campModels[6].position),celebration=createCelebration(world,campModels[6].position,{reduced});
  const pathPoints=buildTrail(CAMPS,normal),routeInfo=trailMetrics(pathPoints);
  // A fine dashed guide gives the overview legibility without a bright road.
  const routeGeometry=new THREE.BufferGeometry().setFromPoints(pathPoints.map(p=>p.clone().add(V(0,.03,0))));
  const routeGuide=new THREE.Line(routeGeometry,new THREE.LineDashedMaterial({color:'#626C73',dashSize:.20,gapSize:.23,transparent:true,opacity:.55}));routeGuide.computeLineDistances();world.add(routeGuide);
  const brightRoute=new THREE.Line(routeGeometry.clone(),new THREE.LineBasicMaterial({color:'#B97749',transparent:true,opacity:.85}));brightRoute.geometry.setDrawRange(0,2);world.add(brightRoute);
  function sampleRoute(t){return sampleTrail(pathPoints,t);}
  const climber=createClimber(world,{ground:surfaceHeight}),hiker=climber.root;
  const locator=mesh(new THREE.TorusGeometry(.38,.018,5,32),new THREE.MeshBasicMaterial({color:'#B97749',transparent:true,opacity:.7,depthTest:false}),world,V(),false);
  locator.rotation.x=Math.PI/2;locator.renderOrder=3;locator.visible=false;
  // Subtle paired footprints remain behind the climber on snowy traverses.
  const footprintPoints=[];
  for(let i=2;i<pathPoints.length;i+=3){const p=pathPoints[i],before=pathPoints[i-1],side=V(p.z-before.z,0,before.x-p.x).normalize().multiplyScalar(i%2?.075:-.075);const q=p.clone().add(side);q.y=surfaceHeight(q.x,q.z)+.04;footprintPoints.push(q);}
  const footprintGeometry=new THREE.BufferGeometry().setFromPoints(footprintPoints),footprints=new THREE.Points(footprintGeometry,new THREE.PointsMaterial({color:'#727B81',size:.085,transparent:true,opacity:.55}));world.add(footprints);

  const onTrail=(x,z,radius)=>pathPoints.some(p=>(p.x-x)**2+(p.z-z)**2<radius*radius);
  // Keep scenery outside the walking corridor.
  for(let i=0;i<30;i++){
    const x=-29+random(i+200)*57,z=10+random(i+230)*13,y=terrainHeight(x,z);
    if(y>8||Math.hypot(x+18,z-19)<3||lakeDistance(x,z)<1.18||onTrail(x,z,1.0))continue;
    const pine=new THREE.Group();pine.position.set(x,y,z);const s=.7+random(i+100)*.6;pine.scale.setScalar(s);
    mesh(new THREE.CylinderGeometry(.07,.10,.5,5),mats.wood,pine,V(0,.25,0));
    mesh(new THREE.ConeGeometry(.55,1.4,5),mats.dark,pine,V(0,1.0,0));world.add(pine);
    if(y>5)mesh(new THREE.ConeGeometry(.35,.9,5),mats.snow,pine,V(0,1.25,0));
  }
  for(let i=0;i<16;i++){
    const x=-29+random(i+500)*57,z=-15+random(i+530)*38,y=terrainHeight(x,z);
    if(y>25||lakeDistance(x,z)<1.12||onTrail(x,z,1.1))continue;
    const rock=ball(.3+random(i+550)*.4,mats.rock,world,V(x,y,z));rock.scale.set(1.3,.6,1);
  }

  const weather=createWeather(world,{reduced});
  const moon=mesh(new THREE.SphereGeometry(2.7,20,12),new THREE.MeshBasicMaterial({color:'#D6DBDE'}),world,V(-8,48,-24),false);
  const starsGeo=new THREE.BufferGeometry(),stars=[];for(let i=0;i<110;i++)stars.push(-70+random(i+1000)*140,35+random(i+1200)*35,-30-random(i+1300)*40);starsGeo.setAttribute('position',new THREE.Float32BufferAttribute(stars,3));const starsField=new THREE.Points(starsGeo,new THREE.PointsMaterial({color:'#89939A',size:.12,transparent:true,opacity:.7}));world.add(starsField);

  function destination(step) {
    const index=CAMPS.findIndex(c=>c.id===step.campId),p=campModels[index].position,center=screenCenters[index];
    if(step.kind==='screen')return{pos:center.clone().addScaledVector(normal,3.404),look:center.clone()};
    if(step.effect==='moon')return{pos:V(14,38,32),look:V(-8,45,-24)};
    if(step.effect==='storm')return{pos:p.clone().add(V(7,5,12)),look:p.clone().add(V(0,1.2,0))};
    if(step.effect==='flag')return{pos:p.clone().add(V(8,4,11)),look:p.clone().add(V(.5,.8,0))};
    if(step.effect==='outro')return{pos:V(34,38,35),look:V(0,20,-15)};
    return{pos:overview.pos.clone(),look:overview.look.clone()};
  }
  function updateLabels(){
    const w=host.clientWidth,h=host.clientHeight;
    for(let i=0;i<campModels.length;i++){
      const camp=campModels[i];if(!camp.label)continue;
      const projected=camp.position.clone().add(V(0,3.85,0)).project(camera);
      camp.label.style.transform=`translate(${(projected.x*.5+.5)*w}px,${(-projected.y*.5+.5)*h}px) translate(-50%,-50%)`;
      const leg=moving?.plan,fromCamp=leg?Math.round(leg.routeFrom*(CAMPS.length-1)):null;
      camp.label.hidden=!camp.label.textContent||projected.z>1||Math.abs(projected.x)>1.15||Math.abs(projected.y)>1.15||(leg&&i!==fromCamp&&i!==currentCamp);
      camp.label.classList.toggle('current',i===currentCamp);camp.label.classList.toggle('visited',i<currentCamp);
    }
  }
  function resize(){renderer.setSize(host.clientWidth,host.clientHeight,false);camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix();request();}
  const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);
  function frame(time){
    raf=0;
    if(!visible||flat)return;
    const dt=Math.min((time-lastTime)/1000,.05)||0;lastTime=time;elapsed+=dt;
    let busy=false;
    if(!introDone){const t=clamp((time-introStart)/1600,0,1);camera.position.copy(overview.pos).add(V((1-smooth(t))*3,(1-smooth(t))*2,(1-smooth(t))*4));if(t>=1)introDone=true;busy=true;}
    let legSample=null;
    if(moving?.plan){
      legSample=sampleJourney(moving.plan,time-moving.start);
      if(legSample.phase==='landing'&&phase!=='landing'){
        startLanding(moving.plan,camera.position,look);legSample=sampleJourney(moving.plan,time-moving.start);
      }
      phase=legSample.phase;travelState(true);
      routePosition=legSample.route;
      if(!(phase==='walk'&&moving.manualOrbit)){const view=phase==='walk'?walkingView(moving.plan,sampleRoute(legSample.route),legSample.progress):legSample;camera.position.copy(view.position);look.copy(view.look);}
      else{
        const anchor=sampleRoute(routePosition),shift=anchor.clone().sub(moving.orbitAnchor||anchor);
        camera.position.add(shift);look.add(shift);orbit.target.add(shift);moving.orbitAnchor=anchor;
      }
      camera.position.y=Math.max(camera.position.y,surfaceHeight(camera.position.x,camera.position.z)+1.5);
      if(legSample.done){camera.position.copy(moving.to);look.copy(moving.toLook);const cb=moving.done;moving=null;phase='idle';travelState(false);cb?.();}
      busy=true;
    }else if(moving){
      const t=clamp((time-moving.start)/moving.duration,0,1),e=smooth(t);
      camera.position.lerpVectors(moving.from,moving.to,e);look.lerpVectors(moving.fromLook,moving.toLook,e);
      routePosition=THREE.MathUtils.lerp(moving.routeFrom,moving.routeTo,e);
      if(t===1){camera.position.copy(moving.to);look.copy(moving.toLook);const cb=moving.done;moving=null;cb?.();}
      busy=true;
    }
    enableOrbit(!flat&&(!moving?currentStep.kind==='scene':!!moving.plan&&phase==='walk'));
    if(orbit.enabled){
      if(moving?.plan&&phase==='walk'&&!moving.manualOrbit)orbit.target.copy(look);
      orbit.update();look.copy(orbit.target);
      const floor=surfaceHeight(camera.position.x,camera.position.z)+1.3;
      if(camera.position.y<floor){camera.position.y=floor;orbit.update();look.copy(orbit.target);}
    }
    camera.lookAt(look);
    const walking=!!moving?.plan&&phase==='walk';
    const routeDirection=moving?.plan&&moving.plan.routeTo<moving.plan.routeFrom?-1:1;
    const walked=trailDistanceAt(pathPoints,routePosition);
    hiker.position.copy(sampleRoute(routePosition));
    const ahead=sampleTrailDistance(pathPoints,walked+routeDirection*.36),behind=sampleTrailDistance(pathPoints,walked-routeDirection*.36),tangent=ahead.clone().sub(behind);
    if(tangent.lengthSq()>.00001)hiker.rotation.y=Math.atan2(tangent.x,tangent.z);
    if(!walking&&(!moving||phase==='landing'||phase==='lift')){
      const restingCamp=phase==='lift'&&moving?.plan?Math.round(moving.plan.routeFrom*(CAMPS.length-1)):currentCamp;
      if(Math.abs(routePosition-restingCamp/(CAMPS.length-1))<.001)hiker.position.copy(campModels[restingCamp].position).addScaledVector(normal,.9);
    }
    const celebrating=(currentEffect==='flag'||currentEffect==='outro')&&(!moving||phase==='landing');
    if(celebrating){hiker.position.copy(sampleRoute(1));hiker.rotation.y=1.95;}
    hiker.position.y=surfaceHeight(hiker.position.x,hiker.position.z)+.025;
    locator.visible=walking;locator.position.copy(hiker.position);locator.position.y+=.035;locator.scale.setScalar(1+Math.sin(elapsed*5)*.08);
    let severity=currentEffect==='storm'?1:0;
    if(moving?.plan){
      const beyondBase=Math.max(moving.plan.routeFrom,moving.plan.routeTo)>1/(CAMPS.length-1)+.001;
      if(phase==='walk'&&beyondBase){const p=legSample.progress,envelope=smooth(Math.min(1,p/.13,(1-p)/.13));severity=envelope*(routePosition>4.8/(CAMPS.length-1)?.7:1);}
      else if(phase==='lift')severity=moving.weatherFrom*(1-legSample.progress);
      else severity=currentEffect==='storm'&&phase==='landing'?legSample.progress:0;
    }
    weather.update(dt,elapsed,hiker.position,severity);
    sunshine=currentCamp===6?(!moving?1:phase==='landing'?(legSample?.progress||0):0):0;
    world.fog.density=.003+severity*.012-sunshine*.001;sun.intensity=2.35-severity*1.55+sunshine*.35;hemisphere.intensity=1.25-severity*.2+sunshine*.15;
    sun.color.set(sunshine?'#FFF2D6':'#FFFFFF');
    hiker.rotation.z=0;
    const grade=tangent.y/Math.max(.01,Math.hypot(tangent.x,tangent.z));
    const along=trailIndexAtDistance(pathPoints,walked);
    climber.pose({walking,distance:routeDirection*walked,grade,storm:severity,celebrate:celebrating,reduced,sampleFootpath:(offset,side)=>{
      const d=walked+routeDirection*offset,p=sampleTrailDistance(pathPoints,d),a=sampleTrailDistance(pathPoints,d-routeDirection*.12),b=sampleTrailDistance(pathPoints,d+routeDirection*.12),delta=b.sub(a),heading=delta.lengthSq()>.000001?Math.atan2(delta.x,delta.z):hiker.rotation.y;
      p.x+=Math.cos(heading)*side;p.z-=Math.sin(heading)*side;p.y=surfaceHeight(p.x,p.z);return{position:p,heading};
    }});
    if(walking||currentEffect==='storm'||currentEffect==='flag'){
      camera.position.copy(clearCameraSight(camera.position,hiker.position.clone().add(V(0,.16,0)),surfaceHeight,{margin:.07,samples:96}));
    }
    camera.lookAt(look);
    footprints.geometry.setDrawRange(0,Math.floor(footprintPoints.length*along/(pathPoints.length-1)));
    campModels.forEach((camp,i)=>{
      camp.root.userData.screen.visible=i===currentCamp&&currentStep.kind==='screen'&&!(moving?.plan&&phase==='walk');
      camp.tent.rotation.z=reduced?0:Math.sin(elapsed*5+i)*severity*.035;
      const cloth=flags[i].children.find(child=>child.geometry?.attributes.position?.count===3);
      if(cloth){const p=cloth.geometry.attributes.position;p.setXYZ(1,.75,1.56+Math.sin(elapsed*9+i)*severity*.10,Math.sin(elapsed*7+i)*severity*.22);p.needsUpdate=true;}
    });
    brightRoute.geometry.setDrawRange(0,Math.max(2,Math.ceil(along)+1));
    if(currentEffect==='flag'&&!reduced){
      if(!moving)flags[6].scale.y=.01+.99*smooth(clamp((time-flagPlantedAt)/900,0,1));
      if(flags[6].scale.y<1)busy=true;
    }else flags[6].scale.y=currentCamp===6?1:.01;
    if(weather.strength>.015&&!reduced)busy=true;
    moon.visible=currentEffect==='moon';starsField.visible=currentEffect==='moon';
    summitSun.update(camera,sunshine>.1&&currentStep.kind==='scene');
    const festive=currentCamp===6&&summitRevealedAt!==null&&time>=summitRevealedAt&&!moving&&currentStep.kind==='scene';
    celebration.update(summitRevealedAt===null?0:(time-summitRevealedAt)/1000,festive);if(celebration.needsFrame)busy=true;
    updateLabels();renderer.render(world,camera);
    if(busy)request();
  }
  function request(){if(!raf&&visible&&!flat)raf=requestAnimationFrame(frame);}
  function show(step,{instant=false,onDone}={}){
    introDone=true;mountain.scale.y=1;island.scale.y=1;campModels.forEach((c,i)=>c.tent.scale.setScalar(i===0?.65:.6));
    const nextCamp=step.effect==='overview'?currentCamp:CAMPS.findIndex(c=>c.id===step.campId),target=destination(step),routeTo=step.effect==='overview'||step.effect==='moon'?routePosition:nextCamp/(CAMPS.length-1);
    if(nextCamp!==6)summitRevealedAt=null;
    currentCamp=nextCamp;currentEffect=step.effect||'';currentStep=step;enableOrbit(false);phase='idle';travelState(false);
    if(step.effect==='flag'){flags[6].scale.y=reduced?1:.01;flagPlantedAt=performance.now();summitRevealedAt=flagPlantedAt+(reduced?0:900);}
    campModels.forEach((camp,i)=>{camp.root.userData.screen.visible=i===nextCamp&&step.kind==='screen';});
    const from=camera.position.clone();
    if(instant||reduced||flat){camera.position.copy(target.pos);look.copy(target.look);routePosition=routeTo;moving=null;onDone?.();request();return;}
    const crossing=Math.abs(routeTo-routePosition)>.001&&(step.kind==='screen'||step.effect==='flag'||step.effect==='storm');
    const plan=crossing?createJourney({points:pathPoints,routeFrom:routePosition,routeTo,from,fromLook:look,to:target.pos,toLook:target.look,normal}):null;
    moving={from,to:target.pos,fromLook:look.clone(),toLook:target.look,routeFrom:routePosition,routeTo,plan,start:performance.now(),duration:1150,done:onDone,manualOrbit:false,weatherFrom:weather.strength};
    if(step.effect==='flag'){flagPlantedAt=moving.start+(plan?.total||moving.duration);summitRevealedAt=flagPlantedAt+900;}
    if(plan){phase='lift';travelState(true);}request();
  }
  function preview(canvas){
    previewTexture?.dispose();previewTexture=new THREE.CanvasTexture(canvas);previewTexture.colorSpace=THREE.SRGBColorSpace;previewTexture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
    for(let i=0;i<screenPlanes.length;i++){screenPlanes[i].material.map=i===currentCamp?previewTexture:null;screenPlanes[i].material.color.set(SCIENCE.white);screenPlanes[i].material.needsUpdate=true;}
    request();
  }
  function visibilityChanged(){
    const now=performance.now();visible=!document.hidden;
    if(!visible)hiddenAt=now;
    else if(hiddenAt){if(moving)moving.start+=now-hiddenAt;introStart+=now-hiddenAt;if(flagPlantedAt)flagPlantedAt+=now-hiddenAt;if(summitRevealedAt!==null)summitRevealedAt+=now-hiddenAt;hiddenAt=0;}
    lastTime=now;request();
  }
  document.addEventListener('visibilitychange',visibilityChanged);
  function resetView(){
    if(flat||!orbit.enabled)return;
    const follow=moving?.plan&&phase==='walk'?walkingView(moving.plan,sampleRoute(routePosition),.3):null;
    const target=follow?{pos:follow.position,look:follow.look}:destination(currentStep);
    camera.position.copy(target.pos);look.copy(target.look);orbit.target.copy(look);orbit.update();if(moving)moving.manualOrbit=false;request();
  }
  resize();request();
  return{
    show,preview,request,resetView,
    setCampLabels(labels){for(const [i,camp]of campModels.entries()){camp.label.textContent=labels[CAMPS[i].id]??CAMPS[i].label;camp.label.setAttribute('aria-label',`Jump to ${camp.label.textContent||'Trailhead'}`);}request();},
    get state(){
      const feet=hiker.position.clone().project(camera),head=hiker.localToWorld(V(0,1.78,0)).project(camera);
      return{phase:phase,travelling:!!moving?.plan,journey:moving?.plan?{liftTime:moving.plan.liftTime,walkTime:moving.plan.walkTime,landingTime:moving.plan.landingTime,total:moving.plan.total}:null,routePosition,currentCamp:CAMPS[currentCamp].id,camera:camera.position.toArray(),target:look.toArray(),hiker:hiker.position.toArray(),hikerScale:hiker.scale.x,hikerPixels:Math.abs(head.y-feet.y)*host.clientHeight/2,footContact:climber.state,hikerVisible:hasClearSight(camera.position,hiker.position.clone().add(V(0,.16,0)),surfaceHeight)&&hasClearSight(camera.position,hiker.position.clone().add(V(0,1.12,0)),surfaceHeight),orbitEnabled:orbit.enabled,weather:weather.strength,particles:weather.particleCount,manualOrbit:!!moving?.manualOrbit,sunny:sunshine>.99,celebration:celebration.state,props:{tentColor:EXPEDITION_STYLE.tent,flagColors:flags.map((_,i)=>i===6?EXPEDITION_STYLE.summitFlag:EXPEDITION_STYLE.campFlag),epfl:epfl.state},alpine:{...lake.state,trail:routeInfo}};
    },
    setFlat(value){flat=value;if(flat){moving=null;phase='idle';travelState(false);enableOrbit(false);if(raf){cancelAnimationFrame(raf);raf=0;}}else request();},
    dispose(){cancelAnimationFrame(raf);resizeObserver.disconnect();document.removeEventListener('visibilitychange',visibilityChanged);orbit.dispose();weather.dispose();celebration.dispose();lake.dispose();renderer.dispose();},
  };
}
