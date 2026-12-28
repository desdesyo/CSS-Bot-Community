import test from "node:test";
import assert from "node:assert/strict";
import { assertCartographerMapProject, assertCartographerRoute } from "./cartographer-boundary.mjs";

test("Cartographer accepts its map-only route", () => {
  assert.equal(assertCartographerRoute("").mode, "map-only");
  assert.equal(assertCartographerRoute("?soloPen=1").application, "cartographer");
});

test("Cartographer blocks Modeler and standalone model routes", () => {
  for (const route of [
    "?view=picker",
    "?view=modeler",
    "?project=ak74-classic-01",
    "?modelId=ak74-classic-01",
    "?model_project=standalone",
    "?modelAssetId=standalone",
    "?ProjectId=standalone",
    "?view=MODEL"
  ]) assert.throws(() => assertCartographerRoute(route), /forbidden|not available/i);
});

test("Cartographer accepts map projects containing placed GLB assets", () => {
  const map = {
    format: "worldforge-editor-project",
    version: 2,
    terrain: { width: 180, depth: 180 },
    assets: [{ id: "tree-01", name: "Tree", mimeType: "model/gltf-binary" }],
    placements: [{ assetId: "tree-01", x: 0, y: 0, z: 0 }],
    transforms: [],
    embeddedAssets: [{ id: "tree-01", base64: "AA==" }]
  };
  assert.equal(assertCartographerMapProject(map), map);
});

test("Cartographer rejects standalone Modeler projects and model-only payloads", () => {
  assert.throws(() => assertCartographerMapProject({ format: "worldforge-project", version: 1 }), /Standalone model projects/);
  assert.throws(() => assertCartographerMapProject({
    format: "worldforge-editor-project", version: 2, transforms: [], assets: [{ id: "only-model" }]
  }), /no map\/terrain content/);
  assert.throws(() => assertCartographerMapProject({
    format: "worldforge-editor-project", version: 2, transforms: [], assets: [{ id: "only-model" }],
    placements: [{ assetId: "only-model", x: 0, y: 0, z: 0 }]
  }), /no map\\/terrain content/);
  assert.throws(() => assertCartographerMapProject({
    format: "worldforge-editor-project", version: 2, terrain: {}, transforms: [], mode: "modeler"
  }), /standalone Modeler content/);
});

import { readFileSync } from "node:fs";

 test("Cartographer entrypoint wires the boundary before use", () => {
  const entry = readFileSync(new URL("./worldforge.html", import.meta.url), "utf8");
  assert.match(entry, /assertCartographerRoute\(location\.search\)/);
  assert.match(entry, /assertCartographerMapProject\(data\)/);
});
