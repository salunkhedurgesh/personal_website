// Heightfield sight-line protection keeps the camera outside the terrain and
// the climber's torso in view. It preserves the user's chosen orbit azimuth.
export function clearCameraSight(position,target,ground,{margin=.18,samples=64}={}){
  const result=position.clone();result.y=Math.max(result.y,ground(result.x,result.z)+1.5);
  for(let i=1;i<=samples;i++){
    const t=i/samples,x=target.x+(result.x-target.x)*t,z=target.z+(result.z-target.z)*t;
    result.y=Math.max(result.y,target.y+(ground(x,z)+margin-target.y)/t);
  }
  return result;
}
export function hasClearSight(position,target,ground,{samples=64}={}){
  for(let i=1;i<samples;i++){const t=i/samples;if(target.y+(position.y-target.y)*t<ground(target.x+(position.x-target.x)*t,target.z+(position.z-target.z)*t)+.02)return false;}
  return true;
}
