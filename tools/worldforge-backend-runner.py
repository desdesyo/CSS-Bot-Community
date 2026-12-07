#!/usr/bin/env python3
"""Backend-neutral dispatcher for WorldForge cloud execution providers."""
import json, os, pathlib, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
REGISTRY = ROOT / "worldforge-backends" / "registry.json"

def fail(message):
    print("WORLDForge_BACKEND_ERROR: " + message, file=sys.stderr)
    raise SystemExit(2)

def main():
    args = sys.argv[1:]
    if "--task" not in args:
        fail("Missing --task <path>")
    task_path = pathlib.Path(args[args.index("--task") + 1]).resolve()
    try:
        task_path.relative_to(ROOT)
    except ValueError:
        fail("Task path must stay inside the checked-out repository")
    if not task_path.is_file():
        fail("Task file does not exist: " + str(task_path))
    task = json.loads(task_path.read_text(encoding="utf-8"))
    if task.get("schema") != "solo.worldforge.execution/v1":
        fail("Unsupported execution schema; expected solo.worldforge.execution/v1")
    payload = task.get("payload")
    if not isinstance(payload, dict) or payload.get("schemaVersion") != 2 or not isinstance(payload.get("operations"), list) or not payload["operations"]:
        fail("Execution payload must contain a schemaVersion 2 modeling task with operations[]")
    if payload.get("id") != task.get("id"):
        fail("Envelope id and payload id must match")
    requirements = task.get("requirements", [])
    if not isinstance(requirements, list) or any(not isinstance(x, str) for x in requirements):
        fail("requirements must be an array of capability identifiers")
    registry = json.loads(REGISTRY.read_text(encoding="utf-8"))
    providers = registry.get("providers", [])
    preferred = task.get("preferredBackend", "auto")
    candidates = [p for p in providers if all(cap in p.get("capabilities", []) for cap in requirements)]
    if preferred != "auto":
        candidates = [p for p in candidates if p.get("id") == preferred]
    if not candidates:
        fail("No installed provider satisfies requirements: " + ", ".join(requirements))
    provider = candidates[0]
    if provider.get("runtime") != "blender-python":
        fail("Provider runtime is not supported by this runner: " + str(provider.get("runtime")))
    script = (ROOT / provider["entrypoint"]).resolve()
    try:
        script.relative_to(ROOT)
    except ValueError:
        fail("Provider entrypoint escapes repository")
    if not script.is_file():
        fail("Provider entrypoint missing: " + str(script))
    output = args[args.index("--output") + 1] if "--output" in args else "artifacts/worldforge"
    output_path = (ROOT / output).resolve()
    output_path.mkdir(parents=True, exist_ok=True)
    normalized_task = output_path / (str(task["id"]) + "-payload.json")
    normalized_task.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    command = [provider.get("executable", "blender"), "-b", "--factory-startup", "--python", str(script), "--", "--task", str(normalized_task), "--output", str(output_path)]
    print("WORLDForge_PROVIDER=" + provider["id"])
    print("WORLDForge_CAPABILITIES=" + ",".join(provider.get("capabilities", [])))
    print("WORLDForge_COMMAND=" + json.dumps(command))
    exit_code = subprocess.call(command, cwd=str(ROOT))
    expected = [
        output_path / (str(task["id"]) + ".blend"),
        output_path / (str(task["id"]) + ".glb"),
        output_path / (str(task["id"]) + "-report.json"),
        output_path / (str(task["id"]) + "_preview.png")
    ]
    missing = [str(path.name) for path in expected if not path.is_file() or path.stat().st_size < 100]
    if exit_code != 0:
        fail("Provider process returned exit code " + str(exit_code))
    if missing:
        fail("Provider returned success without required artifacts: " + ", ".join(missing))
    print("WORLDForge_ARTIFACTS_VERIFIED=" + ",".join(path.name for path in expected))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
