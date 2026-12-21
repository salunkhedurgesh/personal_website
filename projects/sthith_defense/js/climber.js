import * as THREE from '../vendor/three/three.module.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const clamp=THREE.MathUtils.clamp,TAU=Math.PI*2;
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

// A bounded two-bone solve: joints rotate; anatomical segment lengths never
// stretch when a foot target is too far away.
export function solveLimb(origin,target,upper,lower,pole){
  const direction=target.clone().sub(origin),wanted=direction.length(),distance=clamp(wanted,Math.abs(upper-lower)+.0001,upper+lower-.0001);
  direction.normalize();if(!wanted)direction.set(0,-1,0);
  const along=(upper*upper-lower*lower+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,upper*upper-along*along));
  const bend=pole.clone().addScaledVector(direction,-pole.dot(direction));if(bend.lengthSq()<1e-8)bend.set(1,0,0);bend.normalize();
  const joint=origin.clone().addScaledVector(direction,along).addScaledVector(bend,height),end=origin.clone().addScaledVector(direction,distance);
  return{joint,end,error:Math.abs(wanted-distance)};
}

export function createClimber(scene,{ground=()=>0}={}){
  const root=new THREE.Group();root.name='Alpine climber';scene.add(root);
  const material=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.83,...extra});
  const jacket=material('#C8663F',{emissive:'#8E341F',emissiveIntensity:.10}),trousers=material('#303A43'),boots=material('#242B31'),sole=material('#151D23'),pack=material('#495C68'),skin=material('#C6A68E'),dark=material('#28333C'),metal=material('#AAB4BC'),cream=material('#E3E6E7');
  function part(geometry,mat,parent,pos=V()){const m=new THREE.Mesh(geometry,mat);m.position.copy(pos);m.castShadow=true;m.receiveShadow=false;parent.add(m);return m;}
  function capsule(radius,length,mat,parent,pos=V()){return part(new THREE.CapsuleGeometry(radius,Math.max(.001,length-2*radius),5,12),mat,parent,pos);}
  function ball(radius,mat,parent,pos=V()){return part(new THREE.SphereGeometry(radius,12,8),mat,parent,pos);}
  function connect(mesh,a,b){mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize());}
  function poleShaft(parent,mat,r=.009){return part(new THREE.CylinderGeometry(r,r,1,8),mat,parent);}
  const pelvis=part(new THREE.SphereGeometry(.155,16,10),trousers,root,V(0,.90,0));pelvis.scale.set(1,.68,.75);
  const torso=new THREE.Group();root.add(torso);
  const body=part(new THREE.LatheGeometry([new THREE.Vector2(.115,-.015),new THREE.Vector2(.16,.06),new THREE.Vector2(.18,.28),new THREE.Vector2(.195,.39),new THREE.Vector2(.145,.47),new THREE.Vector2(.065,.50)],20),jacket,torso);body.scale.z=.72;
  capsule(.045,.12,skin,torso,V(0,.545,.015));
  const head=part(new THREE.SphereGeometry(.122,20,14),skin,torso,V(0,.68,.02));head.scale.set(.88,1.08,.96);
  const cap=part(new THREE.SphereGeometry(.126,20,12,0,TAU,0,Math.PI*.54),cream,torso,V(0,.72,.014));cap.scale.z=.98;
  const capBand=part(new THREE.TorusGeometry(.115,.014,6,24),dark,torso,V(0,.714,.014));capBand.rotation.x=Math.PI/2;
  const nose=ball(.017,skin,torso,V(0,.678,.133));nose.scale.set(.7,.8,1);
  for(const side of [-1,1]){const lens=part(new THREE.BoxGeometry(.052,.024,.018),dark,torso,V(side*.035,.698,.128));lens.rotation.y=side*.12;}
  const backpack=capsule(.15,.40,pack,torso,V(0,.25,-.19));backpack.scale.set(.95,1,.58);
  const packTop=capsule(.115,.18,pack,torso,V(0,.45,-.19));packTop.rotation.z=Math.PI/2;packTop.scale.z=.65;
  for(const side of [-1,1]){
    const strap=part(new THREE.BoxGeometry(.032,.35,.014),pack,torso,V(side*.12,.245,.13));strap.rotation.z=side*.06;
  }
  const zipper=capsule(.006,.34,cream,torso,V(0,.23,.143));
  const legs=[],arms=[],poles=[];
  for(const side of [-1,1]){
    const thigh=capsule(.063,.43,trousers,root),calf=capsule(.052,.44,trousers,root),knee=ball(.058,trousers,root);
    const foot=new THREE.Group();root.add(foot);
    // Rounded toe, a low sole and a fitted ankle replace the old block feet.
    const bootUpper=part(new THREE.SphereGeometry(1,16,10),boots,foot,V(0,.002,.025));bootUpper.scale.set(.064,.057,.132);
    const outline=new THREE.Shape();outline.moveTo(-.042,-.10);outline.quadraticCurveTo(-.065,-.06,-.065,.075);outline.quadraticCurveTo(-.062,.147,0,.15);outline.quadraticCurveTo(.064,.145,.065,.075);outline.quadraticCurveTo(.065,-.06,.042,-.10);outline.closePath();
    const soleGeometry=new THREE.ExtrudeGeometry(outline,{depth:.022,bevelEnabled:true,bevelSize:.003,bevelThickness:.002,bevelSegments:2,steps:1,curveSegments:8});soleGeometry.rotateX(Math.PI/2);part(soleGeometry,sole,foot,V(0,-.037,0));
    capsule(.052,.13,boots,foot,V(0,.058,-.039));
    legs.push({side,thigh,calf,knee,foot,planted:true,error:0,hip:V(),ankle:V()});
    const upper=capsule(.055,.285,jacket,torso),forearm=capsule(.045,.265,jacket,torso),elbow=ball(.049,jacket,torso),hand=ball(.047,dark,torso);
    hand.scale.set(.85,1.1,.8);arms.push({side,upper,forearm,elbow,hand});
    const shaft=poleShaft(root,metal),grip=capsule(.018,.12,dark,root);poles.push({shaft,grip});
  }
  let pelvisY=.90;
  function pose({distance=0,walking=false,grade=0,storm=0,celebrate=false,reduced=false,sampleFootpath}={}){
    const active=walking&&!reduced,stride=.90,stance=.64,gait=active?distance/stride*TAU:0,yaw=root.rotation.y;
    const toLocal=p=>p.clone().sub(root.position).applyAxisAngle(V(0,1,0),-yaw);
    const path=(offset,side)=>{
      if(sampleFootpath&&active)return sampleFootpath(offset,side);
      const p=V(root.position.x+side*Math.cos(yaw)+offset*Math.sin(yaw),0,root.position.z-side*Math.sin(yaw)+offset*Math.cos(yaw));p.y=ground(p.x,p.z);return{position:p,heading:yaw};
    };
    const targets=legs.map((leg,i)=>{
      const phase=((distance/stride+i*.5)%1+1)%1,planted=!active||phase<stance;
      let offset=0,lift=0;
      if(active){offset=stride*(stance/2-phase);if(!planted){const t=(phase-stance)/(1-stance),e=t*t*(3-2*t);offset+=stride*e;lift=Math.sin(t*Math.PI)**2*.105;}}
      const anchor=path(offset,leg.side*.085),world=anchor.position.clone();world.y=ground(world.x,world.z)+.065+lift;
      leg.planted=planted;return{local:toLocal(world),world,heading:anchor.heading,phase};
    });
    // Lower the hips slightly on an incline so both fixed-length legs remain
    // reachable. Lean pivots at the hips, rather than at the character's feet.
    pelvisY=active?.91-Math.cos(gait*2)*.009:.927;
    for(const [i,leg] of legs.entries()){const p=targets[i].local,horizontal=Math.hypot(p.x-leg.side*.085,p.z);pelvisY=Math.min(pelvisY,p.y+Math.sqrt(Math.max(.1,.868*.868-horizontal*horizontal)));}
    pelvisY=clamp(pelvisY,.63,.935);pelvis.position.y=pelvisY;torso.position.set(0,pelvisY,0);
    torso.rotation.set(active?clamp(.055+Math.atan(grade)*.35+storm*.045,-.10,.26):0,active?Math.sin(gait)*.025:0,active?Math.sin(gait)*.015-storm*.025:0);
    for(const [i,leg] of legs.entries()){
      const target=targets[i],hip=V(leg.side*.085,pelvisY,0),solution=solveLimb(hip,target.local,.43,.44,V(0,0,1));
      connect(leg.thigh,hip,solution.joint);connect(leg.calf,solution.joint,solution.end);leg.knee.position.copy(solution.joint);leg.foot.position.copy(solution.end);leg.hip.copy(hip);leg.ankle.copy(solution.end);leg.error=solution.error;
      const a=target.heading,wx=target.world.x,wz=target.world.z,s=Math.sin(a),c=Math.cos(a),pitch=Math.atan2(ground(wx+s*.12,wz+c*.12)-ground(wx-s*.12,wz-c*.12),.24),roll=Math.atan2(ground(wx+c*.065,wz-s*.065)-ground(wx-c*.065,wz+s*.065),.13);
      leg.foot.rotation.set(-clamp(pitch,-.55,.55),angleDelta(a,yaw),clamp(roll,-.35,.35),'YXZ');
    }
    for(const [i,arm] of arms.entries()){
      const s=active?Math.sin(gait+i*Math.PI):0,shoulder=V(arm.side*.205,.43,.005),target=V(arm.side*.24,.035,.19-s*.095);
      if(celebrate&&i===1)target.set(arm.side*.38,.81,.06);
      const solution=solveLimb(shoulder,target,.285,.265,V(arm.side*.18,-.12,-1));
      connect(arm.upper,shoulder,solution.joint);connect(arm.forearm,solution.joint,solution.end);arm.elbow.position.copy(solution.joint);arm.hand.position.copy(solution.end);
    }
    root.updateMatrixWorld(true);
    for(const [i,p] of poles.entries()){
      const hand=arms[i].hand.getWorldPosition(V()),side=arms[i].side,tip=hand.clone().add(V(side*Math.cos(yaw)*.10+Math.sin(yaw)*.24,0,-side*Math.sin(yaw)*.10+Math.cos(yaw)*.24));tip.y=ground(tip.x,tip.z)+.012;
      const a=toLocal(hand),b=toLocal(tip),length=a.distanceTo(b);p.shaft.visible=p.grip.visible=!(celebrate&&i===1);p.shaft.scale.y=length;connect(p.shaft,a,b);
      const end=a.clone().lerp(b,Math.min(1,.12/length));connect(p.grip,a,end);
    }
    root.updateMatrixWorld(true);
  }
  return{root,pose,get state(){root.updateMatrixWorld(true);return{height:1.78,pelvisHeight:pelvisY,feet:legs.map(leg=>{const p=leg.foot.getWorldPosition(V());return{position:p.toArray(),clearance:p.y-ground(p.x,p.z),planted:leg.planted,reachError:leg.error};}),bones:legs.map(leg=>({upper:leg.hip.distanceTo(leg.knee.position),lower:leg.knee.position.distanceTo(leg.ankle)}))};}};
}
