import { Vector3 } from '../vendor/three/three.module.js';
import { surfaceHeight } from './alpine.js';
import { routeSections } from './route-layout.js';

export const SAMPLES_PER_LEG=160;
const V=(x,z)=>new Vector3(x,surfaceHeight(x,z)+.035,z);

export function buildTrail(camps,normal){
  const points=[],sections=[];
  for(const [leg,nodes] of routeSections(camps,normal,surfaceHeight).entries()){
    const lengths=nodes.slice(1).map((p,i)=>Math.hypot(p.x-nodes[i].x,p.z-nodes[i].z)),counts=lengths.map(()=>1);
    for(let n=lengths.length;n<SAMPLES_PER_LEG;n++){let longest=0;for(let i=1;i<counts.length;i++)if(lengths[i]/counts[i]>lengths[longest]/counts[longest])longest=i;counts[longest]++;}
    for(let section=0;section<lengths.length;section++){
      const a=nodes[section],b=nodes[section+1],start=points.length;
      for(let i=0;i<counts[section];i++){const t=i/counts[section];points.push(V(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t));}
      sections.push({leg,start,end:points.length});
    }
  }
  const last=camps.at(-1);points.push(V(last.x+normal.x*.9,last.z+normal.z*.9));
  points.distances=[0];for(let i=1;i<points.length;i++)points.distances.push(points.distances.at(-1)+points[i].distanceTo(points[i-1]));
  points.campDistances=camps.map((_,i)=>points.distances[i*SAMPLES_PER_LEG]);points.sections=sections;
  return points;
}
export function trailMetrics(points){let distance=0,steepest=0;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];distance+=a.distanceTo(b);steepest=Math.max(steepest,Math.abs(b.y-a.y)/Math.max(.001,Math.hypot(b.x-a.x,b.z-a.z)));}return{distance,steepest,points:points.length,sections:points.sections?.length||0};}
