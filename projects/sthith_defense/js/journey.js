import * as THREE from '../vendor/three/three.module.js';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ease=t=>t*t*(3-2*t);

export function trailDistanceAt(points,t){
  if(!points.campDistances)return clamp(t,0,1)*(points.length-1);
  const f=clamp(t,0,1)*(points.campDistances.length-1),leg=Math.min(points.campDistances.length-2,Math.floor(f));
  return THREE.MathUtils.lerp(points.campDistances[leg],points.campDistances[leg+1],f-leg);
}
export function routeAtDistance(points,distance){
  if(!points.campDistances)return clamp(distance/(points.length-1),0,1);
  const d=clamp(distance,0,points.distances.at(-1));let leg=0;
  while(leg<points.campDistances.length-2&&points.campDistances[leg+1]<d)leg++;
  return (leg+(d-points.campDistances[leg])/(points.campDistances[leg+1]-points.campDistances[leg]))/(points.campDistances.length-1);
}
export function trailIndexAtDistance(points,distance){
  if(!points.distances)return clamp(distance,0,points.length-1);
  const d=clamp(distance,0,points.distances.at(-1));let lo=0,hi=points.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(points.distances[mid]<=d)lo=mid;else hi=mid;}
  return lo+(d-points.distances[lo])/Math.max(.00001,points.distances[hi]-points.distances[lo]);
}
export function sampleTrailDistance(points,distance){
  const f=trailIndexAtDistance(points,distance),i=Math.floor(f);
  return points[i].clone().lerp(points[Math.min(i+1,points.length-1)],f-i);
}
export function sampleTrail(points,t){return sampleTrailDistance(points,trailDistanceAt(points,t));}

export function walkingView(plan,point,progress){
  const followLook=point.clone().add(V(0,1.05,0)),followPosition=point.clone().add(V(6.5,13.5,12));
  const t=ease(clamp(progress/.18,0,1));
  return{position:plan.birdPosition.clone().lerp(followPosition,t),look:plan.birdLook.clone().lerp(followLook,t)};
}

// Lift first, walk at a legible scale, then approach the destination screen.
// Human progress is intentionally independent from the camera's takeoff/landing.
export function createJourney({points,routeFrom,routeTo,from,fromLook,to,toLook,normal}){
  const a=sampleTrail(points,routeFrom),b=sampleTrail(points,routeTo);
  const bounds=new THREE.Box3().setFromPoints([a,b]);
  const start=Math.floor(trailIndexAtDistance(points,trailDistanceAt(points,Math.min(routeFrom,routeTo))));
  const end=Math.ceil(trailIndexAtDistance(points,trailDistanceAt(points,Math.max(routeFrom,routeTo))));
  let distance=0;
  for(let i=start;i<=end;i++){bounds.expandByPoint(points[i]);if(i>start)distance+=points[i].distanceTo(points[i-1]);}
  const size=bounds.getSize(V()),birdLook=bounds.getCenter(V()).add(V(0,1.1,0));
  const altitude=Math.max(17,size.x*1.25+5,size.z*1.15+5,size.y*1.35+9);
  const birdPosition=birdLook.clone().add(V(altitude*.16,altitude,altitude*.68));
  if(points.distances)distance=Math.abs(trailDistanceAt(points,routeTo)-trailDistanceAt(points,routeFrom));
  const liftTime=1050,walkTime=Math.max(6500,distance*1000),landingTime=1150;
  return{
    routeFrom,routeTo,from:from.clone(),fromLook:fromLook.clone(),to:to.clone(),toLook:toLook.clone(),normal:normal.clone(),
    points,birdPosition,birdLook,liftTime,walkTime,landingTime,total:liftTime+walkTime+landingTime,distance,
    liftCurve:new THREE.CatmullRomCurve3([from,from.clone().add(V(0,6,3)),birdPosition],false,'centripetal'),
    landingCurve:new THREE.CatmullRomCurve3([birdPosition,to.clone().addScaledVector(normal,7).add(V(0,4,0)),to],false,'centripetal'),
  };
}

export function sampleJourney(plan,time){
  if(time<plan.liftTime){const t=ease(clamp(time/plan.liftTime,0,1));return{phase:'lift',progress:t,route:plan.routeFrom,position:plan.liftCurve.getPoint(t),look:plan.fromLook.clone().lerp(plan.birdLook,t)};}
  if(time<plan.liftTime+plan.walkTime){const t=clamp((time-plan.liftTime)/plan.walkTime,0,1),distance=THREE.MathUtils.lerp(trailDistanceAt(plan.points,plan.routeFrom),trailDistanceAt(plan.points,plan.routeTo),t);return{phase:'walk',progress:t,route:routeAtDistance(plan.points,distance),position:plan.birdPosition.clone(),look:plan.birdLook.clone()};}
  const t=ease(clamp((time-plan.liftTime-plan.walkTime)/plan.landingTime,0,1));
  return{phase:'landing',progress:t,route:plan.routeTo,position:plan.landingCurve.getPoint(t),look:plan.birdLook.clone().lerp(plan.toLook,t),done:time>=plan.total};
}

export function startLanding(plan,position,look){
  plan.landingCurve=new THREE.CatmullRomCurve3([position.clone(),plan.to.clone().addScaledVector(plan.normal,7).add(V(0,4,0)),plan.to],false,'centripetal');
  plan.birdLook.copy(look);
}
