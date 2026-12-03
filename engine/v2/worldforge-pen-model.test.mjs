import test from "node:test";
import assert from "node:assert/strict";
import { PEN_MODEL_SPEC, buildPenBarrelProfile, buildPenNoseProfile } from "./worldforge-pen-model.mjs";

test("ballpoint pen is a distinct, dimensioned asset with required subassemblies", () => {
  assert.equal(PEN_MODEL_SPEC.name, "SOLO GA · transparent blue retractable ballpoint pen");
  assert.ok(PEN_MODEL_SPEC.overallLength > 2.8 && PEN_MODEL_SPEC.overallLength < 3.1);
  for (const part of ["transparent molded barrel", "inner ink refill and blue ink core", "tapered metal nose cone", "micro ballpoint tip", "textured ergonomic grip", "formed pocket clip"]) {
    assert.ok(PEN_MODEL_SPEC.components.includes(part), "missing " + part);
  }
});

test("barrel and nose profiles are finite, ordered, and preserve the pen silhouette", () => {
  const barrel = buildPenBarrelProfile(), nose = buildPenNoseProfile();
  for (const profile of [barrel, nose]) {
    assert.ok(profile.length >= 7);
    for (const p of profile) {
      assert.ok(Number.isFinite(p.radius) && p.radius > 0);
      assert.ok(Number.isFinite(p.y));
    }
    for (let i = 1; i < profile.length; i++) assert.ok(profile[i].y > profile[i - 1].y);
  }
  assert.ok(Math.max(...barrel.map(p => p.radius)) < .1);
  assert.ok(nose[0].radius < nose.at(-1).radius);
  assert.ok(nose[0].y < -1.4);
});
