import { SCIENCE, SHAPES } from './visuals.js';
import { isText } from './elements.js';

const DB_NAME = 'sthith-mountain-presentation-v1';
let dbPromise;
function database() {
  return dbPromise ||= new Promise((resolve,reject)=>{
    const request = indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('projects');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
export async function readProject() {
  const db=await database();
  return new Promise((resolve,reject)=>{
    const request=db.transaction('projects').objectStore('projects').get('active');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
export async function saveProject(project) {
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('projects','readwrite');
    tx.objectStore('projects').put(project,'active');
    tx.oncomplete=()=>resolve(); tx.onerror=()=>reject(tx.error); tx.onabort=()=>reject(tx.error);
  });
}
export function validateProject(project) {
  const camps=['trailhead','base','ral','tro','science','lasa','summit'];
  if (!project || project.version!==1 || !Array.isArray(project.assets) || !Array.isArray(project.steps) || !project.steps.length) throw Error('This is not a version 1 presentation project.');
  const ids=new Set(), assetIds=new Set();
  if(project.campLabels!==undefined&&(!project.campLabels||typeof project.campLabels!=='object'||Array.isArray(project.campLabels)||Object.entries(project.campLabels).some(([id,name])=>!camps.includes(id)||typeof name!=='string'||name.length>80)))throw Error('Invalid camp names.');
  for (const asset of project.assets) {
    if (!asset.id || assetIds.has(asset.id) || typeof asset.name!=='string' || typeof asset.src!=='string' || !/^(assets\/|data:image\/(jpeg|png|webp);base64,)/.test(asset.src) || asset.src.includes('..')) throw Error('Invalid or duplicate image in project.');
    assetIds.add(asset.id);
  }
  for (const step of project.steps) {
    if (!step.id || ids.has(step.id) || !camps.includes(step.campId) || !['screen','scene'].includes(step.kind) || !Array.isArray(step.items)) throw Error('Invalid or duplicate screen in project.');
    ids.add(step.id);
    if(step.label!==undefined&&typeof step.label!=='string')throw Error('Invalid milestone label.');
    if(step.fragments!==undefined&&(!Number.isInteger(step.fragments)||step.fragments<0||step.fragments>20))throw Error('Invalid reveal count.');
    if (step.kind==='scene' && !['overview','moon','storm','flag','outro'].includes(step.effect)) throw Error('Unknown scene effect.');
    if (step.special && !['name','verse','milestone'].includes(step.special)) throw Error('Unknown screen type.');
    const itemIds=new Set();
    for (const image of step.items) {
      if(typeof image.id!=='string'||itemIds.has(image.id))throw Error('Invalid or duplicate image placement.');
      itemIds.add(image.id);
      if(image.type!==undefined&&!['image','text'].includes(image.type))throw Error('Unknown slide element.');
      if ((!isText(image)&&!assetIds.has(image.assetId)) || !Array.isArray(image.rect) || image.rect.length!==4 || image.rect.some(n=>!Number.isFinite(n)) || image.rect.some(n=>n<0 || n>1) || image.rect[2]<.015 || image.rect[3]<.015 || image.rect[0]+image.rect[2]>1.001 || image.rect[1]+image.rect[3]>1.001) throw Error('A slide element has an invalid position or missing image.');
      if(isText(image)){
        if(typeof image.text!=='string'||image.text.length>20000)throw Error('Invalid text box content.');
        if(image.fontSize!==undefined&&(!Number.isFinite(image.fontSize)||image.fontSize<16||image.fontSize>240))throw Error('Text size must be between 16 and 240.');
        if(image.align!==undefined&&!['left','center','right'].includes(image.align))throw Error('Unknown text alignment.');
        if(image.color!==undefined&&(!Object.hasOwn(SCIENCE,image.color)||image.color==='white'))throw Error('Unknown text colour.');
      }
      if (image.crop && (image.crop.length!==4 || image.crop.some(n=>!Number.isFinite(n)||n<0||n>1) || !image.crop[2] || !image.crop[3])) throw Error('Invalid figure crop.');
      if (image.focal && (image.focal.length!==2 || image.focal.some(n=>!Number.isFinite(n)||n<0||n>1))) throw Error('Invalid crop focus.');
      if (image.fit && !['contain','cover'].includes(image.fit)) throw Error('Unknown image fit.');
      if (image.reveal && (!Number.isInteger(image.reveal)||image.reveal<0||image.reveal>20)) throw Error('Invalid reveal.');
      if(image.rotation!==undefined&&(!Number.isFinite(image.rotation)||Math.abs(image.rotation)>180))throw Error('Invalid element rotation.');
      if(image.scale!==undefined&&(!Number.isFinite(image.scale)||image.scale<.01||image.scale>100))throw Error('Invalid element scale.');
      if(image.shape!==undefined&&!SHAPES.includes(image.shape))throw Error('Unknown image shape.');
      if(image.accent!==undefined&&(!Object.hasOwn(SCIENCE,image.accent)||image.accent==='white'))throw Error('Unknown image accent.');
    }
  }
  return project;
}
