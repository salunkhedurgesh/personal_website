// Edit these defaults directly, or press E in the presentation to use the editor.
// Rectangles use fractions of a 16:9 screen: [left, top, width, height].
// `fit: 'contain'` preserves the entire image; 'cover' crops to the rectangle.
// `focal: [0.5, 0.5]` selects the centre of a cover crop.
import { SCIENCE, composeImages } from './visuals.js';
export const CAMPS = [
  { id: 'trailhead', label: '', x: -18, z: 19, color: SCIENCE.ink },
  { id: 'base', label: 'Base camp', x: -16, z: 11, color: SCIENCE.ink },
  { id: 'ral', label: 'Language', x: -10, z: 10, color: SCIENCE.ink },
  { id: 'tro', label: 'Demo', x: 2, z: 10, color: SCIENCE.ink },
  { id: 'science', label: 'Kinematics', x: 8, z: 4, color: SCIENCE.ink },
  { id: 'lasa', label: 'LASA', x: 3, z: 0, color: SCIENCE.ink },
  { id: 'summit', label: 'Summit', x: -2, z: -5, color: SCIENCE.ink },
];
export function campName(id,project){return project?.campLabels?.[id]??CAMPS.find(camp=>camp.id===id)?.label??id;}
export const EXPEDITION_STYLE=Object.freeze({tent:'#B9956B',campFlag:'#F3CC42',summitFlag:'#329C64',epfl:'#FF0000'});
export const SUMMIT_MESSAGES=[
  'Best TA award',
  'Nomination\nABB best thesis award',
  'Nomination\nEPFL best thesis award',
  'Media recognition for making robots conscious',
  'Reviewer comment\n"...the paper is a fresh breath of air"',
  'Rapporteur says\n"...the thesis is amazing, both in content and volume"',
];

export const VERSE = [
  'श्रीभगवानुवाच ।',
  'प्रजहाति यदा कामान्सर्वान्पार्थ मनोगतान् ।',
  'आत्मन्येवात्मना तुष्टः स्थितप्रज्ञस्तदोच्यते ॥ ५५ ॥',
];
export const MEANING = 'When one gives up all desires arising in the mind and finds contentment in the Self alone, one is called Sthithpragya.';

const names = ['aude','board1','contacct_help','contact1','durgesh_casual1','durgesh_casual2','durgesh_casual3','durgesh_casual4','fundamental_group','lasa1','lasa2','lasa3','planning2','science_planning','shapes1','shapes2','shapes3','sweets','vibes1','vibes2'];
const originalExtensions={contacct_help:'.png',contact1:'.png',durgesh_casual2:'.jpeg',shapes3:'.png'};
const assets = names.map(id => ({ id, name: id,originalName:id+(originalExtensions[id]||'.jpg'), src: `assets/photos/${id}.webp` }));
assets.push(
  {id:'sthith_ideas',name:'sthith_ideas.png',originalName:'sthith_ideas.png',src:'assets/photos/sthith_ideas.webp',width:658,height:596},
  {id:'epfl_doctorat',name:'epfl_doctorat.jpeg',originalName:'epfl_doctorat.jpeg',src:'assets/photos/epfl_doctorat.webp',width:479,height:640},
);
assets.push({ id: 'ral-figure11', name: 'RA-L · Figure 11 · real robot', src: 'assets/papers/ral-figure11.webp', width: 5990, height: 802, source: 'https://arxiv.org/html/2404.13191v3#S4.F11' });
assets.push({id:'ral-framework',name:'RA-L · Figure 1 · Action Contextualization framework',src:'assets/papers/ral-framework.webp',width:4560,height:1155,source:'https://arxiv.org/html/2404.13191v3#S3.F1',paper:'Action Contextualization: Adaptive Task Planning and Action Tuning Using Large Language Models',doi:'10.1109/LRA.2024.3460408',year:2024});
const item = (assetId, rect = [.025,.035,.95,.93], extra = {}) => ({ id: `image-${assetId}`, assetId, rect, fit: 'contain', focal: [.5,.5], reveal: 0, ...extra });
const single = (id, campId, assetId, label = '') => ({ id, campId, kind: 'screen', label, items: [item(assetId, label ? [.025,.12,.95,.85] : undefined)] });
const scene = (id, campId, effect) => ({ id, campId, kind: 'scene', effect, items: [] });
const steps = [
  scene('opening','trailhead','overview'),
  single('friendship-1','trailhead','durgesh_casual1'),
  { id:'friendship-2',campId:'trailhead',kind:'screen',label:'',items:[item('durgesh_casual2',[.02,.04,.47,.92]),item('durgesh_casual3',[.51,.04,.47,.92])] },
  single('friendship-3','trailhead','durgesh_casual4'),
  { id:'first-contact',campId:'trailhead',kind:'screen',label:'',items:[item('contact1',[.055,.08,.43,.84]),item('contacct_help',[.52,.08,.43,.84],{reveal:1})] },
  { id:'the-name',campId:'trailhead',kind:'screen',special:'name',label:'',items:[] },
  { id:'the-verse',campId:'trailhead',kind:'screen',special:'verse',label:'',items:[],fragments:1 },
  scene('moon','trailhead','moon'),
  { id:'candidacy',campId:'base',kind:'screen',special:'milestone',label:'Base camp',sublabel:'Candidacy',items:[] },
  scene('weather','base','storm'),
  { id:'first-paper',campId:'ral',kind:'screen',label:'1st paper · RA-L · LLM',items:Array.from({length:6},(_,i)=>item('ral-figure11',[.025+(i%3)*.325,.105+Math.floor(i/3)*.445,.30,.429],{id:`ral-panel-${i}`,crop:[i/6,0,1/6,1]})) },
  single('tro-paper','tro','fundamental_group','T-RO'),
  single('science-planning-1','science','planning2','Science Robotics'),
  single('science-planning-2','science','science_planning'),
  single('science-shapes-1','science','shapes1'),
  single('science-shapes-2','science','shapes2'),
  single('science-shapes-3','science','shapes3'),
  { id:'lab-vibes',campId:'lasa',kind:'screen',label:'LASA',items:[item('vibes1',[.02,.12,.32,.85]),item('vibes2',[.36,.12,.62,.85])] },
  single('lab-sweets','lasa','sweets'),
  single('lab-1','lasa','lasa1'),
  single('lab-2','lasa','lasa2'),
  single('lab-3','lasa','lasa3'),
  scene('plant-the-flag','summit','flag'),
  { id:'at-the-top',campId:'summit',kind:'screen',label:'Summit',items:[item('aude',[.02,.12,.58,.85]),item('durgesh_casual3',[.62,.12,.36,.85])] },
  scene('next-summits','summit','outro'),
];

