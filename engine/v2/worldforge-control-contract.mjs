import { validateWorldForgeCommand } from "./worldforge-command-database.mjs";
// Safe, explicit command contract for remote control of the live WorldForge page.
export const WORLDFORGE_CONTROL_SCHEMA = "solo.worldforge.control/v1";
const plain = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const finite = value => typeof value === "number" && Number.isFinite(value);
const fail = message => { throw new TypeError("WorldForge control task: " + message); };

export function validateWorldForgeControlTask(task) {
  if (!plain(task) || task.schema !== WORLDFORGE_CONTROL_SCHEMA) fail("unsupported schema");
  if (typeof task.id !== "string" || !/^[a-z0-9][a-z0-9._-]{2,63}$/i.test(task.id)) fail("invalid id");
  if (!Array.isArray(task.commands) || task.commands.length < 1 || task.commands.length > 24) fail("commands must contain 1..24 operations");
  if (task.resetState !== undefined && typeof task.resetState !== "boolean") fail("resetState must be boolean");
  if (task.export !== undefined && typeof task.export !== "boolean") fail("export must be boolean");
  if (task.projectId !== undefined && (typeof task.projectId !== "string" || !/^[a-z0-9][a-z0-9._-]{2,63}$/i.test(task.projectId))) fail("invalid projectId");
  if (task.sourceProjectId !== undefined && (typeof task.sourceProjectId !== "string" || !/^[a-z0-9][a-z0-9._-]{2,63}$/i.test(task.sourceProjectId))) fail("invalid sourceProjectId");
  if (task.sourceProjectId !== undefined && !task.projectId) fail("sourceProjectId requires a destination projectId");
  if (task.sourceProjectId !== undefined && task.sourceProjectId === task.projectId) fail("sourceProjectId must differ from destination projectId");
  if (task.projectName !== undefined && (typeof task.projectName !== "string" || !task.projectName.trim() || task.projectName.length > 100)) fail("invalid projectName");
  if (task.allowBlockout !== undefined && typeof task.allowBlockout !== "boolean") fail("allowBlockout must be boolean");
  task.commands.forEach((command, index) => validateWorldForgeControlCommand(command, index));
  return task;
}

export function validateWorldForgeProjectTaskPolicy(task) {
  if (!plain(task)) fail("project policy requires a validated task");
  if (task.projectId) {
    if (/tec9.*r4/i.test(task.projectId) && task.sourceProjectId) {
      fail("TEC-9 R4 projects must not clone source projects; author the master from a blank scene or restore only its own saved state");
    }
    if (task.commands.some(command => command.op === "run_production_agent")) {
      fail("shared editable projects are assistant-directed; autonomous production-agent execution is disabled");
    }
    if (task.allowBlockout !== true && task.commands.some(command => command.op === "create_primitive")) {
      fail("placeholder primitives are blocked in shared projects; explicit blockout requires allowBlockout=true");
    }
  }
  return task;
}

