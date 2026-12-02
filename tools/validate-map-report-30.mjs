import {readFile,readdir} from 'node:fs/promises';
import path from 'node:path';

const EXPECTED = 30;
const fail = message => { throw new Error('[30 CHECK] '+message); };
const validJpeg = bytes => bytes instanceof Uint8Array && bytes.length >= 4 &&
  bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[bytes.length-2] === 0xff && bytes[bytes.length-1] === 0xd9;

export function validateReport30(report, {files = new Map(), reportPath = 'logs/30/report.json'} = {}) {
  const manualSchema = report?.type === 'manual-camera-ground-level-visual-audit';
  const legacySchema = report?.type === 'map-ground-level-visual-audit';
  if (!manualSchema && !legacySchema) fail('Неверный тип отчёта');
  if (!report.id || !report.createdAt) fail('Нет ID или даты отчёта');

  const pipeline = report.pipeline || {};
  if (pipeline.expectedSnapshots !== EXPECTED || pipeline.capturedSnapshots !== EXPECTED ||
      pipeline.uploadedSnapshots !== EXPECTED || pipeline.skippedSnapshots !== 0 || pipeline.complete !== true) {
    fail('Pipeline должен подтвердить 30/30 захваченных и загруженных кадров без пропусков');
  }

  const cameraAudit = report.capture?.cameraAudit;
  if (manualSchema) {
    if (cameraAudit?.total !== EXPECTED || cameraAudit?.captured !== EXPECTED || cameraAudit?.manual !== true) {
      fail('Camera audit должен подтвердить 30 вручную выбранных и захваченных камер');
    }
    const layout = report.capture?.manualCameraLayout;
    if (!Array.isArray(layout) || layout.length !== EXPECTED) fail('Отсутствует ручная раскладка всех 30 камер');
    for (let i=0;i<EXPECTED;i++) {
      const slot=layout[i];
      if (slot?.id !== i+1 || ![slot?.x,slot?.y,slot?.z,slot?.yaw,slot?.pitch].every(Number.isFinite)) {
        fail('Ручная камера '+(i+1)+' не содержит точных координат и направления');
      }
    }
  } else if (cameraAudit?.total !== EXPECTED || cameraAudit?.configured !== EXPECTED ||
      cameraAudit?.userSelected !== EXPECTED || cameraAudit?.skipped !== 0 || cameraAudit?.manual !== true ||
      report.capture?.manualCameraLayout !== true) {
    fail('Camera audit не подтверждает 30 вручную выбранных камер без пропусков');
  }

  const atlas = report.mapAreaAtlas;
  const validKinds = new Set([
    '30-numbered-user-positioned-camera-slots',
    '30-independent-user-positioned-ground-level-camera-captures',
    '30-independent-user-positioned-camera-captures'
  ]);
  if (!validKinds.has(atlas?.kind) || atlas.width !== 1600 || atlas.height !== 1080 ||
      atlas.columns !== 5 || atlas.rows !== 6 || !Array.isArray(atlas.tiles) || atlas.tiles.length !== EXPECTED) {
    fail('Атлас должен иметь сетку 5×6 и ровно 30 слотов');
  }

  const slash = reportPath.lastIndexOf('/');
  const prefix = reportPath.slice(0, slash + 1);
  const filename = reportPath.slice(slash + 1);
  const stem = filename.replace(/\.json$/,'');
  const declared = Array.isArray(pipeline.uploadedFiles) ? pipeline.uploadedFiles : [];
  const expectedFiles = [];
  for (let i=1;i<=EXPECTED;i++) {
    const suffix = '-zone-'+String(i).padStart(2,'0')+'.jpg';
    const item = declared.find(p => p.endsWith(suffix)) ||
      prefix+stem+suffix;
    if (declared.length && !declared.includes(item)) fail('В uploadedFiles отсутствует кадр зоны '+String(i).padStart(2,'0'));
    expectedFiles.push(item);
    if (!validJpeg(files.get(item))) fail('JPEG зоны '+String(i).padStart(2,'0')+' отсутствует или повреждён');
  }

  const atlasPath = atlas.imagePath || declared.find(p=>p.endsWith('-ground-views.jpg')) || prefix+stem+'-ground-views.jpg';
  if (!validJpeg(files.get(atlasPath))) fail('Нет или повреждён общий атлас ground-views.jpg');
  const viewmodelPath = report.viewmodelReference?.path || declared.find(p=>p.endsWith('-first-person-viewmodel.jpg'));
  if (viewmodelPath && !validJpeg(files.get(viewmodelPath))) fail('Отдельный кадр вьюмодели отсутствует или повреждён');

  for (let i=0;i<EXPECTED;i++) {
    const tile=atlas.tiles[i];
    if (tile?.index !== i+1) fail('Нарушена нумерация камеры/кадра '+(i+1));
    if (manualSchema) {
      const world=tile.world, camera=tile.camera, validation=tile.validation;
      if (![world?.x,world?.y,world?.z,camera?.yaw,camera?.pitch].every(Number.isFinite) ||
          validation?.userPlaced !== true ||
          !['independent-user-positioned-eye-level-render','independent-user-positioned-eye-level-render-target-captures'].includes(tile.capture)) {
        fail('Камера/кадр '+(i+1)+' не содержит подтверждённую ручную позу и координаты');
      }
    } else if (tile?.camera?.manual !== true || tile?.camera?.manualApproved !== true ||
        tile?.capture !== 'user-approved-exact-camera-pose' ||
        ![tile?.camera?.x,tile?.camera?.y,tile?.camera?.z,tile?.camera?.direction?.x,tile?.camera?.direction?.z].every(Number.isFinite)) {
      fail('Камера/кадр '+(i+1)+' не имеет подтверждённой ручной позы и координат');
    }
    if (tile.tile?.width !== 320 || tile.tile?.height !== 180 ||
        tile.tile?.x !== (i%5)*320 || tile.tile?.y !== Math.floor(i/5)*180) {
      fail('Неверная геометрия плитки атласа '+(i+1));
    }
  }

  if (report.capture?.topDownRequested !== false || report.capture?.topDownCaptured !== false ||
      report.capture?.topDownUploaded !== false ||
      (Object.hasOwn(report.capture || {}, 'excludedByUser') && report.capture.excludedByUser !== true)) {
    fail('Нарушено пользовательское исключение top-down обзора');
  }
  return {ok:true,reportId:report.id,createdAt:report.createdAt,zones:expectedFiles.length,
    atlas:atlasPath,uploadedImages:expectedFiles.length+1+(viewmodelPath?1:0)};
}

