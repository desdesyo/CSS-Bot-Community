import {readFile,readdir} from 'node:fs/promises';
import path from 'node:path';

const EXPECTED = 30;
const fail = message => { throw new Error('[30 CHECK] '+message); };

export function validateReport30(report, {files = new Map(), reportPath = 'logs/30/report.json'} = {}) {
  if (!report || report.type !== 'map-ground-level-visual-audit') fail('Неверный тип отчёта');
  if (!report.id || !report.createdAt) fail('Нет ID или даты отчёта');
  const pipeline = report.pipeline || {};
  if (pipeline.expectedSnapshots !== EXPECTED || pipeline.capturedSnapshots !== EXPECTED ||
      pipeline.uploadedSnapshots !== EXPECTED || pipeline.skippedSnapshots !== 0 || pipeline.complete !== true) {
    fail('Pipeline должен подтвердить 30/30 захваченных и загруженных кадров без пропусков');
  }
  const cameraAudit = report.capture?.cameraAudit;
  if (cameraAudit?.total !== EXPECTED || cameraAudit?.configured !== EXPECTED ||
      cameraAudit?.userSelected !== EXPECTED || cameraAudit?.skipped !== 0 || cameraAudit?.manual !== true) {
    fail('Camera audit не подтверждает 30 вручную выбранных камер без пропусков');
  }
  if (report.capture?.manualCameraLayout !== true) fail('Отсутствует ручная раскладка камер');
  const atlas = report.mapAreaAtlas;
  if (atlas?.kind !== '30-numbered-user-positioned-camera-slots' ||
      atlas.width !== 1600 || atlas.height !== 1080 || atlas.columns !== 5 || atlas.rows !== 6 ||
      !Array.isArray(atlas.tiles) || atlas.tiles.length !== EXPECTED) {
    fail('Атлас должен иметь сетку 5×6 и ровно 30 слотов');
  }
  const prefix = reportPath.slice(0, reportPath.lastIndexOf('/') + 1);
  const stem = reportPath.slice(prefix.length).replace(/\.json$/,'');
  const expectedFiles = [];
  for (let i=1;i<=EXPECTED;i++) {
    const suffix = '-zone-'+String(i).padStart(2,'0')+'.jpg';
    const item = pipeline.uploadedFiles?.find(p => p.startsWith(prefix+stem.replace(/\.json$/,'')+'') && p.endsWith(suffix));
    if (!item) fail('В uploadedFiles отсутствует кадр зоны '+String(i).padStart(2,'0'));
    expectedFiles.push(item);
    const bytes = files.get(item);
    if (!(bytes instanceof Uint8Array) || bytes.length < 4 || bytes[0]!==0xff || bytes[1]!==0xd8 ||
        bytes[bytes.length-2]!==0xff || bytes[bytes.length-1]!==0xd9) {
      fail('JPEG зоны '+String(i).padStart(2,'0')+' отсутствует или повреждён');
    }
  }
  const atlasPath = pipeline.uploadedFiles.find(p=>p.startsWith(prefix) && p.endsWith('-ground-views.jpg'));
  if (!atlasPath || !(files.get(atlasPath) instanceof Uint8Array)) fail('Нет загруженного общего атласа ground-views.jpg');
  for (let i=0;i<EXPECTED;i++) {
    const tile=atlas.tiles[i];
    if (tile?.index!==i+1 || tile?.camera?.manual!==true || tile?.camera?.manualApproved!==true ||
        tile?.capture!=='user-approved-exact-camera-pose' ||
        ![tile?.camera?.x,tile?.camera?.y,tile?.camera?.z,tile?.camera?.direction?.x,tile?.camera?.direction?.z].every(Number.isFinite)) {
      fail('Камера/кадр '+(i+1)+' не имеет подтверждённой ручной позы и координат');
    }
    if (tile.tile?.width!==320 || tile.tile?.height!==180 ||
        tile.tile?.x!==(i%5)*320 || tile.tile?.y!==Math.floor(i/5)*180) {
      fail('Неверная геометрия плитки атласа '+(i+1));
    }
  }
  if (report.capture?.topDownRequested !== false || report.capture?.topDownCaptured !== false ||
      report.capture?.topDownUploaded !== false || report.capture?.excludedByUser !== true) {
    fail('Нарушено пользовательское исключение top-down обзора');
  }
  return {ok:true,reportId:report.id,createdAt:report.createdAt,zones:expectedFiles.length,
    atlas:atlasPath,uploadedImages:expectedFiles.length+1};
}

export async function validateReport30Directory(directory='logs/30') {
  const entries=await readdir(directory,{withFileTypes:true});
  const reports=entries.filter(e=>e.isFile() && e.name.endsWith('.json'));
  if (!reports.length) fail('В '+directory+' нет JSON-отчёта');
  const candidates=[];
  for (const entry of reports) {
    const report=JSON.parse(await readFile(path.join(directory,entry.name),'utf8'));
    if (report.type==='map-ground-level-visual-audit') candidates.push({entry,report});
  }
  if (!candidates.length) fail('Не найден map-ground-level-visual-audit');
  candidates.sort((a,b)=>String(b.report.createdAt).localeCompare(String(a.report.createdAt)));
  const {entry,report}=candidates[0];
  const reportPath=path.posix.join(directory.replaceAll(path.sep,'/'),entry.name);
  const uploaded=report.pipeline?.uploadedFiles||[];
  const files=new Map();
  for (const relative of uploaded) {
    try { files.set(relative,new Uint8Array(await readFile(relative))); } catch {}
  }
  return validateReport30(report,{files,reportPath});
}

if (process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href) {
  validateReport30Directory(process.argv[2]||'logs/30')
    .then(result=>console.log(`[30 CHECK] PASS: ${result.zones}/30 zones, ${result.uploadedImages} JPEGs, atlas ${result.atlas}, report ${result.reportId} (${result.createdAt})`))
    .catch(error=>{console.error(error.stack||error.message);process.exitCode=1;});
}