export function validateWorldForgeControlCommand(command, index = 0) {
  if (!plain(command) || typeof command.op !== "string") fail("command " + index + " must contain op");
  const a = command.args === undefined ? {} : command.args;
  if (!plain(a)) fail("command " + index + " args must be an object");
  const requiredString = key => { if (typeof a[key] !== "string" || !a[key].trim()) fail("command " + index + " requires " + key); };
  const allowed = (value, values, label) => { if (!values.includes(value)) fail("command " + index + " has unsupported " + label); };
  switch (command.op) {
    case "inspect": case "describe_model": case "unwrap_uv0": case "apply_modifier_stack": case "discard_modifier_stack": case "export_glb": case "evaluate_spatial": case "mfg_preflight":
      break;
    case "run_modeler_command":
      if (!plain(a.command)) fail("typed modeler command must be an object");
      try { validateWorldForgeCommand(a.command); } catch (error) { fail("invalid typed modeler command: " + error.message); }
      break;
    case "set_model_identity": requiredString("modelId"); requiredString("name"); if(!/^[a-z0-9][a-z0-9._-]{2,63}$/i.test(a.modelId) || a.name.length>100) fail("invalid model identity"); break;
    case "open_model":
      requiredString("modelId"); allowed(a.modelId, ["p90","tec9","ak74","mp5a3-r4","cat-figurine","cottage","tarrhun-bottle","gaming-monitor","car-wheel","diamond-fork","ballpoint-pen"], "modelId"); break;
    case "tag_component": {
      requiredString("id"); requiredString("meshId"); requiredString("label");
      if (a.aliases !== undefined && (!Array.isArray(a.aliases) || a.aliases.some(x => typeof x !== "string" || !x.trim()))) fail("aliases must be non-empty strings");
      if (a.surfaces !== undefined && (!Array.isArray(a.surfaces) || a.surfaces.some(x => !["left","right","top","bottom","front","back"].includes(x)))) fail("invalid component surfaces");
      if (a.role !== undefined && typeof a.role !== "string") fail("component role must be a string");
      if (a.axisRoles !== undefined && (!plain(a.axisRoles) || Object.entries(a.axisRoles).some(([role,axis]) => !["length","width","depth"].includes(role) || !["x","y","z"].includes(axis)) || new Set(Object.values(a.axisRoles)).size !== Object.values(a.axisRoles).length)) fail("invalid component axisRoles");
      break;
    }
    case "resolve_component": requiredString("reference"); break;
    case "set_model_frame": {
      if (!plain(a.frame) || !["right","up","forward"].every(key => typeof a.frame[key] === "string" && /^[+-]?[XYZ]$/i.test(a.frame[key]))) fail("model frame requires signed right/up/forward axes");
      if (a.units !== undefined && typeof a.units !== "string") fail("model frame units must be a string");
      break;
    }
    case "open_shared_project": requiredString("projectId"); if (!/^[a-z0-9][a-z0-9._-]{2,63}$/i.test(a.projectId)) fail("invalid shared projectId"); if (a.version !== undefined && (!Number.isInteger(a.version) || a.version < 1)) fail("shared project version must be a positive integer"); break;
    case "set_component_measure": requiredString("component"); allowed(a.measure,["length","width","depth"],"component measure"); if (!finite(a.value) || a.value <= 0) fail("component measure value must be positive and finite"); break;
    case "set_component_dimensions": {
      requiredString("component");
      if (!plain(a.dimensions) || !["x","y","z"].every(k => finite(a.dimensions[k]) && a.dimensions[k] > 0)) fail("dimensions must contain positive finite x/y/z values");
      break;
    }
    case "place_surface_label": {
      requiredString("component"); requiredString("side"); requiredString("text");
      allowed(a.side,["left","right","top","bottom","front","back"],"surface side");
      if (a.color !== undefined && (typeof a.color !== "string" || !/^#[0-9a-f]{6}$/i.test(a.color))) fail("label color must be #RRGGBB");
      if (a.size !== undefined && (!finite(a.size) || a.size <= 0 || a.size > 1)) fail("label size must be in (0,1]");
      break;
    }
    case "create_anchor": {
      requiredString("id");requiredString("meshId");if(!plain(a.position)||!plain(a.normal)||Object.values(a.position).some(v=>!finite(v))||Object.values(a.normal).some(v=>!finite(v)))fail("anchor requires finite local position and normal");if(a.tangent!==undefined&&!plain(a.tangent))fail("anchor tangent must be a vector");break;
    }
    case "create_joint": {
      requiredString("id");requiredString("anchorA");requiredString("anchorB");allowed(a.type,["contact","weld","hinge","slider","clearance"],"joint type");for(const key of ["minGap","maxGap","positionTolerance","angleToleranceDeg","axisToleranceDeg"])if(a[key]!==undefined&&(!finite(a[key])||a[key]<0))fail("invalid joint "+key);for(const key of ["minTravel","maxTravel"])if(a[key]!==undefined&&!finite(a[key]))fail("invalid joint "+key);if(a.minGap!==undefined&&a.maxGap!==undefined&&a.minGap>a.maxGap)fail("joint minGap exceeds maxGap");if(a.minTravel!==undefined&&a.maxTravel!==undefined&&a.minTravel>a.maxTravel)fail("joint minTravel exceeds maxTravel");break;
    }
    case "create_group": requiredString("id"); requiredString("name"); if(a.parentId!==undefined&&typeof a.parentId!=="string")fail("parentId must be a string"); for(const key of ["position","rotation"])if(a[key]!==undefined){if(!plain(a[key])||Object.values(a[key]).some(v=>!finite(v)))fail("invalid group "+key);} break;
    case "attach_component": {
      requiredString("meshId"); requiredString("groupId");
      if(a.constraints!==undefined&&!Array.isArray(a.constraints))fail("constraints must be an array");
      if(a.transform!==undefined&&!plain(a.transform))fail("component transform must be an object");
      const relationTypes=["above","below","left_of","right_of","in_front_of","behind","inside","near","centered_on","no_overlap"];
      for(const rule of a.constraints||[]){if(!plain(rule)||!relationTypes.includes(rule.type)||typeof rule.target!=="string"||!rule.target.trim())fail("invalid spatial relation");if(rule.axis!==undefined&&!["x","y","z"].includes(rule.axis))fail("invalid relation axis");for(const key of ["tolerance","maxDistance"])if(rule[key]!==undefined&&(!finite(rule[key])||rule[key]<0))fail("invalid relation "+key);}
      break;
    }
    case "create_primitive": {
      allowed(a.type, ["box","sphere","cylinder","torus","plane"], "primitive");
      if (a.params !== undefined && !plain(a.params)) fail("primitive params must be an object");
      if (a.material !== undefined && !plain(a.material)) fail("material must be an object");
      break;
    }
    case "set_double_sided": break;
    case "create_mesh_geometry": {
      requiredString("name");
      if (a.groupId!==undefined&&typeof a.groupId!=="string")fail("groupId must be a string");
      if (!Array.isArray(a.positions) || a.positions.length < 9 || a.positions.length % 3 || a.positions.length > 360000 || !a.positions.every(finite)) fail("invalid geometry positions");
      if (!Array.isArray(a.indices) || !a.indices.length || a.indices.length % 3 || a.indices.length > 360000 || !a.indices.every(i => Number.isInteger(i) && i >= 0 && i < a.positions.length / 3)) fail("invalid geometry indices");
      if (a.uvs !== undefined && (!Array.isArray(a.uvs) || a.uvs.length !== a.positions.length / 3 * 2 || !a.uvs.every(finite))) fail("invalid UV0");
      if (a.material !== undefined && (!plain(a.material) || (a.material.color !== undefined && (typeof a.material.color !== "string" || !/^#[0-9a-f]{6}$/i.test(a.material.color))) || (a.material.metallic !== undefined && (!finite(a.material.metallic) || a.material.metallic < 0 || a.material.metallic > 1)) || (a.material.roughness !== undefined && (!finite(a.material.roughness) || a.material.roughness < 0.04 || a.material.roughness > 1)))) fail("invalid authored PBR material");
      break;
    }
    case "set_transform":
      requiredString("id"); if (!plain(a.transform)) fail("transform object required");
      for (const key of ["position","rotation","scaling"]) if (a.transform[key] !== undefined) {
        if (!plain(a.transform[key]) || Object.keys(a.transform[key]).some(axis => !["x","y","z"].includes(axis)) || Object.values(a.transform[key]).some(v => !finite(v))) fail("invalid transform " + key);
      } break;
    case "remove_mesh": case "select_mesh": requiredString("id"); break;
    case "add_modifier":
      allowed(a.operation, ["mirror","subdivision","rounding","array"], "modifier");
      if (a.params !== undefined && !plain(a.params)) fail("modifier params must be an object"); break;
    case "update_modifier":
      requiredString("id"); if (!plain(a.patch)) fail("modifier patch must be an object"); break;
    case "set_camera":
      if (a.target !== undefined && (!plain(a.target) || Object.values(a.target).some(v => !finite(v)))) fail("invalid camera target");
      for (const key of ["radius","alpha","beta"]) if (a[key] !== undefined && !finite(a[key])) fail("invalid camera " + key);
      if (a.fit !== undefined && typeof a.fit !== "boolean") fail("camera fit must be boolean");
      break;
    case "save_project":
      requiredString("name"); break;
    case "run_production_agent":
      requiredString("prompt");
      if (a.referenceCount !== undefined && (!Number.isInteger(a.referenceCount) || a.referenceCount < 0 || a.referenceCount > 3)) fail("referenceCount must be 0..3");
      break;
    default: fail("operation is not allowlisted: " + command.op);
  }
  return command;
}
