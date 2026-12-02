#!/usr/bin/env python3
"""Build a closed, mirrored-photo MP5 mesh instead of a one-view depth relief.

The source photograph supplies both visible sides. A segmented silhouette is
smoothed, inset for a small bevel, and connected by a closed side wall.
"""
from __future__ import annotations

import argparse
import io
import urllib.request
from pathlib import Path

import cv2
import numpy as np
import trimesh
from PIL import Image, ImageOps
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient
from shapely.ops import triangulate

SOURCE_URL = (
    "https://upload.wikimedia.org/wikipedia/commons/e/e7/"
    "Heckler_%26_Koch_MP5-1_%28cropped%29.jpg"
)


def fetch_source(url: str) -> Image.Image:
    request = urllib.request.Request(url, headers={"User-Agent": "CSSBC-WorldForge/1.0"})
    with urllib.request.urlopen(request, timeout=45) as response:
        data = response.read()
    return Image.open(io.BytesIO(data)).convert("RGB")


def extract_silhouette(image: Image.Image):
    rgb = np.asarray(image.convert("RGB"))
    height, width = rgb.shape[:2]
    corners = np.concatenate((
        rgb[:40, :40].reshape(-1, 3),
        rgb[:40, -40:].reshape(-1, 3),
        rgb[-40:, :40].reshape(-1, 3),
        rgb[-40:, -40:].reshape(-1, 3),
    ), axis=0)
    background = np.median(corners, axis=0)
    distance = np.linalg.norm(rgb.astype(np.float32) - background, axis=2)
    mask = (distance > 34).astype(np.uint8) * 255

    # Exclude the cast shadow below the weapon while retaining the magazine.
    mask[int(height * 0.80):, :] = 0
    mask = cv2.morphologyEx(
        mask, cv2.MORPH_CLOSE,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)),
    )
    mask = cv2.morphologyEx(
        mask, cv2.MORPH_OPEN,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)),
    )
    mask = cv2.GaussianBlur(mask, (5, 5), 1.0)
    mask = (mask >= 120).astype(np.uint8) * 255

    contours, hierarchy = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        raise RuntimeError("Silhouette extraction found no foreground object")
    hierarchy = hierarchy[0]
    outer_ids = [i for i, item in enumerate(hierarchy) if item[3] == -1]
    outer_id = max(outer_ids, key=lambda i: cv2.contourArea(contours[i]))
    outer = contours[outer_id]
    if cv2.contourArea(outer) < width * height * 0.025:
        raise RuntimeError("Foreground silhouette is unexpectedly small")

    x, y, w, h = cv2.boundingRect(outer)
    pad = 8
    x0, y0 = max(0, x - pad), max(0, y - pad)
    x1, y1 = min(width, x + w + pad), min(height, y + h + pad)
    crop_rgb = rgb[y0:y1, x0:x1].copy()
    crop_mask = mask[y0:y1, x0:x1].copy()

    def contour_points(contour):
        points = contour.reshape(-1, 2).astype(np.float64)
        points[:, 0] -= x0
        points[:, 1] -= y0
        return cv2.approxPolyDP(
            points.astype(np.float32).reshape(-1, 1, 2), 1.4, True
        ).reshape(-1, 2).astype(float)

    shell = contour_points(outer)
    holes = []
    child = hierarchy[outer_id][2]
    while child != -1:
        if cv2.contourArea(contours[child]) > 90:
            holes.append(contour_points(contours[child]))
        child = hierarchy[child][0]

    polygon = Polygon(shell, holes).buffer(0)
    if polygon.geom_type == "MultiPolygon":
        polygon = max(polygon.geoms, key=lambda p: p.area)
    if polygon.is_empty or not polygon.is_valid:
        raise RuntimeError("Could not build a valid closed silhouette polygon")

    alpha = Image.fromarray(crop_mask, mode="L")
    rgba = Image.fromarray(crop_rgb, mode="RGB")
    rgba.putalpha(alpha)
    return rgba, orient(polygon, sign=1.0)


