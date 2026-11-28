/**
 * SOLO Engine V2 — assistant-facing visual bridge.
 * Captures the actual Babylon canvas and exports a geometry/material manifest.
 * This module does not alter the game scene or gameplay state.
 */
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
  const positions = mesh.getVerticesData?.('position');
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
    const views=[
      {label:'01-overview',alpha:-Math.PI/2,beta:1.05,radius:105},
      {label:'02-top',alpha:-Math.PI/2,beta:.035,radius:112},
      {label:'03-north',alpha:-Math.PI/2,beta:1.22,radius:62},
      {label:'04-east',alpha:0,beta:1.22,radius:62},
      {label:'05-south',alpha:Math.PI/2,beta:1.22,radius:62},
      {label:'06-west',alpha:Math.PI,beta:1.22,radius:62}
    ];
    const images=[];
    let zoneSheet=null,zoneMetadata=[],zoneExtent=null,zoneCellWidth=0,zoneCellDepth=0;
    try {
      c.detachControl();
      for (const view of views) {
        c.alpha=view.alpha;c.beta=view.beta;c.radius=view.radius;c.target.set(0,0,0);
        c.getViewMatrix(true);c.getProjectionMatrix(true);
        const shot=await this.capture(view.label);
        images.push(shot);
      }

      // Thirty low-resolution top-down cells are assembled into one contact sheet.
      // This keeps upload size bounded while giving the assistant a detailed map atlas.
      const bounds=this.objects.map(mesh=>{
        mesh.computeWorldMatrix(true);
        const box=mesh.getBoundingInfo?.()?.boundingBox;
        if(!box)return null;
        const min=box.minimumWorld,max=box.maximumWorld;
        const width=max.x-min.x,depth=max.z-min.z;
        if(![min.x,min.z,max.x,max.z].every(Number.isFinite)||width>180||depth>180)return null;
        return {minX:min.x,minZ:min.z,maxX:max.x,maxZ:max.z};
      }).filter(Boolean);
      zoneExtent=bounds.length?{
        minX:Math.min(...bounds.map(b=>b.minX)),minZ:Math.min(...bounds.map(b=>b.minZ)),
        maxX:Math.max(...bounds.map(b=>b.maxX)),maxZ:Math.max(...bounds.map(b=>b.maxZ))
      }:{minX:-60,minZ:-60,maxX:60,maxZ:60};
      const columns=6,rows=5,tileWidth=320,tileHeight=240;
      zoneCellWidth=(zoneExtent.maxX-zoneExtent.minX)/columns||20;
      zoneCellDepth=(zoneExtent.maxZ-zoneExtent.minZ)/rows||20;
      const sheet=document.createElement('canvas');sheet.width=columns*tileWidth;sheet.height=rows*tileHeight;
      const ctx=sheet.getContext('2d');
      for(let row=0;row<rows;row++)for(let column=0;column<columns;column++){
        const x=zoneExtent.minX+(column+.5)*zoneCellWidth,z=zoneExtent.minZ+(row+.5)*zoneCellDepth;
        c.alpha=-Math.PI/2;c.beta=.035;c.radius=Math.max(12,Math.max(zoneCellWidth/1.25,zoneCellDepth)*1.55);c.target.set(x,0,z);
        const label=String(row*columns+column+1).padStart(2,'0');
        const shot=await this.capture('zone-'+label,{width:tileWidth,height:tileHeight});
        const bitmap=await createImageBitmap(shot.blob);
        ctx.drawImage(bitmap,column*tileWidth,row*tileHeight,tileWidth,tileHeight);
        bitmap.close?.();
        ctx.fillStyle='rgba(4,12,17,.78)';ctx.fillRect(column*tileWidth,row*tileHeight,tileWidth,22);
        ctx.fillStyle='#e7d2a7';ctx.font='bold 13px ui-monospace,monospace';ctx.fillText('ZONE '+label,column*tileWidth+8,row*tileHeight+15);
        zoneMetadata.push({zone:Number(label),row:row+1,column:column+1,center:{x:Number(x.toFixed(2)),z:Number(z.toFixed(2))},cameraRadius:Number(c.radius.toFixed(2))});
      }
      const zoneBlob=await new Promise((resolve,reject)=>sheet.toBlob(blob=>blob?resolve(blob):reject(new Error('30-zone contact sheet export failed')),'image/png'));
      zoneSheet={label:'07-30-zone-contact-sheet',blob:zoneBlob,width:sheet.width,height:sheet.height};
      images.push(zoneSheet);
    } finally {
      c.alpha=saved.alpha;c.beta=saved.beta;c.radius=saved.radius;c.target.copyFrom(saved.target);
      c.attachControl(this.engine.getRenderingCanvas(),true);
      this.scene.render();
    }
    const manifest=this.getSceneManifest();
    const report={...manifest,audit:{views:images.map(({label,width,height})=>({label,width,height})),zoneGrid:{columns:6,rows:5,total:zoneMetadata.length,extent:zoneExtent,cellWidth:Number(zoneCellWidth.toFixed(2)),cellDepth:Number(zoneCellDepth.toFixed(2)),zones:zoneMetadata},
      note:'PNG images are captures of the real SOLO Engine render target; the 30-zone contact sheet contains individual top-down map tiles. Object/material values are measured from the live scene.'}};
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
    this.onStatus('Передано в GitHub: 6 PNG + JSON. Файлы доступны ассистенту в logs/30.');
    return [...uploaded,{path:reportPath,url:'https://github.com/desdesyo/CSS-Bot-Community/blob/feature/solo-engine-v2/'+reportPath}];
  }

  async downloadAudit() {
    this.onStatus('Снимаю 6 реальных ракурсов сцены…');
    const audit=await this.captureAudit();
    for (const shot of audit.images) this.downloadBlob(shot.blob,'solo-map-'+shot.label+'.png');
    this.downloadBlob(new Blob([JSON.stringify(audit.report,null,2)],{type:'application/json'}),'solo-map-visual-audit.json');
    this.onStatus('Снимки готовы. Подтверди отправку в GitHub, чтобы ассистент мог их прочитать.');
    if (window.confirm('Отправить 6 снимков карты и JSON-геометрию в logs/30 репозитория CSS-Bot-Community? Это позволит ассистенту получить реальные изображения и данные сцены.')) {
      await this.uploadAuditToGitHub(audit);
    } else {
      this.onStatus('Аудит сохранён локально; отправка в GitHub не выполнена.');
    }
    return audit;
  }

  getLastAudit() { return this.lastAudit; }
}