export async function validateReport30Directory(directory='logs/30') {
  const entries=await readdir(directory,{withFileTypes:true});
  const reports=entries.filter(e=>e.isFile() && e.name.endsWith('.json'));
  if (!reports.length) fail('В '+directory+' нет JSON-отчёта');
  const candidates=[];
  for (const entry of reports) {
    const report=JSON.parse(await readFile(path.join(directory,entry.name),'utf8'));
    if (report.type==='map-ground-level-visual-audit' || report.type==='manual-camera-ground-level-visual-audit') candidates.push({entry,report});
  }
  if (!candidates.length) fail('Не найден отчёт визуального аудита 30 камер');
  candidates.sort((a,b)=>String(b.report.createdAt).localeCompare(String(a.report.createdAt)));
  const {entry,report}=candidates[0];
  const reportPath=path.posix.join(directory.replaceAll(path.sep,'/'),entry.name);
  const stem=reportPath.slice(0,reportPath.lastIndexOf('.json'));
  const uploaded=report.pipeline?.uploadedFiles||[];
  const atlasPath=report.mapAreaAtlas?.imagePath||uploaded.find(p=>p.endsWith('-ground-views.jpg'))||stem+'-ground-views.jpg';
  const viewmodelPath=report.viewmodelReference?.path||uploaded.find(p=>p.endsWith('-first-person-viewmodel.jpg'));
  const files=new Map();
  const expected=[...Array.from({length:EXPECTED},(_,i)=>stem+'-zone-'+String(i+1).padStart(2,'0')+'.jpg'),atlasPath,viewmodelPath].filter(Boolean);
  for (const relative of new Set([...uploaded,...expected])) {
    try { files.set(relative,new Uint8Array(await readFile(relative))); } catch {}
  }
  return validateReport30(report,{files,reportPath});
}

if (process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href) {
  validateReport30Directory(process.argv[2]||'logs/30')
    .then(result=>console.log(`[30 CHECK] PASS: ${result.zones}/30 zones, ${result.uploadedImages} JPEGs, atlas ${result.atlas}, report ${result.reportId} (${result.createdAt})`))
    .catch(error=>{console.error(error.stack||error.message);process.exitCode=1;});
}
