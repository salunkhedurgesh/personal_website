import { SCIENCE } from './visuals.js';

export const isText=item=>item.type==='text';
export const elementRotation=(item,fallback=0)=>item.rotation??fallback;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// Rectangles already store their displayed size. Scale is an inspector baseline,
// so saved files and older image-only projects use the same coordinates.
export function scaleElement(item,nextScale){
  const previous=item.scale||1,[x,y,w,h]=item.rect,cx=x+w/2,cy=y+h/2;
  let factor=nextScale/previous;
  const maximum=Math.min(2*Math.min(cx,1-cx)/w,2*Math.min(cy,1-cy)/h,isText(item)?240/(item.fontSize||64):100);
  const minimum=Math.max(.02/w,.02/h,isText(item)?16/(item.fontSize||64):.01);
  factor=Math.min(maximum,Math.max(minimum,factor));
  item.rect=[cx-w*factor/2,cy-h*factor/2,w*factor,h*factor].map(v=>Math.max(0,v));
  if(isText(item))item.fontSize=clamp((item.fontSize||64)*factor,16,240);
  item.scale=clamp(previous*factor,.01,100);
}

export function textLines(text,maxWidth,measure){
  const lines=[];
  const segments=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
  for(const paragraph of text.replaceAll('\t','    ').split('\n')){
    if(!paragraph){lines.push('');continue;}
    let line='';
    for(const token of paragraph.split(/(\s+)/u)){
      if(!token)continue;
      if(line&&measure(line+token)>maxWidth){lines.push(line.trimEnd());line='';if(/^\s+$/u.test(token))continue;}
      if(measure(token)>maxWidth){
        const glyphs=segments?[...segments.segment(token)].map(s=>s.segment):[...token];
        for(const glyph of glyphs){if(line&&measure(line+glyph)>maxWidth){lines.push(line);line='';}line+=glyph;}
      }else line+=token;
    }
    lines.push(line);
  }
  return lines;
}

export function drawTextBox(ctx,item,stageWidth,stageHeight){
  if(!item.text)return;
  const [rx,ry,rw,rh]=item.rect,[x,y,w,h]=[rx*stageWidth,ry*stageHeight,rw*stageWidth,rh*stageHeight];
  const size=(item.fontSize||64)*stageWidth/1600,lineHeight=size*1.25;
  ctx.save();ctx.translate(x+w/2,y+h/2);ctx.rotate((item.rotation||0)*Math.PI/180);ctx.translate(-w/2,-h/2);
  ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();ctx.fillStyle=SCIENCE[item.color||'ink'];
  ctx.font=`700 ${size}px Manrope, Devanagari, sans-serif`;ctx.textAlign=item.align||'left';ctx.textBaseline='alphabetic';
  const metrics=ctx.measureText('Mg'),ascent=metrics.fontBoundingBoxAscent??size*.95,descent=metrics.fontBoundingBoxDescent??size*.25;
  const baseline=(lineHeight-ascent-descent)/2+ascent,at=item.align==='center'?w/2:item.align==='right'?w:0;
  textLines(item.text,w,text=>ctx.measureText(text).width).forEach((line,i)=>ctx.fillText(line,at,baseline+i*lineHeight));
  ctx.restore();
}
