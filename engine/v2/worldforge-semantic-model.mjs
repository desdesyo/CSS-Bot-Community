// Semantic identity and camera-independent spatial references for editable WorldForge projects.
export const WORLDFORGE_SEMANTIC_SCHEMA = "solo.worldforge.semantic/v1";
const plain = value => !!value && typeof value === "object" && !Array.isArray(value);
const axes = ["x", "y", "z"];
const finite = Number.isFinite;
const vector = (value, label) => {
  if (!plain(value) || !axes.every(axis => finite(value[axis]))) throw new TypeError(label + " must be a finite XYZ vector.");
  return value;
};
export function normalizeSemanticToken(value) {
  return String(value ?? "").normalize("NFKC").trim().toLocaleLowerCase("ru-RU").replace(/[ё]/g, "е").replace(/[\s_-]+/g, " ");
}
export function validateSemanticComponent(component) {
  if (!plain(component) || typeof component.id !== "string" || !component.id.trim()) throw new TypeError("Semantic component id is required.");
  if (typeof component.meshName !== "string" || !component.meshName.trim()) throw new TypeError("Semantic component meshName is required.");
  if (typeof component.label !== "string" || !component.label.trim()) throw new TypeError("Semantic component label is required.");
  if (!Array.isArray(component.aliases) || component.aliases.some(alias => typeof alias !== "string" || !alias.trim())) throw new TypeError("Semantic component aliases must be non-empty strings.");
  if (component.localCenter !== undefined) vector(component.localCenter, "localCenter");
  if (component.dimensions !== undefined && (!plain(component.dimensions) || !axes.every(axis => finite(component.dimensions[axis]) && component.dimensions[axis] > 0))) throw new TypeError("Component dimensions must be positive finite XYZ values.");
  if (component.frame !== undefined) {
    if (!plain(component.frame)) throw new TypeError("Component frame must be an object.");
    vector(component.frame.forward, "frame.forward");
    vector(component.frame.up, "frame.up");
  }
  if (component.surfaces !== undefined && (!Array.isArray(component.surfaces) || component.surfaces.some(side => !["left","right","top","bottom","front","back"].includes(side)))) throw new TypeError("Unsupported semantic surface.");
  return component;
}
export function resolveSemanticComponent(components, reference) {
  if (!Array.isArray(components) || typeof reference !== "string" || !reference.trim()) throw new TypeError("Component lookup requires a list and a non-empty reference.");
  const token = normalizeSemanticToken(reference);
  const matches = components.filter(component => [component.id, component.meshName, component.label, ...(component.aliases || [])].some(value => normalizeSemanticToken(value) === token));
  if (matches.length === 1) return { status: "resolved", component: matches[0] };
  if (matches.length > 1) return { status: "ambiguous", candidates: matches.map(({id,label,meshName}) => ({id,label,meshName})) };
  return { status: "not-found", reference };
}
export function semanticSurfaceFrame(side) {
  const frames = {
    left:   { normal:{x:-1,y:0,z:0}, tangent:{x:0,y:0,z:1}, up:{x:0,y:1,z:0}, axis:"x", sign:-1 },
    right:  { normal:{x:1,y:0,z:0},  tangent:{x:0,y:0,z:-1},up:{x:0,y:1,z:0}, axis:"x", sign:1 },
    top:    { normal:{x:0,y:1,z:0},  tangent:{x:1,y:0,z:0}, up:{x:0,y:0,z:-1},axis:"y", sign:1 },
    bottom: { normal:{x:0,y:-1,z:0},tangent:{x:1,y:0,z:0}, up:{x:0,y:0,z:1}, axis:"y", sign:-1 },
    front:  { normal:{x:0,y:0,z:1},  tangent:{x:1,y:0,z:0}, up:{x:0,y:1,z:0}, axis:"z", sign:1 },
    back:   { normal:{x:0,y:0,z:-1}, tangent:{x:-1,y:0,z:0},up:{x:0,y:1,z:0}, axis:"z", sign:-1 }
  };
  const frame = frames[side];
  if (!frame) throw new TypeError("Unknown object-relative surface side: " + side);
  return { side, ...frame };
}
export function scaleForSemanticDimensions(currentDimensions, targetDimensions) {
  for (const [value,label] of [[currentDimensions,"currentDimensions"],[targetDimensions,"targetDimensions"]]) {
    if (!plain(value) || !axes.every(axis => finite(value[axis]) && value[axis] > 0)) throw new TypeError(label + " must contain positive finite XYZ dimensions.");
  }
  return Object.fromEntries(axes.map(axis => [axis, targetDimensions[axis] / currentDimensions[axis]]));
}
export function createSemanticModelIndex({modelId, name, frame = {up:"Y",forward:"+Z",right:"+X",handedness:"right",units:"metres"}, components = [], revision = 1, updatedAt = Date.now()} = {}) {
  if (typeof modelId !== "string" || !modelId.trim()) throw new TypeError("Semantic modelId is required.");
  if (typeof name !== "string" || !name.trim()) throw new TypeError("Semantic model name is required.");
  if (!plain(frame) || typeof frame.up !== "string" || typeof frame.forward !== "string" || typeof frame.right !== "string") throw new TypeError("Semantic model coordinate frame is invalid.");
  if (!Array.isArray(components)) throw new TypeError("Semantic components must be an array.");
  const validated = components.map(validateSemanticComponent);
  const ids = new Set();
  for (const component of validated) {
    if (ids.has(component.id)) throw new TypeError("Duplicate semantic component id: " + component.id);
    ids.add(component.id);
  }
  if (!Number.isInteger(revision) || revision < 1 || !finite(updatedAt)) throw new TypeError("Invalid semantic revision metadata.");
  return {schema:WORLDFORGE_SEMANTIC_SCHEMA,modelId,name,frame,components:validated,revision,updatedAt};
}
export function createSemanticChangeRecord({id, revision, targetComponentId, operation, before, after, userNote = "", createdAt = Date.now()} = {}) {
  if (typeof id !== "string" || !id.trim() || !Number.isInteger(revision) || revision < 1 || typeof targetComponentId !== "string" || !targetComponentId.trim() || typeof operation !== "string" || !operation.trim()) throw new TypeError("Semantic change record identity is incomplete.");
  if (!plain(before) || !plain(after) || typeof userNote !== "string" || !finite(createdAt)) throw new TypeError("Semantic change record payload is invalid.");
  return {id,revision,targetComponentId,operation,before,after,userNote,createdAt};
}
