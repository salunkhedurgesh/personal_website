// Long straight traverses, deliberately routed around the steep front faces.
// These are plan-view corners, not a noisy shortest-path search. Edit x/z pairs
// here to change a traverse; camp arrival/departure points remain automatic.
export const ROUTE_CORNERS=Object.freeze([
  [[-21,16]],
  [[-11.5,15]],
  [[-5.5,12.3]],
  [],
  [[9,-1]],
  [[-5.5,2],[-5,-4.5]],
]);
export const ROUTE_NORMAL=Object.freeze({x:Math.sin(.38),z:Math.cos(.38)});
export function routeSections(camps,normal,heightAt){
  return camps.slice(0,-1).map((camp,leg)=>{
    const next=camps[leg+1],nodes=[{x:camp.x+normal.x*.9,z:camp.z+normal.z*.9},...(ROUTE_CORNERS[leg]||[]).map(([x,z])=>({x,z})),{x:next.x+normal.x*.9,z:next.z+normal.z*.9}],lengths=[0];
    for(let i=1;i<nodes.length;i++)lengths.push(lengths.at(-1)+Math.hypot(nodes[i].x-nodes[i-1].x,nodes[i].z-nodes[i-1].z));
    const from=heightAt(nodes[0].x,nodes[0].z),to=heightAt(nodes.at(-1).x,nodes.at(-1).z);
    nodes.forEach((p,i)=>{p.y=from+(to-from)*lengths[i]/lengths.at(-1);p.distance=lengths[i];});
    nodes.heightFrom=from;nodes.heightTo=to;nodes.distance=lengths.at(-1);
    return nodes;
  });
}

export function gradedFraction(distance,total){const ramp=Math.min(1.15,total*.15);if(distance<ramp)return distance*distance/(2*ramp)/(total-ramp);if(distance>total-ramp)return 1-(total-distance)**2/(2*ramp)/(total-ramp);return (distance-ramp/2)/(total-ramp);}
