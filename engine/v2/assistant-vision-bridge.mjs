/**
 * SOLO Engine V2 — assistant-facing visual bridge.
 * Captures the actual Babylon canvas and exports a geometry/material manifest.
 * This module does not alter the game scene or gameplay state.
 */
import { auditMapGeometry } from './map-geometry-audit.mjs?v=20261201-geometry-gate1';

const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => resolve()));
const finite = value => Number.isFinite(value) ? Number(value.toFixed(4)) : null;
const vector = value => value?.asArray?.().map(finite) ?? null;

function materialInfo(material) {
  if (!material) return null;
  const color = value => value?.asArray?.().map(finite) ?? null;
  return {
    id: material.uniqueId,
    name: material.name,
    type: material.getClassName?.() ?? material.constructor?.name ?? 'Material',
    alpha: finite(material.alpha),
    wireframe: Boolean(material.wireframe),
    diffuseColor: color(material.diffuseColor),
    albedoColor: color(material.albedoColor),
    roughness: finite(material.roughness),
    metallic: finite(material.metallic),
    textures: ['albedoTexture','diffuseTexture','bumpTexture','normalTexture','roughnessTexture','metallicTexture','ambientTexture','reflectionTexture']
      .filter(key => material[key])
      .map(key => ({ slot:key, name:material[key].name ?? null, url:material[key].url ?? null, level:finite(material[key].level) }))
  };
}

function meshInfo(mesh, index) {
  mesh.computeWorldMatrix(true);
  const bounds = mesh.getBoundingInfo?.()?.boundingBox;
  const min = bounds?.minimumWorld, max = bounds?.maximumWorld;
  const geometry = mesh.geometry;
    const indices = mesh.getIndices?.();
  return {
    index, id:mesh.uniqueId, name:mesh.name, className:mesh.getClassName?.(),
    enabled:mesh.isEnabled(), visible:mesh.isVisible, isPickable:mesh.isPickable,
    position:vector(mesh.position), rotation:vector(mesh.rotation), scaling:vector(mesh.scaling),
    worldMatrix:mesh.computeWorldMatrix(true).asArray().map(finite),
    bounds:min&&max?{min:vector(min),max:vector(max),size:[max.x-min.x,max.y-min.y,max.z-min.z].map(finite)}:null,
    geometry:{id:geometry?.id??null,vertices:mesh.getTotalVertices?.()??0,indices:indices?.length??0,triangles:indices?Math.floor(indices.length/3):0},
    material:materialInfo(mesh.material),
    metadata:mesh.metadata?.workbenchObjectId ? {workbenchObjectId:mesh.metadata.workbenchObjectId,workbenchIndex:mesh.metadata.workbenchIndex} : null
  };
}

export class SoloAssistantVisionBridge {
  constructor({ BABYLON, engine, scene, camera, objects, onStatus = () => {} }) {
    Object.assign(this,{BABYLON,engine,scene,camera,objects,onStatus});
    this.lastAudit = null;
  }

  getSceneManifest() {
    const activeCamera=this.scene.activeCamera;
    return {
      format:'solo-engine-visual-audit', version:1, engine:'SOLO Engine V2 / Babylon.js',
      createdAt:new Date().toISOString(),
      renderer:{name:this.engine.webGLVersion>=2?'WebGL 2':'WebGL',webGLVersion:this.engine.webGLVersion,
        renderWidth:this.engine.getRenderWidth(),renderHeight:this.engine.getRenderHeight(),
        hardwareScalingLevel:finite(this.engine.getHardwareScalingLevel()),meshes:this.scene.meshes.length,
        materials:this.scene.materials.length,textures:this.scene.textures.length},
      camera:activeCamera?{name:activeCamera.name,position:vector(activeCamera.position),target:vector(activeCamera.target),
        alpha:finite(activeCamera.alpha),beta:finite(activeCamera.beta),radius:finite(activeCamera.radius),
        fov:finite(activeCamera.fov)}:null,
      lights:this.scene.lights.map(light=>({name:light.name,type:light.getClassName?.(),intensity:finite(light.intensity),
        position:vector(light.position),direction:vector(light.direction)})),
      objects:this.objects.map(meshInfo),
      geometryAudit:auditMapGeometry(this.objects.map(meshInfo)),
      totals:{editableObjects:this.objects.length,vertices:this.objects.reduce((n,m)=>n+(m.getTotalVertices?.()||0),0),
        triangles:this.objects.reduce((n,m)=>n+Math.floor((m.getIndices?.()?.length||0)/3),0)}
    };
  }