def sample_ring(ring, count: int) -> np.ndarray:
    line = ring
    return np.asarray([
        line.interpolate(i / count, normalized=True).coords[0]
        for i in range(count)
    ], dtype=np.float64)


def polygon_rings(poly: Polygon):
    rings = [poly.exterior, *poly.interiors]
    sampled = []
    for index, ring in enumerate(rings):
        count = 512 if index == 0 else max(48, min(160, int(ring.length / 5)))
        sampled.append(sample_ring(ring, count))
    return sampled


def triangulate_rings(rings):
    points = np.vstack(rings)
    polygon = Polygon(rings[0], rings[1:])
    lookup = {tuple(point): i for i, point in enumerate(points)}
    faces = []
    for triangle in triangulate(polygon):
        if not polygon.covers(triangle):
            continue
        coords = list(triangle.exterior.coords)[:-1]
        if len(coords) != 3:
            continue
        faces.append([lookup[tuple(coord)] for coord in coords])
    if not faces:
        raise RuntimeError("Silhouette triangulation produced no front surface")
    return points, np.asarray(faces, dtype=np.int64)


def make_photo_mesh(points, faces, z, crop: Image.Image, scale: float, center):
    cx, cy = center
    vertices = np.column_stack(((points[:, 0] - cx) * scale,
                                (cy - points[:, 1]) * scale,
                                np.full(len(points), z)))
    uv = np.column_stack((points[:, 0] / crop.width,
                          1.0 - points[:, 1] / crop.height))
    mesh = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
    mesh.visual = trimesh.visual.texture.TextureVisuals(uv=uv, image=crop)
    return mesh


