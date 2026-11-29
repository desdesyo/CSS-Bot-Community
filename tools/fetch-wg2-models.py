#!/usr/bin/env python3
"""Fetch pinned-resolution CC0 Poly Haven GLTF models for the WG2 Pages build."""
from __future__ import annotations
import hashlib
import json
import os
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1] / "engine" / "v2" / "assets" / "wg2-models"
USER_AGENT = "CSSBotCommunity-WG2-ModelPipeline/1.0 (GitHub Pages build)"
ASSETS = [
    "street_lamp_01",
    "street_lamp_02",
    "modular_street_seating",
    "modular_urban_apartments_facade",
    "modular_factory_facade",
    "rollershutter_window_03",
]
MAX_FILE_BYTES = 80 * 1024 * 1024

TEVY_MODELS = [
    ("family_sedan", "Family Sedan", "https://tevy.dev/models/family-sedan/v1/lod1.glb", 60300),
    ("estate_car", "Family Estate Car", "https://tevy.dev/models/estate-car/v1/lod1.glb", 10330),
    ("european_beech", "European Beech", "https://tevy.dev/models/european-beech/v1/lod1.glb", 17674),
    ("aspen", "Aspen", "https://tevy.dev/models/aspen/v1/lod1.glb", 6126),
    ("transformer_utility_pole", "Wooden Utility Pole with Transformer", "https://tevy.dev/models/transformer-utility-pole/v1/lod1.glb", 22584),
    ("apartment_block", "Apartment Block", "https://tevy.dev/models/apartment-block/v2/lod1.glb", 20050),
    ("factory_hall", "Factory Hall", "https://tevy.dev/models/factory-hall/v1/lod1.glb", 30082),
    ("waste_bin", "Public Waste Bin", "https://tevy.dev/models/waste-bin/v1/lod1.glb", 1058),
]

def get_json(url: str):
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    with urlopen(request, timeout=60) as response:
        return json.loads(response.read().decode("utf-8"))

def download(url: str, target: Path, expected_md5: str | None = None):
    target.parent.mkdir(parents=True, exist_ok=True)
    request = Request(url, headers={"User-Agent": USER_AGENT})
    digest = hashlib.md5()
    total = 0
    temp = target.with_suffix(target.suffix + ".part")
    with urlopen(request, timeout=180) as response, temp.open("wb") as out:
        while True:
            chunk = response.read(1024 * 1024)
            if not chunk:
                break
            total += len(chunk)
            if total > MAX_FILE_BYTES:
                raise RuntimeError(f"Asset file exceeds safety limit ({MAX_FILE_BYTES} bytes): {url}")
            digest.update(chunk)
            out.write(chunk)
    if expected_md5 and digest.hexdigest().lower() != expected_md5.lower():
        temp.unlink(missing_ok=True)
        raise RuntimeError(f"MD5 mismatch for {url}: {digest.hexdigest()} != {expected_md5}")
    temp.replace(target)
    return total, digest.hexdigest()

def flatten_includes(value, prefix=""):
    found = []
    if isinstance(value, dict):
        if isinstance(value.get("url"), str):
            found.append((prefix, value))
        else:
            for key, child in value.items():
                path = f"{prefix}/{key}" if prefix else key
                found.extend(flatten_includes(child, path))
    elif isinstance(value, list):
        for index, child in enumerate(value):
            found.extend(flatten_includes(child, f"{prefix}/{index}"))
    return found

def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    manifest = {"source": "Poly Haven API", "license": "CC0 1.0", "resolution": "1k", "assets": []}
    total_bytes = 0
    for slug in ASSETS:
        info = get_json(f"https://api.polyhaven.com/info/{slug}")
        if info.get("type") != 2:
            raise RuntimeError(f"Not a Poly Haven 3D model: {slug}")
        files = get_json(f"https://api.polyhaven.com/files/{slug}")
        gltf = files.get("gltf", {})
        resolution = "1k" if "1k" in gltf else "2k" if "2k" in gltf else None
        if not resolution:
            raise RuntimeError(f"No downloadable GLTF variant for {slug}")
        record = gltf[resolution].get("gltf")
        if not isinstance(record, dict) or not record.get("url"):
            raise RuntimeError(f"Missing GLTF download record for {slug}")
        folder = ROOT / slug
        folder.mkdir(parents=True, exist_ok=True)
        filename = Path(urlparse(record["url"]).path).name
        if not filename.lower().endswith((".gltf", ".glb")):
            raise RuntimeError(f"Unexpected GLTF filename for {slug}: {filename}")
        size, md5 = download(record["url"], folder / filename, record.get("md5"))
        total_bytes += size
        includes = flatten_includes(record.get("include", {}))
        include_count = 0
        for relative, dependency in includes:
            # The API keys are the exact relative paths used by the glTF document.
            relative = relative.replace("\\", "/").lstrip("/")
            if not relative or relative in (".", "..") or relative.startswith("../"):
                raise RuntimeError(f"Unsafe dependency path in {slug}: {relative}")
            dep_size, _ = download(dependency["url"], folder / relative, dependency.get("md5"))
            total_bytes += dep_size
            include_count += 1
        if total_bytes > 260 * 1024 * 1024:
            raise RuntimeError("WG2 imported-model bundle exceeded 260 MiB build budget")
        manifest["assets"].append({
            "id": slug, "file": filename, "name": info.get("name", slug),
            "authors": info.get("authors", {}), "polycount": info.get("polycount"),
            "dimensionsMm": info.get("dimensions"), "resolution": resolution,
            "files": include_count + 1, "source": f"https://polyhaven.com/a/{slug}",
            "license": "CC0 1.0"
        })
        print(f"Fetched {slug}: {filename}, {size:,} bytes + {include_count} dependencies")
    # Bundle pinned CC0 Tevy LOD1 models for the cars, trees, utility poles and skyline.
    for asset_id, name, url, polycount in TEVY_MODELS:
        size, md5 = download(url, ROOT / asset_id / "lod1.glb")
        total_bytes += size
        if total_bytes > 260 * 1024 * 1024:
            raise RuntimeError("WG2 imported-model bundle exceeded 260 MiB build budget")
        manifest["assets"].append({
            "id": asset_id, "file": "lod1.glb", "name": name,
            "polycount": polycount, "resolution": "LOD1",
            "source": url, "license": "CC0 1.0", "md5": md5, "bytes": size
        })
        print(f"Fetched Tevy {name}: {size:,} bytes, {polycount:,} triangles, MD5 {md5}")
    # Bundle the existing CC0 rifle locally as well: no browser-time dependency on tevy.dev.
    rifle_url = "https://tevy.dev/models/assault-rifle/v1/lod1.glb"
    rifle_size, rifle_md5 = download(rifle_url, ROOT / "assault-rifle" / "lod1.glb")
    total_bytes += rifle_size
    if total_bytes > 260 * 1024 * 1024:
        raise RuntimeError("WG2 imported-model bundle including rifle exceeded 260 MiB build budget")
    manifest["rifle"] = {"file": "assault-rifle/lod1.glb", "source": rifle_url, "license": "CC0 1.0", "md5": rifle_md5, "bytes": rifle_size}
    output = ROOT / "manifest.json"
    output.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"WG2 model library ready: {len(manifest['assets'])} environment models + rifle, {total_bytes:,} bytes, {output}")

if __name__ == "__main__":
    main()
