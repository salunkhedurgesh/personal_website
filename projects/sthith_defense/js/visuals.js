// Shared Alpine palette. Legacy colour keys keep saved projects compatible.
export const SCIENCE = Object.freeze({ink:'#20252A',gray:'#626D76',frost:'#E7EBEE',yellow:'#B27A38',green:'#66756F',purple:'#656575',blue:'#587080',white:'#FFFFFF'});
export const SHAPES=['organic','oval','arch','paper','rounded','rectangle'];
const accents=['frost','gray','frost','blue'];
const tilts=[-2,2.5,-1.5,2,-2.5,1.5];

export function appearanceOf(item,index=0){
  const documentImage=/contact|planning|board|shapes/.test(item.assetId);
  return {
    rotation:item.rotation??tilts[index%tilts.length],
    shape:item.shape||(documentImage?'rectangle':'rounded'),
    accent:item.accent||accents[index%accents.length],
  };
}

// One shared silhouette definition drives CSS clipping and the 3D screen preview.
export function shapePoints(shape){
  if(shape==='rectangle')return[[0,0],[1,0],[1,1],[0,1]];
  if(shape==='rounded'){
    const points=[],r=.025;
    for(const [x,y,angle] of [[1-r,r,-Math.PI/2],[1-r,1-r,0],[r,1-r,Math.PI/2],[r,r,Math.PI]])for(let i=0;i<=12;i++){const a=angle+i*Math.PI/24;points.push([x+r*Math.cos(a),y+r*Math.sin(a)]);}
    return points;
  }
  if(shape==='paper')return[[.025,.02],[.29,0],[.54,.018],[.81,.003],[.98,.035],[1,.30],[.985,.62],[1,.96],[.73,.985],[.47,.971],[.20,1],[.012,.967],[0,.68],[.016,.38]];
  const points=[];
  if(shape==='arch'){
    points.push([.025,.94],[.025,.40]);
    for(let i=0;i<=36;i++){const t=Math.PI+i*Math.PI/36;points.push([.5+.475*Math.cos(t),.40+.39*Math.sin(t)]);}
    points.push([.975,.94],[.79,.98],[.53,.96],[.24,.995]);return points;
  }
  for(let i=0;i<80;i++){
    const t=i*Math.PI*2/80;
    const rx=shape==='oval'?.49:.47+.025*Math.sin(3*t+.8);
    const ry=shape==='oval'?.49:.47+.025*Math.cos(2*t-.5);
    points.push([.5+rx*Math.cos(t),.5+ry*Math.sin(t)]);
  }
  return points;
}
export function shapeClip(shape){return`polygon(${shapePoints(shape).map(([x,y])=>`${x*100}% ${y*100}%`).join(',')})`;}
export function traceShape(ctx,shape,w,h){const points=shapePoints(shape);ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x*w,y*h):ctx.moveTo(x*w,y*h));ctx.closePath();}

// Deliberately staggered, differently sized compositions; never aligned rows.
export function composeImages(items,{label=false,preset='collage'}={}){
  if(!items.length)return;
  const top=label ? .20 : .075;
  if(preset==='single'||items.length===1){
    items.forEach((item,i)=>Object.assign(item,{rect:[.105,top,.79,label ? .72 : .85],rotation:i%2?1.5:-1.5,shape:appearanceOf(item,i).shape,accent:accents[i%4],reveal:preset==='single'?i:0}));return;
  }
  if(preset==='pair'||items.length===2){
    items.forEach((item,i)=>Object.assign(item,{rect:i%2?[.535,top+.13,.415,.64]:[.04,top,.465,.74],rotation:i%2?2.5:-2,shape:appearanceOf(item,i).shape,accent:accents[i%4],reveal:0}));return;
  }
  const loose=[
    [.035,.22,.30,.43], [.34,.11,.27,.36], [.66,.19,.29,.40],
    [.085,.64,.26,.30], [.385,.54,.30,.40], [.725,.63,.23,.29],
  ];
  items.forEach((item,i)=>{const rect=[...loose[i%loose.length]];if(!label)rect[1]-=.045;if(i>=6){rect[0]=Math.max(.02,rect[0]-.025);rect[1]=Math.min(.68,rect[1]+.025);}
    Object.assign(item,{rect,rotation:tilts[i%tilts.length],shape:appearanceOf(item,i).shape,accent:accents[i%4],reveal:0});});
}

export function drawPhoto(ctx,image,item,index,stageWidth,stageHeight){
  const look=appearanceOf(item,index),[rx,ry,rw,rh]=item.rect,[x,y,w,h]=[rx*stageWidth,ry*stageHeight,rw*stageWidth,rh*stageHeight];
  ctx.save();ctx.translate(x+w/2,y+h/2);ctx.rotate(look.rotation*Math.PI/180);ctx.translate(-w/2,-h/2);
  ctx.save();ctx.shadowColor='rgba(20,29,36,.13)';ctx.shadowBlur=18;ctx.shadowOffsetY=8;ctx.fillStyle=SCIENCE.white;traceShape(ctx,look.shape,w,h);ctx.fill();ctx.restore();
  ctx.save();ctx.translate(3,4);ctx.fillStyle=SCIENCE[look.accent];traceShape(ctx,look.shape,w,h);ctx.fill();ctx.restore();
  traceShape(ctx,look.shape,w,h);ctx.clip();ctx.fillStyle=SCIENCE.white;ctx.fillRect(0,0,w,h);
  const crop=item.crop||[0,0,1,1],sx=crop[0]*image.width,sy=crop[1]*image.height,sw=crop[2]*image.width,sh=crop[3]*image.height;
  const scale=item.fit==='cover'?Math.max(w/sw,h/sh):Math.min(w/sw,h/sh),dw=sw*scale,dh=sh*scale;
  const fx=item.fit==='cover'?(item.focal?.[0]??.5):.5,fy=item.fit==='cover'?(item.focal?.[1]??.5):.5;
  ctx.drawImage(image,sx,sy,sw,sh,(w-dw)*fx,(h-dh)*fy,dw,dh);ctx.restore();
}