// Keep the original placements solely to recognize untouched old defaults.
// Saved custom positions and image choices are never reset by the new style.
const legacySteps=structuredClone(steps);
// Version 2's exact defaults let the new styling recognize unsaved layouts.
// User edits to an image, or to a custom slide, always take precedence.
const oldTilts=[-5,6,-4,5,-6,4],oldAccents=['yellow','blue','green','purple'];
function previousCompose(items,label){
  const top=label?.16:.09;
  items.forEach((item,i)=>{
    const shape=/contact|planning|board|shapes/.test(item.assetId)?'paper':i%3===1?'arch':'organic';
    const rect=items.length===1?[.12,top,.76,label?.72:.80]:items.length===2?(i%2?[.48,top+.09,.46,.64]:[.035,top,.53,.72]):[[.035,.22,.30,.43],[.34,.11,.27,.36],[.66,.19,.29,.40],[.085,.64,.26,.30],[.385,.54,.30,.40],[.725,.63,.23,.29]][i%6].map((v,j)=>j===1&&!label?v-.045:v);
    Object.assign(item,{rect,rotation:items.length===1?-4:items.length===2?(i%2?6:-5):oldTilts[i%6],shape,accent:oldAccents[i%4]});
  });
}
const previousSteps=structuredClone(steps);
for(const step of previousSteps)previousCompose(step.items,!!step.label);
Object.assign(previousSteps.find(s=>s.id==='lab-vibes').items[0],{rect:[.07,.17,.34,.74],rotation:-7,shape:'arch'});
Object.assign(previousSteps.find(s=>s.id==='lab-vibes').items[1],{rect:[.40,.27,.55,.60],rotation:5,shape:'organic'});
for(const step of steps){
  const reveals=step.items.map(item=>item.reveal);
  composeImages(step.items,{label:!!step.label});
  step.items.forEach((item,i)=>item.reveal=reveals[i]);
}
const vibes=steps.find(step=>step.id==='lab-vibes');
// Frame the original aspect ratios rather than clipping faces or adding empty mats.
const ratios={durgesh_casual1:4/3,durgesh_casual2:16/9,durgesh_casual3:4/3,durgesh_casual4:16/9,fundamental_group:16/9,planning2:2560/1154,science_planning:16/9,shapes1:16/9,shapes2:16/9,shapes3:1,sweets:.75,lasa1:4/3,lasa2:4/3,lasa3:2560/1476};
for(const step of steps)if(step.items.length===1){const image=step.items[0],ratio=ratios[image.assetId]||16/9,maxH=step.label?.72:.86,w=Math.min(.88,maxH*ratio/(16/9)),h=w*(16/9)/ratio;Object.assign(image,{rect:[(.98-w)/2,(step.label?.20:.055)+(maxH-h)/2,w,h],rotation:/planning|shapes|fundamental/.test(image.assetId)?0:-1.3,shape:'rounded',accent:'frost'});}
const pair=steps.find(s=>s.id==='friendship-2');Object.assign(pair.items[0],{rect:[.025,.10,.51,.51]});Object.assign(pair.items[1],{rect:[.55,.36,.405,.54]});
const contact=steps.find(s=>s.id==='first-contact');Object.assign(contact.items[0],{rect:[.055,.13,.48,.606],rotation:-1,shape:'rectangle'});Object.assign(contact.items[1],{rect:[.55,.54,.43,.201],rotation:1.5,shape:'rectangle'});
Object.assign(vibes.items[0],{rect:[.075,.20,.228,.72],rotation:-2,shape:'arch'});
Object.assign(vibes.items[1],{rect:[.36,.32,.60,.60],rotation:1.5,shape:'rounded'});
const summit=steps.find(s=>s.id==='at-the-top');Object.assign(summit.items[0],{rect:[.025,.20,.56,.56],shape:'rounded'});Object.assign(summit.items[1],{rect:[.64,.40,.32,.427],shape:'rounded'});
for(const [i,panel] of steps.find(s=>s.id==='first-paper').items.entries())Object.assign(panel,{rect:[[.025,.22,.30,.30],[.35,.17,.29,.29],[.67,.24,.30,.30],[.045,.64,.28,.28],[.365,.58,.30,.30],[.71,.66,.26,.26]][i],shape:'rounded',rotation:[-1.5,1,-1,1.5,-1,2][i],accent:'frost'});
const frameworkSlide={id:'ral-framework-slide',campId:'ral',kind:'screen',label:'RA-L · Action contextualization',items:[item('ral-framework',[.015,.19,.97,.76],{id:'ral-framework-main',rotation:0,shape:'rectangle',accent:'frost'})]};
steps.splice(steps.findIndex(s=>s.id==='first-paper')+1,0,frameworkSlide);

