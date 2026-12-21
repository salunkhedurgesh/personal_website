import { CAMPS, campName, addBundledAssets, createDefaultProject, upgradeAppearance, fragmentCount, VERSE, MEANING } from './config.js';
import { SCIENCE, appearanceOf, shapeClip, drawPhoto } from './visuals.js';
import { isText, drawTextBox } from './elements.js';
import { readProject, saveProject, validateProject } from './store.js';

const stage=document.getElementById('stage'),screen=document.getElementById('screen');
const readOnly=document.documentElement.hasAttribute('data-presentation-readonly');
const projectSource=document.documentElement.dataset.projectSrc;
let project=readOnly?null:createDefaultProject(),index=0,reveal=0,editing=false,flat=new URLSearchParams(location.search).get('flat')==='1';
let expedition=null,transitioning=false,queued=0,transitionToken=0,previewToken=0,overviewReturn=null,saveTimer,toastTimer,controlsTimer;
let editor={selection:()=>null},folderLibrary=null;
const imageCache=new Map();
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
function toast(message){const node=document.getElementById('toast');node.textContent=message;node.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.classList.remove('visible'),4500);}
const step=()=>project?.steps[index];

function assetById(id){return project.assets.find(asset=>asset.id===id);}
function setSaved(){if(readOnly)return;clearTimeout(saveTimer);saveTimer=setTimeout(async()=>{try{await saveProject(project);editor.saved(true);}catch(error){editor.saved(false);toast('Browser storage is unavailable. Use Export project to save your edits.');}},250);}
function changed(activeId){
  const found=project.steps.findIndex(s=>s.id===activeId);index=found>=0?found:Math.min(index,project.steps.length-1);
  reveal=Math.min(reveal,fragmentCount(step()));
  setSaved();renderScreen();updateCampNames();updateDots();updateHash();updatePreview();
}
function replaceProject(next){
  const old=step()?.id;project=addBundledAssets(upgradeAppearance(validateProject(next)));imageCache.clear();
  index=Math.max(0,project.steps.findIndex(s=>s.id===old));reveal=0;setSaved();
  goIndex(index,{instant:true});editor.onNavigate();if(editing)folderLibrary.refresh();
}
function updateHash(){const hash=`screen=${encodeURIComponent(step().id)}&reveal=${reveal}`;if(location.hash.slice(1)!==hash)history.replaceState(null,'','#'+hash);}
function hashState(){const values=new URLSearchParams(location.hash.slice(1));return{id:values.get('screen'),reveal:Math.max(0,Number(values.get('reveal'))||0)};}
function updateCampNames(){expedition?.setCampLabels(project.campLabels||{});}
function updateDots(){
  const host=document.getElementById('route-dots');host.replaceChildren();const active=CAMPS.findIndex(c=>c.id===(step().effect==='overview'&&expedition?expedition.state.currentCamp:step().campId));
  for(const [i,camp] of CAMPS.entries()){
    const button=el('button',`${i===active?'current ':''}${i<active?'visited':''}`);button.title=campName(camp.id,project)||'Trailhead';button.dataset.camp=camp.id;button.setAttribute('aria-label',`Jump to ${campName(camp.id,project)||'Trailhead'}`);button.onclick=()=>goCamp(camp.id);host.append(button);
  }
}
function cropSVG(asset,item){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),image=document.createElementNS(ns,'image');
  const crop=item.crop,w=asset.width,h=asset.height;
  svg.setAttribute('viewBox',`${crop[0]*w} ${crop[1]*h} ${crop[2]*w} ${crop[3]*h}`);
  svg.setAttribute('preserveAspectRatio',`xMidYMid ${item.fit==='cover'?'slice':'meet'}`);svg.setAttribute('role','img');svg.setAttribute('aria-label',asset.name);
  image.setAttribute('href',asset.src);image.setAttribute('width',w);image.setAttribute('height',h);image.setAttribute('preserveAspectRatio','none');svg.append(image);return svg;
}
function renderScreen(){
  const current=step();screen.replaceChildren();screen.dataset.step=current.id;
  if(current.kind!=='screen')return;
  if(current.label&&!current.special)screen.append(el('h1','screen-label',current.label));
  if(current.special){
    const content=el('div','special-content');
    if(current.special==='name'){const name=el('p','name-text','स्थितप्रज्ञ');name.lang='sa';content.append(name,el('div','name-rule'));}
    if(current.special==='verse'){
      VERSE.forEach(line=>{const p=el('p','verse-text',line);p.lang='sa';content.append(p);});
      content.append(el('span','verse-reference','भगवद्गीता २.५५'));
      const meaning=el('p','verse-meaning'+(reveal>=1||editing?' revealed':''),MEANING);content.append(meaning);
    }
    if(current.special==='milestone'){
      const mark=document.createElementNS('http://www.w3.org/2000/svg','svg');mark.setAttribute('viewBox','0 0 64 64');mark.classList.add('milestone-mark');mark.innerHTML='<path d="M7 54 32 10l25 44Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="m23 26 9 7 7-8" fill="none" stroke="currentColor" stroke-width="2"/>';
      content.append(mark,el('h1','milestone-title',current.label),el('p','milestone-subtitle',current.sublabel));
    }
    screen.append(content);
  }
  for(const [itemIndex,item] of current.items.entries()){
    if(isText(item)){
      const frame=el('div','slide-element text-item'+(item.reveal?' is-fragment':'')+((reveal>=(item.reveal||0)||editing)?' revealed':'')+(editor.selection()===item.id&&editing?' selected':''));frame.dataset.item=item.id;
      Object.assign(frame.style,{left:item.rect[0]*100+'%',top:item.rect[1]*100+'%',width:item.rect[2]*100+'%',height:item.rect[3]*100+'%',rotate:(item.rotation||0)+'deg',fontSize:(item.fontSize||64)/16+'cqw',color:SCIENCE[item.color||'ink'],textAlign:item.align||'left'});
      const content=el('div','text-content',item.text);frame.append(content);content.dataset.placeholder='Type your text…';
      if(editing&&editor.selection()===item.id)frame.append(el('span','resize-handle'),el('span','rotate-handle'),el('span','image-tag','Text box'));
      screen.append(frame);continue;
    }
    const asset=assetById(item.assetId);if(!asset)continue;
    const look=appearanceOf(item,itemIndex);
    const frame=el('figure','slide-element image-item'+(item.reveal?' is-fragment':'')+((reveal>=(item.reveal||0)||editing)?' revealed':'')+(editor.selection()===item.id&&editing?' selected':''));frame.dataset.item=item.id;
    Object.assign(frame.style,{left:item.rect[0]*100+'%',top:item.rect[1]*100+'%',width:item.rect[2]*100+'%',height:item.rect[3]*100+'%'});
    frame.style.rotate=look.rotation+'deg';frame.style.setProperty('--image-mask',shapeClip(look.shape));frame.style.setProperty('--accent',SCIENCE[look.accent]);
    const mat=el('div','image-mat');
    if(item.crop&&asset.width&&asset.height)mat.append(cropSVG(asset,item));
    else{const img=el('img');img.src=asset.src;img.alt=asset.name;img.draggable=false;img.decoding='async';img.style.objectFit=item.fit||'contain';img.style.objectPosition=`${(item.focal?.[0]??.5)*100}% ${(item.focal?.[1]??.5)*100}%`;mat.append(img);}
    frame.append(mat);
    if(editing&&editor.selection()===item.id){frame.append(el('span','resize-handle'),el('span','rotate-handle'),el('span','image-tag',asset.name));}
    if(!editing){frame.tabIndex=0;frame.setAttribute('role','button');frame.setAttribute('aria-label',`Magnify ${asset.name}`);frame.onclick=()=>magnify(item);frame.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();magnify(item);}};}
    screen.append(frame);
  }
  if(editing&&!current.items.length&&!current.special)screen.append(el('div','empty-screen','Add an image or a text box'));
}
function magnify(item){
  const dialog=document.getElementById('magnifier'),host=document.getElementById('magnified-content'),asset=assetById(item.assetId);host.replaceChildren();host.classList.remove('zoomed');
  if(item.crop&&asset.width)host.append(cropSVG(asset,{...item,fit:'contain'}));else{const img=el('img');img.src=asset.src;img.alt=asset.name;host.append(img);}
  dialog.showModal();
}
document.getElementById('close-magnifier').onclick=()=>document.getElementById('magnifier').close();
document.getElementById('magnified-content').onclick=event=>{
  const host=event.currentTarget;host.classList.toggle('zoomed');if(host.classList.contains('zoomed')){const bounds=host.getBoundingClientRect();requestAnimationFrame(()=>{host.scrollLeft=(event.clientX-bounds.left)/bounds.width*host.scrollWidth-bounds.width/2;host.scrollTop=(event.clientY-bounds.top)/bounds.height*host.scrollHeight-bounds.height/2;});}
};