  async capture(label='overview', requestedSize=null) {
    await this.scene.whenReadyAsync();
    await nextFrame();
    const width=Math.max(1,Math.min(1600,requestedSize?.width||this.engine.getRenderWidth()));
    const height=Math.max(1,Math.min(1200,requestedSize?.height||this.engine.getRenderHeight()));
    const tools=this.BABYLON.Tools;
    let dataUrl;
    if (typeof tools?.CreateScreenshotUsingRenderTarget === 'function') {
      dataUrl=await new Promise((resolve,reject)=>{
        try {
          tools.CreateScreenshotUsingRenderTarget(this.engine,this.camera,{width,height},resolve,
            'image/png',1,true,null,false,false,false,reject);
        } catch(error) { reject(error); }
      });
    } else {
      this.scene.render();
      await nextFrame();
      dataUrl=await new Promise((resolve,reject)=>{
        this.engine.getRenderingCanvas().toBlob(blob=>{
          if(!blob){reject(new Error('Canvas PNG capture failed'));return;}
          const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);
        },'image/png');
      });
    }
    const response=await fetch(dataUrl);
    const blob=await response.blob();
    return {label,blob,width,height,dataUrl};
  }

  async captureAudit() {
    const c=this.camera;
    const saved={alpha:c.alpha,beta:c.beta,radius:c.radius,target:c.target.clone()};
    // Top-down and 30-zone captures are temporarily disabled: the current camera
    // projection clips the scene and corrupts the complete visual report.
    const views=[
      {label:'01-overview',alpha:-Math.PI/2,beta:1.05,radius:105},
      {label:'02-north',alpha:-Math.PI/2,beta:1.22,radius:62},
      {label:'03-east',alpha:0,beta:1.22,radius:62},
      {label:'04-south',alpha:Math.PI/2,beta:1.22,radius:62},
      {label:'05-west',alpha:Math.PI,beta:1.22,radius:62}
    ];
    const images=[];
    try {
      c.detachControl();
      for (const view of views) {
        c.alpha=view.alpha;c.beta=view.beta;c.radius=view.radius;c.target.set(0,0,0);
        c.getViewMatrix(true);c.getProjectionMatrix(true);
        images.push(await this.capture(view.label));
      }
    } finally {
      c.alpha=saved.alpha;c.beta=saved.beta;c.radius=saved.radius;c.target.copyFrom(saved.target);
      c.attachControl(this.engine.getRenderingCanvas(),true);
      this.scene.render();
    }
    const manifest=this.getSceneManifest();
    const report={...manifest,audit:{
      views:images.map(({label,width,height})=>({label,width,height})),
      geometryGate:manifest.geometryAudit.status,
      disabledViews:['top-down','30-zone-contact-sheet'],
      note:'Five perspective render-target captures only. Top-down and zone-atlas captures are temporarily disabled until camera framing is corrected. Object/material values are measured from the live scene.'
    }};
    this.lastAudit={report,images};
    return this.lastAudit;
  }

  downloadBlob(blob, filename) {
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=filename;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
  }

  downloadManifest() {
    const manifest=this.getSceneManifest();
    this.downloadBlob(new Blob([JSON.stringify(manifest,null,2)],{type:'application/json'}),'solo-engine-scene-manifest.json');
    return manifest;
  }

  async requestGitHubToken() {
    let token='';
    try { token=localStorage.getItem('solo_github_log_token')||''; } catch {}
    if (!token) {
      token=window.prompt('Для передачи снимков ассистенту нужен Fine-grained GitHub token для desdesyo/CSS-Bot-Community с Contents: Read and write. Токен сохранится только в этом браузере.');
      if (!token) return null;
      token=token.trim();
      if (!token) return null;
      try { localStorage.setItem('solo_github_log_token',token); }
      catch { throw new Error('Не удалось сохранить GitHub token в этом браузере.'); }
    }
    return token;
  }

  async blobToBase64(blob) {
    const dataUrl=await new Promise((resolve,reject)=>{
      const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);
    });
    return String(dataUrl).split(',')[1]||'';
  }

  async uploadAuditToGitHub(audit) {
    const token=await this.requestGitHubToken();
    if (!token) { this.onStatus('Аудит сохранён локально; отправка в GitHub отменена.'); return null; }
    const stamp=new Date().toISOString().replace(/[:.]/g,'-');
    const uploaded=[];
    const upload=async(path,blob,message)=>{
      const content=await this.blobToBase64(blob);
      const response=await fetch('https://api.github.com/repos/desdesyo/CSS-Bot-Community/contents/'+path.split('/').map(encodeURIComponent).join('/'),{
        method:'PUT',
        headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},
        body:JSON.stringify({message,content,branch:'feature/solo-engine-v2'})
      });
      const result=await response.json();
      if(!response.ok) {
        if(response.status===401||response.status===403) { try{localStorage.removeItem('solo_github_log_token')}catch{} }
        throw new Error('GitHub upload failed ('+response.status+'): '+(result.message||'unknown error'));
      }
      uploaded.push({path,url:'https://github.com/desdesyo/CSS-Bot-Community/blob/feature/solo-engine-v2/'+path,sha:result.content?.sha||null});
    };
    for (const shot of audit.images) {
      const path='logs/30/'+stamp+'-assistant-vision-'+shot.label+'.png';
      this.onStatus('Передаю снимок в GitHub: '+shot.label);
      await upload(path,shot.blob,'Add SOLO assistant visual audit image '+shot.label);
    }
    audit.report.uploadedFiles=uploaded;
    const reportPath='logs/30/'+stamp+'-assistant-vision-report.json';
    await upload(reportPath,new Blob([JSON.stringify(audit.report,null,2)],{type:'application/json'}),'Add SOLO assistant visual audit manifest');
    this.onStatus('Передано в GitHub: 5 PNG перспективных ракурсов + JSON. Файлы доступны ассистенту в logs/30.');
    return [...uploaded,{path:reportPath,url:'https://github.com/desdesyo/CSS-Bot-Community/blob/feature/solo-engine-v2/'+reportPath}];
  }

  async downloadAudit() {
    this.onStatus('Снимаю 5 реальных ракурсов сцены и проверяю геометрию…');
    const audit=await this.captureAudit();
    for (const shot of audit.images) this.downloadBlob(shot.blob,'solo-map-'+shot.label+'.png');
    this.downloadBlob(new Blob([JSON.stringify(audit.report,null,2)],{type:'application/json'}),'solo-map-visual-audit.json');
    const gate=audit.report.geometryAudit;
    this.onStatus('Готово: 5 ракурсов. Геометрия: '+gate.status+' · ошибок '+gate.counts.errors+' · предупреждений '+gate.counts.warnings+'.');
    if (window.confirm('Отправить 5 снимков карты и JSON-геометрию в logs/30 репозитория CSS-Bot-Community? Это позволит проверить реальные изображения и данные сцены.')) {
      await this.uploadAuditToGitHub(audit);
    } else {
      this.onStatus('Аудит сохранён локально; отправка в GitHub не выполнена.');
    }
    return audit;
  }

  getLastAudit() { return this.lastAudit; }
}