export function createDefaultProject() { return structuredClone({ version: 1, appearanceVersion:3,paperAssetsVersion:2, assets, steps }); }
export function addBundledAssets(project){
  for(const asset of assets){const saved=project.assets.find(saved=>saved.id===asset.id);if(!saved)project.assets.push(structuredClone(asset));else if(asset.originalName&&saved.src===asset.src&&!saved.originalName)saved.originalName=asset.originalName;}
  if(!(project.paperAssetsVersion>=2)){
    const at=project.steps.findIndex(step=>step.id==='first-paper'),ral=project.steps[at];
    if(ral&&ral.items.every(image=>image.assetId==='ral-figure11'||image.id==='ral-framework-main')&&!project.steps.some(step=>step.id===frameworkSlide.id)){
      ral.items=ral.items.filter(image=>image.id!=='ral-framework-main');project.steps.splice(at+1,0,structuredClone(frameworkSlide));
    }
    project.paperAssetsVersion=2;
  }
  return project;
}
export function upgradeAppearance(project){
  if(project.appearanceVersion>=3)return project;
  const sourceSteps=project.appearanceVersion===2?previousSteps:legacySteps;
  for(const current of project.steps){
    const old=sourceSteps.find(step=>step.id===current.id),next=steps.find(step=>step.id===current.id);
    if(!old||!next)continue;
    for(const item of current.items){
      const source=old.items.find(other=>other.id===item.id),styled=next.items.find(other=>other.id===item.id);
      const untouched=source&&styled&&item.rect.every((v,i)=>Math.abs(v-source.rect[i])<.00001)&&(!project.appearanceVersion||['rotation','shape','accent'].every(key=>item[key]===source[key]));
      if(untouched){item.rect=[...styled.rect];for(const key of ['rotation','shape','accent'])if(project.appearanceVersion===2||item[key]===undefined)item[key]=styled[key];}
    }
  }
  project.appearanceVersion=3;return project;
}
export function fragmentCount(step) { return Math.max(step.fragments || 0, ...step.items.map(i=>i.reveal || 0)); }
export const CAMP_ORDER = CAMPS.map(c=>c.id);
