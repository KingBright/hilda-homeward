#!/usr/bin/env python3
"""Unified WebP conversion & manifest pipeline for Hilda Homeward V5.0.

Converts generated raw PNG/JPG/WebP assets in tools/art-pipeline/raw/ into
exact target resolutions and optimized WebP files under public/assets/, using
ImageMagick (`magick`) + `cwebp` (libsharpyuv) with adaptive quality tuning.

Usage:
  python3 tools/art-pipeline/convert_webp.py
  python3 tools/art-pipeline/convert_webp.py --config tools/art-pipeline/prompts-ch123.json
  python3 tools/art-pipeline/convert_webp.py --config tools/art-pipeline/prompts-cast.json --force
"""

from __future__ import annotations

import argparse
import concurrent.futures
import datetime as dt
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
PIPELINE_DIR = REPO_ROOT / "tools" / "art-pipeline"
RAW_DIR = PIPELINE_DIR / "raw"

DEFAULT_MANIFEST_MAP = {
    "prompts-ch123.json": "tools/art-pipeline/worlds-a-manifest.json",
    "prompts-ch456.json": "tools/art-pipeline/worlds-b-manifest.json",
    "prompts-cast.json": "tools/art-pipeline/cast-manifest.json",
}


def find_bin(name: str) -> str:
    found = shutil.which(name)
    if not found:
        for candidate in (f"/opt/homebrew/bin/{name}", f"/usr/local/bin/{name}", f"/usr/bin/{name}"):
            if os.path.exists(candidate):
                return candidate
        raise RuntimeError(f"Required binary '{name}' not found in PATH.")
    return found


def infer_dimensions(item: dict[str, Any], config: dict[str, Any]) -> tuple[int, int, str, tuple[int, int] | None]:
    target = str(item.get("targetWebp", ""))
    aspect = str(item.get("aspectRatio", "")).strip()
    width = item.get("width")
    height = item.get("height")
    fit = item.get("fit")
    kb_range = item.get("targetKbRange") or config.get("targetKbRange")

    if not width or not height:
        if "title-bg" in target:
            width, height = 1920, 1080
            fit = fit or "cover"
            kb_range = kb_range or [180, 380]
        elif "/chapters/" in target or aspect == "16:9":
            width, height = config.get("defaultWidth", 1600), config.get("defaultHeight", 900)
            fit = fit or "cover"
            kb_range = kb_range or [120, 260]
        elif "expressions" in target:
            width, height = 1024, 1024
            fit = fit or "contain"
            kb_range = kb_range or [80, 260]
        elif "/cast/" in target:
            width, height = 768, 768
            fit = fit or "contain"
            kb_range = kb_range or [40, 180]
        elif "/items/" in target:
            width, height = 512, 512
            fit = fit or "contain"
            kb_range = kb_range or [20, 120]
        else:
            width, height = config.get("defaultWidth", 1600), config.get("defaultHeight", 900)
            fit = fit or "cover"

    kb_tuple = (int(kb_range[0]), int(kb_range[1])) if kb_range and len(kb_range) == 2 else None
    return int(width), int(height), str(fit or "cover"), kb_tuple


