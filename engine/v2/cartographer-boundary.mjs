/**
 * Hard boundary for the Cartographer application.
 *
 * Cartographer owns MAP projects. It may import a GLB as a placed map asset,
 * but it must never accept a standalone Modeler project or enter a Modeler route.
 */
const FORBIDDEN_ROUTE_KEYS = new Set([
  "project", "model", "modelid", "modelproject", "standalonemodel",
  "openmodel", "modeler", "modelerproject"
]);
const FORBIDDEN_VIEW_VALUES = new Set(["picker", "modeler", "model", "standalone-model"]);

function entriesOf(search) {
  if (typeof search === "string") return new URLSearchParams(search.startsWith("?") ? search : "?" + search);
  if (search instanceof URLSearchParams) return search;
  if (search && typeof search === "object") return new URLSearchParams(search);
  return new URLSearchParams();
}

export function assertCartographerRoute(search = "") {
  const params = entriesOf(search);
  for (const [rawKey, rawValue] of params.entries()) {
    const key = String(rawKey).replace(/[-_]/g, "").toLowerCase();
    const value = String(rawValue).trim().toLowerCase();
    if (FORBIDDEN_ROUTE_KEYS.has(key)) {
      throw new Error("Cartographer route blocked: standalone Modeler/model project routes are forbidden. Open individual models only in Modeler; place approved assets on a map.");
    }
    if ((key === "view" && FORBIDDEN_VIEW_VALUES.has(value)) || /model|modeler/.test(key) || key === "projectid") {
      throw new Error("Cartographer route blocked: Modeler view is not available in the map editor.");
    }
  }
  return Object.freeze({ application: "cartographer", mode: "map-only" });
}

export function assertCartographerMapProject(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new TypeError("Cartographer accepts a map project object only.");
  }
  if (data.format !== "worldforge-editor-project" || ![1, 2].includes(data.version)) {
    throw new Error("Standalone model projects are forbidden in Cartographer. Open this file in Modeler; Cartographer accepts map projects only.");
  }
  const hasMapContent = Boolean(
    data.terrain ||
    Array.isArray(data.terrainSamples) ||
    data.autonomousPlan ||
    Array.isArray(data.cartographyStructures) ||
    data.blueprint ||
  );
  if (!hasMapContent) {
    throw new Error("Project rejected: no map/terrain content found. Cartographer cannot open a standalone model as a project.");
  }
  if (data.mode === "modeler" || data.projectType === "model" || data.standaloneModel === true) {
    throw new Error("Project rejected: standalone Modeler content cannot be opened in Cartographer.");
  }
  return data;
}
