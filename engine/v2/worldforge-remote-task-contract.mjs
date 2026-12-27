// Shared contract for tasks submitted to the WorldForge browser operator.
export const WORLDFORGE_REMOTE_TASK_SCHEMA = "solo.worldforge.remote-task/v1";

const plain = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const clone = value => structuredClone(value);

export function validateWorldForgeRemoteTask(task, { expectedId = null } = {}) {
  if (!plain(task)) throw new TypeError("Remote task must be a JSON object.");
  if (task.schema !== WORLDFORGE_REMOTE_TASK_SCHEMA) throw new TypeError("Unsupported WorldForge remote-task schema.");
  if (typeof task.id !== "string" || !/^[a-z0-9][a-z0-9._-]{1,63}$/i.test(task.id)) throw new TypeError("Remote task id is invalid.");
  if (expectedId && task.id !== expectedId) throw new Error("Remote task id does not match its filename.");
  if (task.prompt !== undefined && (typeof task.prompt !== "string" || task.prompt.length > 12000)) throw new TypeError("Remote task prompt must be a string up to 12000 characters.");
  if (task.initialModelId !== undefined && task.initialModelId !== null && (typeof task.initialModelId !== "string" || task.initialModelId.length > 100)) throw new TypeError("initialModelId is invalid.");
  if (task.sessionMode !== undefined && !["continue", "new"].includes(task.sessionMode)) throw new RangeError("sessionMode must be continue or new.");
  if (task.commands !== undefined && (!Array.isArray(task.commands) || task.commands.length > 64)) throw new TypeError("Remote task commands must be an array of at most 64 items.");
  for (const [index, command] of (task.commands || []).entries()) {
    if (!plain(command) || typeof command.op !== "string" || !/^[a-z][a-z0-9_]{1,63}$/.test(command.op)) throw new TypeError("Invalid remote command at index " + index + ".");
    if (command.args !== undefined && !plain(command.args)) throw new TypeError("Remote command args must be an object at index " + index + ".");
  }
  if (task.mode !== undefined && !["production-agent", "commands"].includes(task.mode)) throw new RangeError("Remote task mode must be production-agent or commands.");
  if (task.mode === "commands" && !task.commands?.length) throw new TypeError("Commands mode requires at least one command.");
  if (task.mode === "production-agent" && !task.prompt?.trim()) throw new TypeError("Production-agent mode requires a non-empty prompt.");
  if (!(task.prompt?.trim()) && !(task.commands?.length)) throw new TypeError("Remote task must contain a prompt or at least one command.");
  if (task.referenceCount !== undefined && (!Number.isInteger(task.referenceCount) || task.referenceCount < 0 || task.referenceCount > 3)) throw new RangeError("referenceCount must be an integer from 0 to 3.");
  if (task.export !== undefined && !plain(task.export)) throw new TypeError("Remote task export settings must be an object.");
  return clone({
    schema: task.schema,
    id: task.id,
    prompt: task.prompt || "",
    mode: task.mode || (task.commands?.length ? "commands" : "production-agent"),
    initialModelId: task.initialModelId || null,
    sessionMode: task.sessionMode || "continue",
    referenceCount: task.referenceCount ?? 0,
    commands: task.commands || [],
    export: { glb: task.export?.glb !== false, screenshot: task.export?.screenshot !== false, views: task.export?.views !== false, state: task.export?.state !== false },
    createdAt: task.createdAt || null,
    notes: typeof task.notes === "string" ? task.notes.slice(0, 4000) : ""
  });
}
