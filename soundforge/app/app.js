import{encodeWav,technicalReport,createLiveSynth,renderFmNote,createLiveGuitarSynth,renderGuitarNote}from"./engine.js";
const $=id=>document.getElementById(id);
let catalog=null,fmSynth=null,guitarSynth=null,active=new Map(),octave=3,selectedMidi=57,lastBlobUrl=null;
const keys=[{n:0,k:"C",black:false},{n:1,k:"C♯",black:true},{n:2,k:"D",black:false},{n:3,k:"D♯",black:true},{n:4,k:"E",black:false},{n:5,k:"F",black:false},{n:6,k:"F♯",black:true},{n:7,k:"G",black:false},{n:8,k:"G♯",black:true},{n:9,k:"A",black:false},{n:10,k:"A♯",black:true},{n:11,k:"B",black:false},{n:12,k:"C",black:false}];
const state=s=>{$("engineState").textContent=s};
function midiName(m){return keys[m%12].k.replace("♯","#")+(Math.floor(m/12)-1)}
function selectedTemplate(){return catalog.templates.find(t=>t.status==="enabled"&&t.recipe?.presets?.some(p=>p.id===$("tone").value))}
function selectedPreset(){return selectedTemplate().recipe.presets.find(p=>p.id===$("tone").value)}
function synthFor(p){return p.id.startsWith("gtr_")?guitarSynth:fmSynth}
function renderKeys(){
 const root=$("keyboard");root.innerHTML="";
 for(const key of keys){
  const midi=(octave+1)*12+key.n,b=document.createElement("button");
  b.className="key "+(key.black?"black black-"+key.n:"white")+(key.n===12?" octave-end":"");b.type="button";b.dataset.note=midi;b.setAttribute("aria-label",midiName(midi));b.innerHTML=key.black?"":'<span>'+key.k+'</span>';
  const down=e=>{e.preventDefault();if(active.has(midi))return;b.setPointerCapture?.(e.pointerId);const p=selectedPreset(),voice=synthFor(p);active.set(midi,voice);selectedMidi=midi;b.classList.add("pressed");voice.noteOn(midi,p)};
  const up=e=>{e.preventDefault();if(!active.has(midi))return;const voice=active.get(midi);active.delete(midi);b.classList.remove("pressed");voice.noteOff(midi)};
  b.addEventListener("pointerdown",down);b.addEventListener("pointerup",up);b.addEventListener("pointercancel",up);b.addEventListener("lostpointercapture",up);b.addEventListener("contextmenu",e=>e.preventDefault());root.append(b);
 }
}
async function boot(){
 try{
  const r=await fetch("../templates/catalog.json",{cache:"no-store"});if(!r.ok)throw Error("Не удалось загрузить каталог");catalog=await r.json();
  const fm=catalog.templates.find(t=>t.id==="fm_synth_voice_v1"&&t.status==="enabled");if(!fm)throw Error("FM-движок ещё не активирован");
  const fmGroup=document.createElement("optgroup");fmGroup.label="Синтезатор";
  for(const p of fm.recipe.presets){const o=document.createElement("option");o.value=p.id;o.textContent=p.name;fmGroup.append(o)}$("tone").append(fmGroup);
  const guitar=catalog.templates.find(t=>t.id==="guitar_pluck_v1"&&t.status==="enabled");if(!guitar)throw Error("Гитарный движок не активирован");
  const guitarGroup=document.createElement("optgroup");guitarGroup.label="Гитары";
  for(const p of guitar.recipe.presets){const o=document.createElement("option");o.value=p.id;o.textContent=p.name;guitarGroup.append(o)}$("tone").append(guitarGroup);
  fmSynth=createLiveSynth();guitarSynth=createLiveGuitarSynth();renderKeys();$("octave").value=String(octave);
  $("tone").addEventListener("change",()=>{$("toneDescription").textContent=selectedPreset().description});
  $("toneDescription").textContent=selectedPreset().description;
  $("octave").addEventListener("change",()=>{octave=Number($("octave").value);releaseAll();renderKeys()});
  $("volume").addEventListener("input",()=>{const v=Number($("volume").value);fmSynth.setVolume(v/100);guitarSynth.setVolume(v/100);document.querySelector(".vol-value").textContent=v+"%"});
  $("stop").addEventListener("click",releaseAll);$("export").addEventListener("click",exportNote);
  $("playDemo").addEventListener("click",()=>{const midi=selectedMidi,p=selectedPreset(),voice=synthFor(p);voice.noteOn(midi,p);setTimeout(()=>voice.noteOff(midi),1400)});
  state("Готов · звук создаётся на устройстве");
 }catch(e){state("Ошибка запуска: "+e.message);$("toneDescription").textContent="Не удалось загрузить звуковой движок."}
}
function releaseAll(){for(const [m,voice] of active)voice.noteOff(m);active.clear();document.querySelectorAll(".key.pressed").forEach(k=>k.classList.remove("pressed"))}
async function exportNote(){
 const b=$("export");b.disabled=true;b.textContent="Создаю WAV…";
 try{
  releaseAll();const p=selectedPreset(),t=selectedTemplate(),midi=selectedMidi,isGuitar=t.id==="guitar_pluck_v1";
  const task={schema_version:"1.0",task_id:"sf-"+(isGuitar?"guitar":"fm")+"-"+Date.now().toString(36),operation:"render_asset",template_id:t.id,preset_id:p.id,note_midi:midi,description:p.name+" · нота "+midiName(midi),seed:1,environment:"dry_outdoor",playback:"one_shot",output:{sample_rate:48000,channels:2,subtype:"PCM_24"}};
  const mono=isGuitar?renderGuitarNote(midi,p,48000,t.recipe.duration_seconds,task.seed):renderFmNote(midi,p,48000,2.4);
  const audio={mono,sampleRate:48000,channels:2,bitDepth:24,template:{id:t.id}},blob=encodeWav(mono,48000,2,24),report=technicalReport(audio,task);
  if(lastBlobUrl)URL.revokeObjectURL(lastBlobUrl);lastBlobUrl=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=lastBlobUrl;a.download=task.task_id+".wav";a.click();
  $("exportStatus").textContent="WAV готов · "+midiName(midi)+" · "+report.audio.duration_seconds+" сек · 48 кГц · 24-bit. Качество тембра оценивается на слух.";state("Файл создан локально");
 }catch(e){$("exportStatus").textContent="Не удалось создать файл: "+e.message;state("Ошибка экспорта")}
 finally{b.disabled=false;b.textContent="Скачать ноту WAV"}
}
document.addEventListener("visibilitychange",()=>{if(document.hidden)releaseAll()});
boot();