def resolve_raw_path(item: dict[str, Any]) -> Path | None:
    candidates: list[Path] = []
    raw_spec = item.get("rawPath")
    if raw_spec:
        p = Path(raw_spec)
        candidates.append(p if p.is_absolute() else REPO_ROOT / p)

    item_id = str(item.get("id", "")).strip()
    chapter = str(item.get("chapter", "")).strip()
    target_stem = Path(str(item.get("targetWebp", ""))).stem

    for stem in dict.fromkeys(s for s in (item_id, target_stem) if s):
        for ext in (".png", ".webp", ".jpg", ".jpeg"):
            if chapter:
                candidates.append(RAW_DIR / chapter / f"{stem}{ext}")
            candidates.append(RAW_DIR / f"{stem}{ext}")
            candidates.append(RAW_DIR / "cast" / f"{stem}{ext}")
            candidates.append(RAW_DIR / "items" / f"{stem}{ext}")
            candidates.append(RAW_DIR / "ui" / f"{stem}{ext}")

    # Also check target stem under raw/ with subdirectories matching targetWebp
    target_rel = str(item.get("targetWebp", ""))
    if target_rel.startswith("public/assets/"):
        sub = target_rel[len("public/assets/"):]
        sub_p = Path(sub)
        for ext in (".png", ".webp", ".jpg", ".jpeg"):
            candidates.append(RAW_DIR / sub_p.with_suffix(ext))

    for cand in candidates:
        if cand.exists() and cand.is_file() and cand.stat().st_size > 0:
            return cand
    return None


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def encode_one(
    item: dict[str, Any],
    config: dict[str, Any],
    magick_bin: str,
    cwebp_bin: str,
    force: bool,
) -> dict[str, Any]:
    item_id = str(item["id"])
    target_rel = str(item["targetWebp"])
    target_path = REPO_ROOT / target_rel
    width, height, fit, kb_range = infer_dimensions(item, config)
    raw_path = resolve_raw_path(item)

    public_url = target_rel[len("public/"):] if target_rel.startswith("public/") else target_rel

    base_entry: dict[str, Any] = {
        "id": item_id,
        "chapter": item.get("chapter"),
        "title": item.get("title"),
        "targetWebp": target_rel,
        "publicUrl": public_url,
        "width": width,
        "height": height,
    }
    for extra_key in ("exits", "expressionGrid", "category", "role"):
        if extra_key in item:
            base_entry[extra_key] = item[extra_key]

    if raw_path is None:
        if target_path.exists() and target_path.stat().st_size > 0:
            size_bytes = target_path.stat().st_size
            base_entry.update(
                {
                    "status": "existing_no_raw",
                    "bytes": size_bytes,
                    "kb": round(size_bytes / 1024, 1),
                    "sha256": sha256_file(target_path),
                }
            )
            return base_entry
        base_entry["status"] = "missing"
        base_entry["expectedRaw"] = item.get("rawPath")
        return base_entry

    target_path.parent.mkdir(parents=True, exist_ok=True)

    # Skip if up-to-date unless --force
    if (
        not force
        and target_path.exists()
        and target_path.stat().st_size > 0
        and target_path.stat().st_mtime >= raw_path.stat().st_mtime
    ):
        size_bytes = target_path.stat().st_size
        base_entry.update(
            {
                "status": "ready",
                "rawPath": str(raw_path.relative_to(REPO_ROOT)),
                "bytes": size_bytes,
                "kb": round(size_bytes / 1024, 1),
                "sha256": sha256_file(target_path),
                "skipped": True,
            }
        )
        return base_entry

    with tempfile.TemporaryDirectory(prefix="hilda_webp_") as tmpdir:
        tmp_png = Path(tmpdir) / f"{item_id}.png"
        tmp_webp = Path(tmpdir) / f"{item_id}.webp"

        # Step 1: High-quality Lanczos resize via ImageMagick
        if fit == "contain":
            magick_cmd = [
                magick_bin,
                str(raw_path),
                "-auto-orient",
                "-filter",
                "Lanczos",
                "-resize",
                f"{width}x{height}",
                "-background",
                "none",
                "-gravity",
                "center",
                "-extent",
                f"{width}x{height}",
                "-strip",
                f"PNG32:{tmp_png}",
            ]
        else:
            magick_cmd = [
                magick_bin,
                str(raw_path),
                "-auto-orient",
                "-filter",
                "Lanczos",
                "-resize",
                f"{width}x{height}^",
                "-gravity",
                "center",
                "-extent",
                f"{width}x{height}",
                "-strip",
                f"PNG24:{tmp_png}",
            ]

        subprocess.run(magick_cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)

        # Step 2: Adaptive cwebp encoding with sharp_yuv to preserve sepia ink & gouache texture
        quality = 84
        min_q, max_q = 66, 94
        chosen_q = quality
        best_bytes = 0

        for attempt in range(4):
            cwebp_cmd = [
                cwebp_bin,
                "-quiet",
                "-sharp_yuv",
                "-m",
                "6",
                "-q",
                str(quality),
                str(tmp_png),
                "-o",
                str(tmp_webp),
            ]
            subprocess.run(cwebp_cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            size_bytes = tmp_webp.stat().st_size
            size_kb = size_bytes / 1024.0
            chosen_q = quality
            best_bytes = size_bytes

            if not kb_range:
                break
            lo_kb, hi_kb = kb_range
            if lo_kb <= size_kb <= hi_kb:
                break
            if size_kb > hi_kb and quality > min_q:
                delta = 8 if size_kb > hi_kb * 1.35 else 5
                quality = max(min_q, quality - delta)
            elif size_kb < lo_kb and quality < max_q:
                delta = 6 if size_kb < lo_kb * 0.75 else 4
                quality = min(max_q, quality + delta)
            else:
                break

        shutil.copy2(tmp_webp, target_path)

    base_entry.update(
        {
            "status": "ready",
            "rawPath": str(raw_path.relative_to(REPO_ROOT)),
            "bytes": best_bytes,
            "kb": round(best_bytes / 1024, 1),
            "quality": chosen_q,
            "sha256": sha256_file(target_path),
        }
    )
    return base_entry


def process_config(
    config_path: Path,
    manifest_override: Path | None,
    magick_bin: str,
    cwebp_bin: str,
    force: bool,
    workers: int,
) -> Path:
    data = json.loads(config_path.read_text(encoding="utf-8"))
    items = data.get("items") or data.get("assets") or []
    if not isinstance(items, list):
        raise ValueError(f"Expected 'items' array in {config_path}")

    if manifest_override:
        manifest_path = manifest_override
    elif data.get("manifestPath"):
        manifest_path = REPO_ROOT / data["manifestPath"]
    else:
        default_rel = DEFAULT_MANIFEST_MAP.get(config_path.name, f"tools/art-pipeline/{config_path.stem}-manifest.json")
        manifest_path = REPO_ROOT / default_rel

    results: list[dict[str, Any]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(encode_one, item, data, magick_bin, cwebp_bin, force) for item in items]
        for fut in futures:
            results.append(fut.result())

    ready_count = sum(1 for r in results if r["status"] in ("ready", "existing_no_raw"))
    missing_count = sum(1 for r in results if r["status"] == "missing")
    total_bytes = sum(int(r.get("bytes", 0)) for r in results)

    manifest = {
        "group": data.get("group", config_path.stem),
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "sourceConfig": str(config_path.relative_to(REPO_ROOT)),
        "summary": {
            "total": len(results),
            "ready": ready_count,
            "missing": missing_count,
            "totalKb": round(total_bytes / 1024, 1),
        },
        "assets": results,
        "byId": {r["id"]: r for r in results},
    }

    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(
        f"[{config_path.name}] ready={ready_count}/{len(results)} missing={missing_count} "
        f"total={manifest['summary']['totalKb']}KB -> {manifest_path.relative_to(REPO_ROOT)}"
    )
    return manifest_path


def main() -> int:
    parser = argparse.ArgumentParser(description="Batch convert Hilda V5 raw images to optimized WebP + manifests.")
    parser.add_argument("--config", action="append", help="Path to prompts-*.json (repeatable). Defaults to all prompts-*.json.")
    parser.add_argument("--manifest", help="Optional explicit manifest output path (only valid with single --config).")
    parser.add_argument("--force", action="store_true", help="Force re-encoding even when WebP is up-to-date.")
    parser.add_argument("--workers", type=int, default=4, help="Parallel worker threads (default: 4).")
    args = parser.parse_args()

    magick_bin = find_bin("magick")
    cwebp_bin = find_bin("cwebp")

    if args.config:
        configs = [Path(c) if Path(c).is_absolute() else REPO_ROOT / c for c in args.config]
    else:
        configs = sorted(PIPELINE_DIR.glob("prompts-*.json"))

    if not configs:
        print("No prompts-*.json configs found in tools/art-pipeline/", file=sys.stderr)
        return 1

    manifest_override = (
        (Path(args.manifest) if Path(args.manifest).is_absolute() else REPO_ROOT / args.manifest)
        if args.manifest
        else None
    )

    for cfg in configs:
        if not cfg.exists():
            print(f"Config not found: {cfg}", file=sys.stderr)
            return 1
        process_config(cfg, manifest_override if len(configs) == 1 else None, magick_bin, cwebp_bin, args.force, args.workers)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
