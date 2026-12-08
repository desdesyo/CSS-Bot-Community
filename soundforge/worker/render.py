#!/usr/bin/env python3
"""SoundForge deterministic task worker. No implicit template fallback."""
from __future__ import annotations
import hashlib, json, math, os, random, re, struct, sys, wave
from pathlib import Path
import numpy as np
from jsonschema import validate

ROOT = Path(__file__).resolve().parents[2]
INBOX = ROOT / "soundforge" / "inbox"
CATALOG = json.loads((ROOT / "soundforge" / "templates" / "catalog.json").read_text())
SCHEMA = json.loads((ROOT / "soundforge" / "protocol" / "command.schema.json").read_text())
OUT = ROOT / "soundforge" / "library" / "generated"
RESULTS = ROOT / "soundforge" / "results"

def fail(task_id: str, message: str) -> None:
    folder = RESULTS / task_id
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "report.json").write_text(json.dumps({
        "task_id": task_id, "status": "rejected", "stage": "validation_or_render",
        "reason": message, "listening_status": "pending_listening"
    }, ensure_ascii=False, indent=2) + "\n")
    raise RuntimeError(message)

def write_wav(path: Path, audio: np.ndarray, sample_rate: int, channels: int, subtype: str) -> None:
    audio = np.asarray(audio, dtype=np.float64)
    audio = np.nan_to_num(audio, nan=0.0, posinf=0.0, neginf=0.0)
    peak = float(np.max(np.abs(audio))) if audio.size else 0.0
    limit = 10 ** (-0.5 / 20)
    if peak > limit:
        audio *= limit / peak
    if channels == 2 and audio.ndim == 1:
        audio = np.column_stack((audio, audio))
    if channels == 1 and audio.ndim == 2:
        audio = np.mean(audio, axis=1)
    path.parent.mkdir(parents=True, exist_ok=True)
    width = 2 if subtype == "PCM_16" else 3 if subtype == "PCM_24" else 4
    with wave.open(str(path), "wb") as w:
        w.setnchannels(channels); w.setsampwidth(width); w.setframerate(sample_rate)
        if subtype == "FLOAT":
            payload = np.asarray(np.clip(audio, -1, 1), dtype="<f4").tobytes()
        elif width == 2:
            payload = (np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes()
        else:
            vals = (np.clip(audio, -1, 1) * 8388607).astype(np.int32).reshape(-1)
            packed = np.empty((len(vals), 3), dtype=np.uint8)
            packed[:,0] = vals & 255; packed[:,1] = (vals >> 8) & 255; packed[:,2] = (vals >> 16) & 255
            payload = packed.tobytes()
        w.writeframes(payload)

def envelope(n: int, sr: int, attack_ms: float, decay_ms: float) -> np.ndarray:
    t = np.arange(n) / sr
    a = max(1, int(sr * attack_ms / 1000))
    d = max(1, int(sr * decay_ms / 1000))
    env = np.exp(-np.maximum(0, np.arange(n) - a) / d)
    env[:a] = np.linspace(0, 1, a, endpoint=False)
    return env

def render_step(sr: int, seed: int, env_name: str, recipe: dict, variant: int = 0) -> np.ndarray:
    rng = np.random.default_rng(seed + variant * 7919)
    duration = (recipe["body_ms"] + recipe["tail_ms"]) / 1000
    n = int(sr * duration)
    t = np.arange(n) / sr
    low = np.sin(2 * np.pi * (recipe["low_body_hz"] * (1 - 0.12 * t / duration)) * t)
    low *= np.exp(-t * 29)
    noise = rng.normal(0, 1, n)
    # Fixed first-order spectral shaping; template values are the source of truth.
    smooth = np.convolve(noise, np.ones(9) / 9, mode="same")
    high = noise - smooth
    high *= np.exp(-t * 34)
    trans_n = min(n, int(sr * recipe["transient_ms"] / 1000))
    transient = np.zeros(n)
    transient[:trans_n] = rng.normal(0, 1, trans_n) * np.linspace(1, 0, trans_n)
    surface_n = min(n, int(sr * recipe["surface_noise_ms"] / 1000))
    surface = np.zeros(n)
    surface[:surface_n] = rng.normal(0, 1, surface_n) * np.exp(-np.arange(surface_n) / (sr * 0.018))
    x = 0.52 * low + 0.12 * high + 0.075 * transient + 0.055 * surface
    x *= envelope(n, sr, recipe["attack_ms"], recipe["body_ms"] * 0.75)
    profiles = recipe["spatial_profiles"]
    p = profiles.get(env_name, profiles["wet_outdoor"])
    delay = int(sr * p["early_reflection_ms"] / 1000)
    if delay > 0 and delay < n:
        x[delay:] += x[:-delay] * p["early_reflection_gain"]
    decay_seconds = max(0.04, p["reverb_decay_ms"] / 1000)
    tail = np.zeros(n, dtype=np.float64)
    # Deterministic multi-tap diffuse reflections: bounded CPU cost on mobile-sized renders.
    for tap, delay_ms in enumerate((19, 27, 37, 53, 71, 97, 131), start=1):
        delay = int(sr * delay_ms / 1000)
        if 0 < delay < n:
            gain = p["reverb_mix"] * 0.42 * math.exp(-(tap * delay_ms / 1000) / decay_seconds)
            tail[delay:] += x[:-delay] * gain
    x += tail
    peak = max(1e-9, float(np.max(np.abs(x))))
    return (x / peak * 0.72).astype(np.float32)

def render_group(sr: int, seed: int, env_name: str, template: dict, task: dict) -> np.ndarray:
    recipe = template["recipe"]
    events = task.get("sequence", {}).get("events", [])
    rng = random.Random(seed)
    if not events:
        # Seeded cumulative timing and gain variation prevents a mechanically repeated cadence.
        interval = float(recipe["default_interval_seconds"])
        timing = float(recipe.get("timing_variation_percent", 0)) / 100
        gain_variation = float(recipe.get("gain_variation_percent", 0)) / 100
        events = []
        cursor = 0.0
        for i in range(12):
            if i:
                cursor += interval * (1 + rng.uniform(-timing, timing))
            gain = 1 + rng.uniform(-gain_variation, gain_variation)
            events.append({
                "asset_template": recipe["step_template"],
                "at_seconds": cursor,
                "gain": gain,
                "variation": i % 2
            })
    starts = [float(e["at_seconds"]) for e in events]
    if starts != sorted(starts):
        raise ValueError("sequence events must be ordered by at_seconds")
    pieces = []
    end = 0
    step_recipe = next(t["recipe"] for t in CATALOG["templates"] if t["id"] == recipe["step_template"])
    for i, event in enumerate(events):
        if event["asset_template"] != recipe["step_template"]:
            raise ValueError("group references an unregistered child template")
        step = render_step(sr, seed, env_name, step_recipe, int(event.get("variation", i % 2)))
        start = int(starts[i] * sr)
        end = max(end, start + len(step))
        pieces.append((start, step * float(event.get("gain", 1.0))))
    mix = np.zeros(end, dtype=np.float32)
    for start, piece in pieces:
        mix[start:start+len(piece)] += piece
    peak = max(1e-9, float(np.max(np.abs(mix))))
    return mix / max(1.0, peak / 0.88)
def process(path: Path) -> None:
    task = json.loads(path.read_text(encoding="utf-8"))
    task_id = task.get("task_id", path.stem)
    try:
        validate(instance=task, schema=SCHEMA)
        if path.stem != task_id:
            raise ValueError("filename must match embedded task_id")
        templates = {t["id"]: t for t in CATALOG["templates"]}
        template = templates.get(task["template_id"])
        if not template:
            raise ValueError("unknown template_id; no fallback is permitted")
        if template["status"] != "enabled":
            raise ValueError(f"template is {template['status']}; required source library is not approved")
        if task["operation"] not in template["operations"]:
            raise ValueError("operation is not allowed by this template")
        if task.get("environment", "none") not in template.get("environments", ["none"]):
            raise ValueError("environment is not supported by this template")
        if task.get("playback", "one_shot") not in template.get("playback", ["one_shot"]):
            raise ValueError("playback mode is not supported by this template")
        sr = task["output"]["sample_rate"]
        channels = task["output"]["channels"]
        subtype = task["output"]["subtype"]
        seed = int(task.get("seed", 1))
        if task["operation"] == "render_asset":
            if template["id"] != "footstep_wet_asphalt_v1":
                raise ValueError("enabled template has no worker implementation")
            audio = render_step(sr, seed, task.get("environment", "wet_outdoor"), template["recipe"])
            name = "asset.wav"
        else:
            if template["id"] != "human_running_wet_asphalt_v1":
                raise ValueError("enabled group template has no worker implementation")
            audio = render_group(sr, seed, task.get("environment", "wet_outdoor"), template, task)
            name = "sequence.wav"
        output = OUT / task_id / name
        write_wav(output, audio, sr, channels, subtype)
        raw = output.read_bytes()
        with wave.open(str(output), "rb") as w:
            info = {"sample_rate": w.getframerate(), "channels": w.getnchannels(), "frames": w.getnframes(), "duration_seconds": round(w.getnframes()/w.getframerate(), 6), "sample_width_bytes": w.getsampwidth()}
        report = {
            "task_id": task_id, "status": "rendered_pending_review",
            "template_id": template["id"], "catalog_version": CATALOG["catalog_version"],
            "description": task["description"], "environment": task.get("environment", "none"),
            "playback": task.get("playback", "one_shot"), "output": str(output.relative_to(ROOT)),
            "sha256": hashlib.sha256(raw).hexdigest(), "bytes": len(raw), "audio": info,
            "peak_dbfs": round(20*math.log10(max(1e-9, float(np.max(np.abs(audio))))), 3),
            "listening_status": "pending_listening",
            "notice": "Technical render checks only; perceptual similarity has not been accepted."
        }
        folder = RESULTS / task_id
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
        print(f"RENDERED {task_id}: {output}")
    except Exception as exc:
        fail(task_id, str(exc))

def main() -> None:
    paths = sorted(p for p in INBOX.glob("*.json") if p.name != "README.md")
    if not paths:
        print("No queued SoundForge tasks.")
        return
    for path in paths:
        process(path)

if __name__ == "__main__":
    main()
