import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCottageGeometry} from './worldforge-cottage.mjs';

const variants=['modern','nordic','mediterranean','alpine','contemporary','brick'];
const models=variants.map(variant=>buildCottageGeometry({variant}));
const markers={
  nordic:'Nordic timber screen',
  mediterranean:'Mediterranean arcade column',
  alpine:'Alpine timber beam',
  contemporary:'Contemporary facade fin',
  brick:'Classic brick string course'
};

test('all six WorldForge cottage variants produce closed, non-empty geometry',()=>{
  for(let i=0;i<variants.length;i++){
    const variant=variants[i],model=models[i];
    assert.equal(model.variant,variant,'variant metadata must match requested style');
    assert.equal(model.invalidParts,0,variant+' contains invalid parts');
    assert.equal(model.allPartsClosed,true,variant+' must keep all authored parts closed');
    assert.ok(model.partCount>0&&model.triangleCount>0,variant+' must contain real geometry');
  }
});

test('each non-modern cottage style adds its authored architectural signature',()=>{
  for(const [variant,marker] of Object.entries(markers)){
    assert.ok(models[variants.indexOf(variant)].meshes.some(part=>part.name.includes(marker)),variant+' is missing its unique architectural feature');
  }
  const signatures=models.map(model=>JSON.stringify(model.meshes.map(part=>({name:part.name,position:part.position,material:part.material,color:part.variantColor||null}))));
  assert.equal(new Set(signatures).size,6,'the six cottage styles must not collapse to identical geometry/material signatures');
});