def build_model(image: Image.Image, output: Path):
    texture, polygon = extract_silhouette(image)
    inset = polygon
    bevel_px = 0.0
    for candidate_bevel in (3.5, 2.5, 1.5, 0.75):
        candidate = polygon.buffer(-candidate_bevel, join_style="round")
        if (not candidate.is_empty and candidate.geom_type == "Polygon"
                and len(candidate.interiors) == len(polygon.interiors)
                and candidate.area > polygon.area * 0.72):
            inset = candidate
            bevel_px = candidate_bevel
            break

    outer_rings = polygon_rings(polygon)
    inner_rings = polygon_rings(inset)
    if len(outer_rings) != len(inner_rings):
        raise RuntimeError("Bevel changed silhouette topology; refusing an open mesh")

    # Match sampling counts exactly so all bevel and side-wall seams are closed.
    inner_rings = [
        sample_ring(ring, len(outer_rings[i]))
        for i, ring in enumerate([inset.exterior, *inset.interiors])
    ]
    outer_points = np.vstack(outer_rings)
    inner_points, face_indices = triangulate_rings(inner_rings)

    crop_w, crop_h = texture.size
    shell_min_x, shell_min_y, shell_max_x, shell_max_y = polygon.bounds
    scale = 0.82 / max(shell_max_x - shell_min_x, shell_max_y - shell_min_y)
    center = ((shell_min_x + shell_max_x) / 2, (shell_min_y + shell_max_y) / 2)
    thickness = 0.082
    bevel_depth = min(0.009, thickness * 0.18) if bevel_px else 0.0
    half = thickness / 2
    z_front_inner = half
    z_front_outer = half - bevel_depth
    z_back_outer = -half + bevel_depth
    z_back_inner = -half

    front = make_photo_mesh(inner_points, face_indices, z_front_inner, texture, scale, center)
    back_texture = ImageOps.mirror(texture)
    back = make_photo_mesh(inner_points, face_indices[:, ::-1], z_back_inner,
                           back_texture, scale, center)

    # Side mesh: front bevel, solid perimeter wall, rear bevel. Includes inner
    # contour rings (e.g. trigger opening) so holes pass through the full body.
    ring_lengths = [len(ring) for ring in outer_rings]
    outer_world = np.column_stack(((outer_points[:, 0] - center[0]) * scale,
                                   (center[1] - outer_points[:, 1]) * scale))
    inner_world = np.column_stack(((inner_points[:, 0] - center[0]) * scale,
                                   (center[1] - inner_points[:, 1]) * scale))
    total = len(inner_points)
    vertices = np.vstack((
        np.column_stack((inner_world, np.full(total, z_front_inner))),
        np.column_stack((inner_world, np.full(total, z_back_inner))),
        np.column_stack((outer_world, np.full(total, z_front_outer))),
        np.column_stack((outer_world, np.full(total, z_back_outer))),
    ))

    side_faces = []
    offset = 0
    for count in ring_lengths:
        for i in range(count):
            j = (i + 1) % count
            a, b = offset + i, offset + j
            if bevel_depth > 0:
                side_faces.extend((
                    [a, 2 * total + a, 2 * total + b],
                    [a, 2 * total + b, b],
                    [2 * total + a, 3 * total + a, 3 * total + b],
                    [2 * total + a, 3 * total + b, 2 * total + b],
                    [3 * total + a, total + a, total + b],
                    [3 * total + a, total + b, 3 * total + b],
                ))
            else:
                side_faces.extend((
                    [2 * total + a, 2 * total + b, 3 * total + b],
                    [2 * total + a, 3 * total + b, 3 * total + a],
                ))
        offset += count

    side = trimesh.Trimesh(vertices=vertices, faces=np.asarray(side_faces), process=True)
    side.visual.material = trimesh.visual.material.PBRMaterial(
        name="Solid dark metal edge",
        baseColorFactor=[34, 39, 43, 255],
        metallicFactor=0.48,
        roughnessFactor=0.52,
    )

    # Independent closed-shell check before writing the GLB.
    all_vertices = np.vstack((front.vertices, back.vertices, side.vertices))
    all_faces = np.vstack((
        front.faces,
        back.faces + len(front.vertices),
        side.faces + len(front.vertices) + len(back.vertices),
    ))
    validation = trimesh.Trimesh(vertices=all_vertices, faces=all_faces, process=True)
    trimesh.repair.fix_normals(validation, multibody=True)
    if not validation.is_watertight:
        raise RuntimeError("Generated MP5 shell is not watertight; output was rejected")

    scene = trimesh.Scene()
    scene.add_geometry(front, node_name="MP5_photo_front")
    scene.add_geometry(back, node_name="MP5_mirrored_photo_back")
    scene.add_geometry(side, node_name="MP5_filled_beveled_body")
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(trimesh.exchange.gltf.export_glb(scene))
    reloaded = trimesh.load(output, force="scene")
    if len(reloaded.geometry) != 3:
        raise RuntimeError("GLB reload validation failed")
    exported_shell = trimesh.util.concatenate(list(reloaded.geometry.values()))
    exported_shell.merge_vertices(merge_tex=True, merge_norm=True, digits_vertex=6)
    exported_shell.remove_unreferenced_vertices()
    if not exported_shell.is_watertight:
        raise RuntimeError("Exported GLB lost its closed shell during serialization")
    return {
        "output": str(output),
        "bytes": output.stat().st_size,
        "watertight": bool(exported_shell.is_watertight),
        "vertices": int(len(exported_shell.vertices)),
        "faces": int(len(exported_shell.faces)),
        "thickness_m": thickness,
        "bevel_px": bevel_px,
        "source": SOURCE_URL,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-url", default=SOURCE_URL)
    parser.add_argument("--output", default="engine/v2/generated/worldforge-mp5-solid.glb")
    args = parser.parse_args()
    image = fetch_source(args.source_url)
    result = build_model(image, Path(args.output))
    print(result)


if __name__ == "__main__":
    main()