function loadImage(asset){
  let promise=imageCache.get(asset.id);if(!promise){promise=new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error(`Unable to load ${asset.name}`));img.src=asset.src;});imageCache.set(asset.id,promise);}return promise;
}
async function updatePreview(){
  if(!expedition||flat||step().kind!=='screen')return;
  const current=structuredClone(step()),token=++previewToken,canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;
  const ctx=canvas.getContext('2d');ctx.fillStyle=SCIENCE.white;ctx.fillRect(0,0,1280,720);
  const images=await Promise.allSettled(current.items.map(async item=>isText(item)?{item}:{item,image:await loadImage(assetById(item.assetId))}));
  if(token!==previewToken)return;
  await document.fonts.load('700 40px Manrope');
  if(current.items.some(item=>isText(item)&&/[\u0900-\u097f]/u.test(item.text)))await document.fonts.load('700 40px Devanagari');
  ctx.fillStyle=SCIENCE.ink;ctx.textAlign='center';
  if(current.label&&!current.special){ctx.textAlign='left';ctx.font='700 54px Manrope';ctx.fillText(current.label,13,58);ctx.fillStyle=SCIENCE.frost;ctx.fillRect(13,78,45,2);ctx.textAlign='center';}
  if(current.special==='name'){await document.fonts.load('700 150px Devanagari');ctx.font='700 150px Devanagari';ctx.fillStyle=SCIENCE.ink;ctx.fillText('स्थितप्रज्ञ',640,415);ctx.fillStyle=SCIENCE.gray;ctx.fillRect(590,455,100,3);}
  if(current.special==='verse'){
    await document.fonts.load('700 52px Devanagari');ctx.fillStyle=SCIENCE.ink;ctx.font='700 52px Devanagari';VERSE.forEach((line,i)=>ctx.fillText(line,640,180+i*90));ctx.font='700 22px Devanagari';ctx.fillStyle=SCIENCE.yellow;ctx.fillText('भगवद्गीता २.५५',640,420);
    if(reveal>=1){ctx.fillStyle=SCIENCE.ink;ctx.font='600 34px Manrope';wrapText(ctx,MEANING,640,510,1070,47);}
  }
  if(current.special==='milestone'){ctx.fillStyle=SCIENCE.ink;ctx.font='700 140px Manrope';ctx.fillText(current.label,640,360);ctx.font='700 44px Manrope';ctx.fillStyle=SCIENCE.green;ctx.fillText(current.sublabel,640,445);}
  for(const [itemIndex,result] of images.entries()){
    if(result.status!=='fulfilled')continue;const {item,image}=result.value;if((item.reveal||0)>reveal&&!editing)continue;
    if(isText(item))drawTextBox(ctx,item,1280,720);else drawPhoto(ctx,image,item,itemIndex,1280,720);
  }
  if(token===previewToken)expedition.preview(canvas);
}
function wrapText(ctx,text,x,y,max,line){const words=text.split(' ');let row='';for(const word of words){if(ctx.measureText(row+word).width>max){ctx.fillText(row.trim(),x,y);y+=line;row='';}row+=word+' ';}ctx.fillText(row.trim(),x,y);}
function preloadUpcoming(){
  for(const next of project.steps.slice(index,index+4))for(const item of next.items){const asset=assetById(item.assetId);if(asset)loadImage(asset).catch(()=>{});}
}
function finishTransition(token){
  if(token!==transitionToken)return;
  transitioning=false;document.body.classList.toggle('docked',step().kind==='screen');
  if(queued){const direction=queued;queued=0;next(direction);}
}
function goIndex(nextIndex,{instant=false,fragment=0,initial=false}={}){
  queued=0;
  const previous=step();index=Math.max(0,Math.min(project.steps.length-1,nextIndex));reveal=Math.min(fragment,fragmentCount(step()));
  const token=++transitionToken;++previewToken;
  const sameCamp=previous?.campId===step().campId&&previous.kind==='screen'&&step().kind==='screen';
  renderScreen();updateCampNames();updateDots();updateHash();preloadUpcoming();
  document.body.classList.toggle('scene-close',step().kind==='scene'&&step().effect!=='overview');
  document.body.classList.toggle('flat-mode',flat);
  document.getElementById('fallback-mountain').hidden=!flat;
  if(flat||!expedition){transitioning=false;document.body.classList.toggle('docked',step().kind==='screen');}
  else if(sameCamp||editing||instant){transitioning=false;expedition.show(step(),{instant:true});document.body.classList.toggle('docked',step().kind==='screen');}
  else if(initial&&step().effect==='overview'){transitioning=false;document.body.classList.remove('docked');}
  else{document.body.classList.remove('docked');transitioning=true;expedition.show(step(),{onDone:()=>finishTransition(token)});}
  updatePreview();if(editing)editor.onNavigate();
}
function goId(id,options={}){if(!project)return;const i=project.steps.findIndex(s=>s.id===id);if(i>=0)goIndex(i,options);}
function goCamp(id){if(!project)return;const preferred=id==='summit'&&!flat?project.steps.findIndex(s=>s.campId===id&&s.effect==='flag'&&!s.hidden):-1;const i=preferred>=0?preferred:project.steps.findIndex(s=>s.campId===id&&s.kind==='screen'&&!s.hidden);if(i>=0){overviewReturn=null;goIndex(i,{instant:true});}else toast(readOnly?'This camp has no visible screens.':'This camp has no visible screens. Add one in the editor.');}
function next(direction){
  if(editing||!project)return;
  if(transitioning){queued=direction;return;}
  if(direction>0&&reveal<fragmentCount(step())){reveal++;renderScreen();updateHash();updatePreview();return;}
  if(direction<0&&reveal>0){reveal--;renderScreen();updateHash();updatePreview();return;}
  let target=index+direction;
  while(target>=0&&target<project.steps.length&&(project.steps[target].hidden||(flat&&project.steps[target].kind==='scene')))target+=direction;
  if(target<0||target>=project.steps.length)return;
  overviewReturn=null;goIndex(target,{fragment:direction<0?fragmentCount(project.steps[target]):0});
}
function toggleOverview(){
  if(editing)return;
  if(overviewReturn){const back=overviewReturn;overviewReturn=null;goIndex(back.index,{fragment:back.reveal});}
  else{overviewReturn={index,reveal};const overview=project.steps.findIndex(s=>s.effect==='overview');if(overview>=0)goIndex(overview);}
}
function setEditing(value){
  if(readOnly)return;
  editing=value;queued=0;transitioning=false;++transitionToken;document.body.classList.toggle('editing',editing);
  if(editing){if(step().kind!=='screen'){const target=project.steps.findIndex(s=>s.campId===step().campId&&s.kind==='screen');goIndex(target>=0?target:project.steps.findIndex(s=>s.kind==='screen'),{instant:true});}editor.open();goIndex(index,{instant:true,fragment:fragmentCount(step())});folderLibrary.start();}
  else{folderLibrary.stop();editor.close();goIndex(index,{instant:true,fragment:0});}
  showControls();
}
async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{toast('Fullscreen is unavailable in this window.');}}
function toggleFlat(force){
  flat=typeof force==='boolean'?force:!flat;queued=0;expedition?.setFlat(flat);
  if(flat&&step().kind!=='screen'){const target=project.steps.findIndex((s,i)=>i>=index&&s.kind==='screen'&&!s.hidden);goIndex(target>=0?target:project.steps.findIndex(s=>s.kind==='screen'&&!s.hidden),{instant:true});}else goIndex(index,{instant:true});
  document.querySelector('[data-command="flat"]').classList.toggle('active',flat);
}
const commands={previous:()=>next(-1),next:()=>next(1),overview:toggleOverview,'reset-view':()=>expedition?.resetView(),editor:()=>setEditing(!editing),flat:()=>toggleFlat(),fullscreen};
document.getElementById('controls').addEventListener('click',event=>{const command=event.target.closest('[data-command]')?.dataset.command;if(command)commands[command]?.();});
function showControls(){document.body.classList.add('controls-visible');clearTimeout(controlsTimer);controlsTimer=setTimeout(()=>{if(!editing)document.body.classList.remove('controls-visible');},2500);}
document.addEventListener('pointermove',showControls,{passive:true});
document.addEventListener('keydown',event=>{
  if(!project)return;
  if(document.getElementById('magnifier').open)return;
  const isInput=event.target.closest('input,select,textarea,[contenteditable="true"]');
  if(isInput||event.metaKey||event.ctrlKey||event.altKey)return;
  if(event.repeat)return;
  const key=event.key.toLowerCase();
  if(key==='e'){event.preventDefault();setEditing(!editing);return;}
  if(key==='escape'&&editing){event.preventDefault();setEditing(false);return;}
  if(key==='f'){event.preventDefault();fullscreen();return;}
  if(editing)return;
  if(event.target.closest('button')&&[' ','enter'].includes(key))return;
  if(['arrowright','pagedown',' '].includes(key)){event.preventDefault();next(1);}
  if(['arrowleft','pageup'].includes(key)){event.preventDefault();next(-1);}
  if(key==='o'){event.preventDefault();toggleOverview();}
  if(key==='r'){event.preventDefault();expedition?.resetView();}
  if(key==='home'){event.preventDefault();goIndex(flat?project.steps.findIndex(s=>s.kind==='screen'&&!s.hidden):0);}
  if(key==='end'){event.preventDefault();goIndex(flat?project.steps.findLastIndex(s=>s.kind==='screen'&&!s.hidden):project.steps.length-1);}
});
window.addEventListener('hashchange',()=>{const state=hashState();goId(state.id,{instant:true,fragment:state.reveal});});

