// Deterministic, role-based post-approach patrols.
// Each soldier receives an independent hold sector around the bombsite so a
// completed ingress route does not collapse the whole squad onto one waypoint.
const ROLE_NAMES = Object.freeze({
  T: Object.freeze(["entry-left","entry-left-center","entry-center","entry-right-center","entry-right","support"]),
  CT: Object.freeze(["west-anchor","west-mid-anchor","center-anchor","east-mid-anchor","east-anchor","roamer"])
});

const HOLD_OFFSETS = Object.freeze({
  // The site apron spans approximately x=-12..12, z=14..32.
  // Keep anchors away from the two cargo stacks and distribute both flanks.
  T: Object.freeze([[-10,-8],[-5,8],[0,-8],[5,8],[10,-8],[0,9]]),
  CT: Object.freeze([[-10,8],[-5,-8],[0,8],[5,-8],[10,8],[0,-9]])
});

export function getBotTacticalRole(faction, botId) {
  if (!ROLE_NAMES[faction]) throw new Error("faction must be T or CT");
  if (!Number.isInteger(botId) || botId < 1) throw new Error("botId must be a positive integer");
  return ROLE_NAMES[faction][(botId - 1) % ROLE_NAMES[faction].length];
}

export function createSiteHoldRoute(faction, botId, site = { x: 0, z: 23 }) {
  if (!HOLD_OFFSETS[faction]) throw new Error("faction must be T or CT");
  if (!Number.isInteger(botId) || botId < 1) throw new Error("botId must be a positive integer");
  if (!Number.isFinite(site?.x) || !Number.isFinite(site?.z)) throw new Error("site must contain finite x and z coordinates");

  const slot = (botId - 1) % HOLD_OFFSETS[faction].length;
  const [offsetX, offsetZ] = HOLD_OFFSETS[faction][slot];
  const center = { x: site.x + offsetX, z: site.z + offsetZ };
  const side = slot % 2 === 0 ? 1 : -1;

  // Three nearby patrol points give the bot a small local sector to inspect.
  // They are intentionally not shared with other squad members.
  return [
    center,
    { x: center.x + side * 1.6, z: center.z + 1.1 },
    { x: center.x - side * 1.4, z: center.z - 1.0 }
  ];
}


export function getBotCombatPlan(role, position, target, currentSide = 1) {
  if (typeof role !== "string" || !role) throw new Error("role is required");
  if (![position?.x, position?.z, target?.x, target?.z].every(Number.isFinite)) {
    throw new Error("position and target must contain finite x and z coordinates");
  }
  const preferredDistance = role === "support" ? 18 : role === "roamer" ? 12 : role.endsWith("anchor") ? 15 : 11.5;
  const flankBias = role.includes("left") ? -0.48 : role.includes("right") ? 0.48 : role === "roamer" ? (currentSide < 0 ? -0.42 : 0.42) : 0;
  const dx = position.x - target.x;
  const dz = position.z - target.z;
  const distance = Math.max(0.01, Math.hypot(dx, dz));
  const awayAngle = Math.atan2(dx, dz) + flankBias;
  const goal = {
    x: target.x + Math.sin(awayAngle) * preferredDistance,
    z: target.z + Math.cos(awayAngle) * preferredDistance
  };
  const mode = distance > preferredDistance + 1.2
    ? "approach"
    : distance < preferredDistance - 2
      ? "reposition"
      : "engage";
  return { mode, goal, preferredDistance, flankBias, distance };
}
