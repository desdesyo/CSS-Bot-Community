import test from 'node:test';
import assert from 'node:assert/strict';
import {validateReport30} from './validate-map-report-30.mjs';

const jpeg=new Uint8Array([0xff,0xd8,0xff,0xe0,0xff,0xd9]);
function fixture(){
  const id='map-ground-report-test';
  const prefix='logs/30/2026-12-01T00-00-00-test-'+id;
  const uploadedFiles=Array.from({length:30},(_,i)=>prefix+'-zone-'+String(i+1).padStart(2,'0')+'.jpg');
  uploadedFiles.push(prefix+'-ground-views.jpg',prefix+'.json');
  const tiles=Array.from({length:30},(_,i)=>({index:i+1,camera:{x:i,y:1.72,z:i,direction:{x:1,z:0},manual:true,manualApproved:true},capture:'user-approved-exact-camera-pose',tile:{x:(i%5)*320,y:Math.floor(i/5)*180,width:320,height:180}}));
  const report={type:'map-ground-level-visual-audit',id,createdAt:'2026-12-01T00:00:00Z',
    pipeline:{expectedSnapshots:30,capturedSnapshots:30,uploadedSnapshots:30,skippedSnapshots:0,complete:true,uploadedFiles},
    capture:{cameraAudit:{total:30,configured:30,userSelected:30,skipped:0,manual:true},manualCameraLayout:true,topDownRequested:false,topDownCaptured:false,topDownUploaded:false,excludedByUser:true},
    mapAreaAtlas:{kind:'30-numbered-user-positioned-camera-slots',width:1600,height:1080,columns:5,rows:6,tiles}};
  const files=new Map(uploadedFiles.filter(p=>/\.jpg$/.test(p)).map(p=>[p,jpeg]));
  return {report,files,reportPath:prefix+'.json'};
}

test('accepts a complete 30-camera user-approved report',()=>{
  const f=fixture();const result=validateReport30(f.report,f);
  assert.equal(result.ok,true);assert.equal(result.zones,30);assert.equal(result.uploadedImages,31);
});
test('rejects skipped or missing camera slots',()=>{
  const f=fixture();f.report.pipeline.skippedSnapshots=1;
  assert.throws(()=>validateReport30(f.report,f),/30\/30/);
  const g=fixture();g.report.mapAreaAtlas.tiles.pop();
  assert.throws(()=>validateReport30(g.report,g),/ровно 30 слотов/);
});
test('rejects missing, corrupt and unapproved zone images',()=>{
  const f=fixture();f.files.delete(f.report.pipeline.uploadedFiles[0]);
  assert.throws(()=>validateReport30(f.report,f),/отсутствует или повреждён/);
  const g=fixture();g.report.mapAreaAtlas.tiles[9].camera.manualApproved=false;
  assert.throws(()=>validateReport30(g.report,g),/Камера\/кадр 10/);
});
test('rejects incorrect atlas grid and top-down policy changes',()=>{
  const f=fixture();f.report.mapAreaAtlas.tiles[4].tile.x=1200;
  assert.throws(()=>validateReport30(f.report,f),/геометрия плитки/);
  const g=fixture();g.report.capture.topDownCaptured=true;
  assert.throws(()=>validateReport30(g.report,g),/top-down/);
});

function manualFixture() {
  const id='manual-map-ground-report-test';
  const reportPath='logs/by-date/2026-12-02/30/2026-12-02T12-00-00Z-'+id+'.json';
  const stem=reportPath.replace(/\\.json$/,'');
  const uploadedFiles=Array.from({length:30},(_,i)=>stem+'-zone-'+String(i+1).padStart(2,'0')+'.jpg');
  const atlasPath=stem+'-ground-views.jpg',viewmodelPath=stem+'-first-person-viewmodel.jpg';
  uploadedFiles.push(atlasPath,viewmodelPath,reportPath);
  const tiles=Array.from({length:30},(_,i)=>({
    index:i+1,world:{x:i,y:1.72,z:i},
    camera:{yaw:0,pitch:0,eyeHeightMeters:1.72},
    validation:{userPlaced:true,insidePlayableMap:true,eyeHeightValid:true,passed:true},
    tile:{x:(i%5)*320,y:Math.floor(i/5)*180,width:320,height:180},
    capture:'independent-user-positioned-eye-level-render-target-captures'
  }));
  const layout=Array.from({length:30},(_,i)=>({id:i+1,x:i,y:1.72,z:i,yaw:0,pitch:0}));
  const report={
    type:'manual-camera-ground-level-visual-audit',id,createdAt:'2026-12-02T12:00:00Z',
    pipeline:{expectedSnapshots:30,capturedSnapshots:30,uploadedSnapshots:30,skippedSnapshots:0,complete:true,uploadedFiles},
    capture:{cameraAudit:{total:30,captured:30,manual:true,allViewsPassed:true},manualCameraLayout:layout,topDownRequested:false,topDownCaptured:false,topDownUploaded:false},
    mapAreaAtlas:{kind:'30-independent-user-positioned-camera-captures',width:1600,height:1080,columns:5,rows:6,tiles,imagePath:atlasPath},
    viewmodelReference:{path:viewmodelPath}
  };
  const files=new Map(uploadedFiles.filter(p=>/\\.jpg$/.test(p)).map(p=>[p,jpeg]));
  return {report,files,reportPath};
}

test('accepts the current date-first manual-camera report schema',()=>{
  const f=manualFixture();const result=validateReport30(f.report,f);
  assert.equal(result.ok,true);assert.equal(result.zones,30);assert.equal(result.uploadedImages,32);
});
test('rejects a manual-camera report with a missing world pose or screenshot',()=>{
  const f=manualFixture();f.report.mapAreaAtlas.tiles[3].world.y=null;
  assert.throws(()=>validateReport30(f.report,f),/ручную позу и координаты/);
  const g=manualFixture();g.files.delete(g.report.mapAreaAtlas.imagePath);
  assert.throws(()=>validateReport30(g.report,g),/общий атлас/);
});