async function init(){
  if(readOnly){
    document.querySelector('[data-command="editor"]')?.remove();
    document.getElementById('editor')?.remove();
    document.getElementById('editor-guides')?.remove();
    document.getElementById('controls').inert=true;
    try{
      if(!projectSource)throw Error('Missing presentation project.');
      const response=await fetch(projectSource,{cache:'no-store'});
      if(!response.ok)throw Error(`Project request failed (${response.status}).`);
      project=validateProject(await response.json());
    }catch(error){
      console.error('Unable to load the saved presentation.',error);
      document.body.classList.add('docked');
      const message=el('div','special-content');
      message.append(el('h1',null,'Presentation could not be loaded'),el('p',null,'Check that project.json was uploaded with the website, then reload.'));
      screen.replaceChildren(message);document.getElementById('controls').hidden=true;return;
    }
    document.getElementById('controls').inert=false;
  }else{
    const [{createEditor},{createFolderLibrary,hasFolderImage}]=await Promise.all([import('./editor.js'),import('./library.js')]);
    editor=createEditor({getProject:()=>project,getCampName:id=>campName(id,project),getStep:step,getIndex:()=>index,go:id=>goId(id,{instant:true}),changed,replaceProject,renderScreen,toast,setEditing,refreshLibrary:()=>folderLibrary.refresh()});
    folderLibrary=createFolderLibrary({getProject:()=>project,onAssetsAdded:assets=>{const added=assets.filter(asset=>!hasFolderImage(project,asset.folderFile));if(added.length){project.assets.push(...added);setSaved();editor.refreshLibrary();}},onStatus:status=>editor.libraryStatus(status)});
    try{const saved=await readProject();if(saved){const upgrade=!(saved.appearanceVersion>=3)||!(saved.paperAssetsVersion>=2);project=addBundledAssets(upgradeAppearance(validateProject(saved)));if(upgrade)setSaved();}}catch{editor.saved(false);}
  }
  const state=hashState();index=Math.max(0,project.steps.findIndex(s=>s.id===state.id));reveal=Math.min(state.reveal,fragmentCount(step()));
  if(flat&&step().kind!=='screen')toggleFlat(true);else goIndex(index,{instant:true,fragment:reveal});
  showControls();
  try{
    const {createExpedition}=await import('./scene.js');
    expedition=createExpedition(document.getElementById('landscape'),{onCamp:goCamp,onContextLost:()=>{toggleFlat(true);toast('Graphics unavailable. The 2D presentation is ready.');}});
    expedition.setCampLabels(project.campLabels||{});
    expedition.setFlat(flat);
    if(step().effect!=='overview'||flat)goIndex(index,{instant:true,fragment:reveal});else{updateDots();expedition.request();}
  }catch(error){console.warn('3D unavailable; using 2D presentation.',error);toggleFlat(true);}
  document.fonts.load('700 32px Devanagari').catch(()=>{});
  document.fonts.load('700 44px Manrope').catch(()=>{});
}
init();

// Small read-only diagnostics for browser QA and local troubleshooting.
window.presentation={get state(){return{index,reveal,editing,flat,readOnly,transitioning,stepId:step()?.id,campId:step()?.campId,screenCount:project?.steps.filter(s=>s.kind==='screen').length||0,graphics:expedition?.state||null};}};
