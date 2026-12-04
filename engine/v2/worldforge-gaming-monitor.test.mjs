import test from "node:test";
import assert from "node:assert/strict";
import {GAMING_MONITOR_SPEC,buildGamingMonitorScreenGeometry} from "./worldforge-gaming-monitor.mjs";

test("27-inch monitor keeps a true 16:9 curved screen with a dense deterministic mesh",()=>{
  const g=buildGamingMonitorScreenGeometry();
  assert.equal(GAMING_MONITOR_SPEC.ratio,"16:9");
  assert.equal(g.width/g.height,16/9);
  assert.equal(g.positions.length/3,(g.segmentsX+1)*(g.segmentsY+1));
  assert.equal(g.indices.length/3,g.segmentsX*g.segmentsY*2);
  assert.equal(g.uvs.length/2,(g.segmentsX+1)*(g.segmentsY+1));
  assert.ok(g.positions.every(Number.isFinite));
  assert.ok(g.indices.every(i=>Number.isInteger(i)&&i>=0&&i<g.positions.length/3));
  const zAt=(i,j)=>g.positions[(j*(g.segmentsX+1)+i)*3+2];
  assert.ok(zAt(Math.floor(g.segmentsX/2),Math.floor(g.segmentsY/2))>zAt(0,Math.floor(g.segmentsY/2)));
  assert.ok(zAt(Math.floor(g.segmentsX/2),Math.floor(g.segmentsY/2))>zAt(g.segmentsX,Math.floor(g.segmentsY/2)));
  assert.ok(zAt(Math.floor(g.segmentsX/2),Math.floor(g.segmentsY/2))>zAt(Math.floor(g.segmentsX/2),0));
  assert.ok(zAt(Math.floor(g.segmentsX/2),Math.floor(g.segmentsY/2))>zAt(Math.floor(g.segmentsX/2),g.segmentsY));
});

test("monitor specification retains its authored physical components",()=>{
  for(const component of ["sculpted rear housing","slightly curved glass display","physical OSD buttons","weighted sculpted stand"]){
    assert.ok(GAMING_MONITOR_SPEC.components.includes(component));
  }
});

test("curved screen geometry rejects invalid dimensions and resolution",()=>{
  assert.throws(()=>buildGamingMonitorScreenGeometry({width:0}),/Invalid curved monitor screen dimensions/);
  assert.throws(()=>buildGamingMonitorScreenGeometry({segmentsX:1}),/Invalid curved monitor screen dimensions/);
});
