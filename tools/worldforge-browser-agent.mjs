import { chromium } from "playwright";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const taskPath = resolve(process.env.WORLDFORGE_TASK || "worldforge-agent-jobs/smoke-valve.json");
const output = resolve(process.env.WORLDFORGE_OUTPUT || "artifacts/worldforge-agent");
const baseUrl = process.env.WORLDFORGE_MODEL_URL || "https://desdesyo.github.io/CSS-Bot-Community/engine/v2/worldforge-reference.html";
const task = JSON.parse(await readFile(taskPath, "utf8"));
const fail = message => { throw new Error(message); };
const plain = v => v && typeof v === "object" && !Array.isArray(v);
if (!plain(task) || task.schemaVersion !== 1 || !/^[a-z0-9][a-z0-9-]{1,63}$/.test(task.id || "") ||
    typeof task.name !== "string" || !task.name.trim() || !Array.isArray(task.meshes) ||
    task.meshes.length < 1 || task.meshes.length > 100) fail("Invalid WorldForge agent task document.");
const allowedTypes = new Set(["lathe", "box", "sphere", "cylinder", "torus"]);
for (const [i, part] of task.meshes.entries()) {
  if (!plain(part) || !allowedTypes.has(part.type) || typeof part.name !== "string" ||
      !plain(part.material) || !/^#[0-9a-f]{6}$/i.test(part.material.color || "")) fail("Invalid mesh specification at index " + i);
  for (const key of ["x","y","z","rx","ry","rz","sx","sy","sz"]) if (part[key] !== undefined && !Number.isFinite(part[key])) fail("Non-finite transform at mesh " + i);
  if (part.type === "lathe" && (!Array.isArray(part.profile) || part.profile.length < 3 || part.profile.length > 128 ||
      part.profile.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite) || p[0] < 0 || p[1] < 0))) fail("Invalid lathe profile at mesh " + i);
}
await mkdir(output, { recursive: true });
const errors = [];
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--enable-webgl", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(baseUrl + (baseUrl.includes("?") ? "&" : "?") + "agentJob=" + encodeURIComponent(task.id), { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => !!window.__WORLDFORGE_WORKSPACE__?.createMeshFromGeometry &&
    !!window.__WORLDFORGE_REFERENCE__?.scene && !!window.BABYLON?.GLTF2Export?.GLBAsync, null, { timeout: 45000 });
  const created = await page.evaluate(async taskData => {
    const api = window.__WORLDFORGE_WORKSPACE__, ref = window.__WORLDFORGE_REFERENCE__, B = window.BABYLON;
    const root = api.ensureRoot(); root.name = taskData.name;
    const result = [];
    function lathe(profile, segments) {
      const positions = [], indices = [], uvs = [];
      for (let i = 0; i <= segments; i++) {
        const angle = i / segments * Math.PI * 2;
        for (let j = 0; j < profile.length; j++) {
          const [radius, height] = profile[j];
          positions.push(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
          uvs.push(i / segments, j / (profile.length - 1));
        }
      }
      for (let i = 0; i < segments; i++) for (let j = 0; j < profile.length - 1; j++) {
        const a = i * profile.length + j, b = (i + 1) * profile.length + j;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
      return { positions, indices, uvs };
    }
    for (const part of taskData.meshes) {
      let made;
      if (part.type === "lathe") {
        const g = lathe(part.profile, Math.max(16, Math.min(96, Math.floor(part.segments || 48))));
        made = api.createMeshFromGeometry({ name: part.name, ...g });
      } else {
        const p = { name: part.name, x: part.x || 0, y: part.y || 0, z: part.z || 0 };
        if (part.type === "box") Object.assign(p, { width: part.width || 1, height: part.height || 1, depth: part.depth || 1 });
        if (part.type === "sphere") Object.assign(p, { diameter: part.diameter || 1, segments: part.segments || 24 });
        if (part.type === "cylinder") Object.assign(p, { diameter: part.diameter || 1, height: part.height || 1, segments: part.segments || 32 });
        if (part.type === "torus") Object.assign(p, { diameter: part.diameter || 1, thickness: part.thickness || .1, segments: part.segments || 48 });
        made = api.createBlockoutPrimitive(part.type, p);
      }
      const mesh = ref.scene.getMeshByUniqueId(made.id);
      if (!mesh) throw new Error("Created mesh could not be resolved: " + part.name);
      mesh.position.set(part.x || 0, part.y || 0, part.z || 0);
      mesh.rotation.set(part.rx || 0, part.ry || 0, part.rz || 0);
      mesh.scaling.set(part.sx || 1, part.sy || 1, part.sz || 1);
      const material = new B.PBRMaterial(part.name + " PBR", ref.scene);
      material.albedoColor = B.Color3.FromHexString(part.material.color);
      material.metallic = Math.max(0, Math.min(1, Number(part.material.metallic ?? .15)));
      material.roughness = Math.max(.04, Math.min(1, Number(part.material.roughness ?? .55)));
      mesh.material = material;
      mesh.metadata = { ...(mesh.metadata || {}), worldForge: { role: "authored-component", stage: "primary-forms", createdBy: "worldforge-browser-agent", taskId: taskData.id } };
      result.push({ id: made.id, name: part.name, vertices: mesh.getTotalVertices(), triangles: Math.floor(mesh.getTotalIndices() / 3) });
    }
    root.computeWorldMatrix(true);
    const meshes = root.getChildMeshes(false);
    const bounds = meshes.length ? meshes.reduce((a, m) => {
      m.computeWorldMatrix(true); const b = m.getBoundingInfo().boundingBox;
      a.minX = Math.min(a.minX, b.minimumWorld.x); a.minY = Math.min(a.minY, b.minimumWorld.y); a.minZ = Math.min(a.minZ, b.minimumWorld.z);
      a.maxX = Math.max(a.maxX, b.maximumWorld.x); a.maxY = Math.max(a.maxY, b.maximumWorld.y); a.maxZ = Math.max(a.maxZ, b.maximumWorld.z); return a;
    }, { minX: Infinity, minY: Infinity, minZ: Infinity, maxX: -Infinity, maxY: -Infinity, maxZ: -Infinity }) : null;
    const triangles = meshes.reduce((n, m) => n + Math.floor((m.getTotalIndices() || 0) / 3), 0);
    if (!meshes.length || meshes.some(m => m.getTotalVertices() < 3 || !m.getTotalIndices()) || triangles < 1) throw new Error("Geometry QA failed: empty or non-triangulated model.");
    ref.camera.target.copyFrom(root.getHierarchyBoundingVectors().min.add(root.getHierarchyBoundingVectors().max).scale(.5));
    ref.camera.radius = Math.max(3, Math.min(20, Math.max(bounds.maxX-bounds.minX, bounds.maxY-bounds.minY, bounds.maxZ-bounds.minZ) * 2.8));
    const savedProject = await api.saveProject(taskData.name);
    const reopenedProject = await api.openProject(savedProject.id);
    const restored = api.inspect();
    const restoredNames = new Set((restored.meshes || []).map(mesh => mesh.name));
    const missingComponents = taskData.meshes.map(part => part.name).filter(name => !restoredNames.has(name));
    if (!reopenedProject.ok || !restored.ok || missingComponents.length) {
      throw new Error("Project persistence round-trip failed: " + JSON.stringify({ savedProject, reopenedProject, restoredMeshCount: restored.meshes?.length, missingComponents, restoredNames: [...restoredNames] }));
    }
    return { components: result, meshCount: meshes.length, triangles, bounds, rootName: root.name, persistence: { savedProject, reopenedProject, restoredMeshCount: restored.meshes.length, missingComponents } };
  }, task);
  await page.waitForTimeout(1200);
  const screenshot = output + "/" + task.id + "-preview.png";
  await page.screenshot({ path: screenshot, fullPage: true });
  const exported = await page.evaluate(async () => {
    const B = window.BABYLON, root = window.__WORLDFORGE_REFERENCE__.activeModelRoot;
    const data = await B.GLTF2Export.GLBAsync(window.__WORLDFORGE_REFERENCE__.scene, "worldforge-agent", {
      shouldExportNode: node => node === root || (node.parent && (node.parent === root || root.getChildMeshes(false).includes(node)))
    });
    const entry = Object.entries(data.glTFFiles || {}).find(([name]) => name.toLowerCase().endsWith(".glb"));
    if (!entry) throw new Error("GLB exporter returned no binary model.");
    const bytes = new Uint8Array(await entry[1].arrayBuffer());
    let binary = ""; for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { filename: entry[0], base64: btoa(binary), byteLength: bytes.length };
  });
  const glb = Buffer.from(exported.base64, "base64");
  if (glb.length !== exported.byteLength || glb.length < 1000 || glb.toString("ascii", 0, 4) !== "glTF") throw new Error("Exported GLB failed binary integrity checks.");
  const glbPath = output + "/" + task.id + ".glb";
  await writeFile(glbPath, glb);
  if (errors.length) throw new Error("Browser errors: " + errors.join(" | "));
  const report = { ok: true, taskId: task.id, name: task.name, source: baseUrl, created, glb: { path: glbPath, bytes: glb.length, magic: "glTF" }, screenshot, completedAt: new Date().toISOString() };
  await writeFile(output + "/" + task.id + "-report.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  await writeFile(output + "/" + task.id + "-failure.json", JSON.stringify({ ok: false, taskId: task.id, error: String(error?.stack || error), browserErrors: errors }, null, 2));
  throw error;
} finally { await browser.close(); }
