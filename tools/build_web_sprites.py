#!/usr/bin/env python3
"""Export the pixel-heroes PNGs as high-resolution WebP for the web build.

The firmware pipeline (tools/build_sprites.py) downscales every frame to a
72x88 / 80x80 RGB565A8 array because the panel is 240x320 with no PSRAM. The web
build has no such budget, so it keeps the 512x512 source art and only performs
the same alpha trim the device does. Composition stays identical because the
web client renders each frame with object-fit: contain / object-position: center
bottom inside the same 72x88 / 80x80 aspect box.

Run from the repository root:

    python tools/build_web_sprites.py

Output: web/assets/sprites/{heroes,monsters}/<slug>-<pose>.webp
"""

from __future__ import annotations

import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    sys.exit("Pillow is required: python -m pip install pillow")

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "pixel-heroes"
OUT = ROOT / "web" / "assets" / "sprites"

# Keep in sync with tools/build_sprites.py so both front ends index identically.
ALPHA_CUTOFF = 8
MAX_EDGE = 512
LOSSLESS = False
QUALITY = 92
METHOD = 6

HEROES = [
    ("zero", "zero"),
    ("taro", "taro"),
    ("mebius", "mebius"),
    ("z", "z"),
    ("tiga", "tiga-multi"),
    ("belial", "belial"),
    ("royal", "geed-royal-megamaster"),
    ("seven", "seven"),
    ("ginga", "ginga"),
    ("orb", "orb-spacium"),
    ("orb_thunder", "orb-thunder-breastar"),
    ("galaxy", "geed-galaxy-rising"),
    ("trigger", "trigger"),
    ("decker", "decker"),
    ("blazar", "blazar"),
    ("ultimate_zero", "ultimate-zero"),
    ("x", "x"),
    ("zoffy", "zoffy"),
]
HERO_POSES = [
    ("idle", 1),
    ("fight", 2),
    ("fly", 3),
    ("beam", 4),
    ("charge", 5),
    ("kick", 6),
    ("guard", 7),
    ("victory", 8),
]
MONSTERS = [
    ("baltan", "baltan"),
    ("bemular", "bemular"),
    ("eleking", "eleking"),
    ("golza", "golza"),
    ("gomora", "gomora"),
    ("kingjoe", "kingjoe"),
    ("redking", "redking"),
    ("tyrant", "tyrant"),
    ("zetton", "zetton"),
    ("blackking", "blackking"),
    ("twintail", "twintail"),
]
MONSTER_POSES = [
    ("idle", 1),
    ("attack", 2),
    ("roar", 3),
    ("charge", 4),
    ("hurt", 5),
]


def load_trimmed(path: Path) -> Image.Image:
    """Alpha-trim exactly like the firmware tool so poses composite the same."""
    image = Image.open(path).convert("RGBA")
    alpha = image.getchannel("A").point(lambda value: 255 if value > ALPHA_CUTOFF else 0)
    bbox = alpha.getbbox()
    if bbox is None:
        raise SystemExit(f"empty alpha channel: {path}")
    image = image.crop(bbox)
    if max(image.size) > MAX_EDGE:
        scale = MAX_EDGE / max(image.size)
        size = (max(1, round(image.width * scale)), max(1, round(image.height * scale)))
        image = image.resize(size, Image.LANCZOS)
    return image


def main() -> None:
    if not SRC.is_dir():
        sys.exit(f"missing source art: {SRC.relative_to(ROOT)}")

    jobs: list[tuple[Path, Path]] = []
    for prefix, slug in HEROES:
        for pose, index in HERO_POSES:
            jobs.append(
                (
                    SRC / "heroes" / f"{slug}-{index:02d}-{pose}.png",
                    OUT / "heroes" / f"{prefix}-{pose}.webp",
                )
            )
    for name, slug in MONSTERS:
        for pose, index in MONSTER_POSES:
            jobs.append(
                (
                    SRC / "monsters" / f"{slug}-{index:02d}-{pose}.png",
                    OUT / "monsters" / f"{name}-{pose}.webp",
                )
            )

    total = 0
    for source, target in jobs:
        if not source.is_file():
            sys.exit(f"missing source frame: {source.relative_to(ROOT)}")
        target.parent.mkdir(parents=True, exist_ok=True)
        image = load_trimmed(source)
        image.save(target, "WEBP", lossless=LOSSLESS, quality=QUALITY, method=METHOD)
        total += target.stat().st_size

    print(f"Generated {len(jobs)} web sprites in {OUT.relative_to(ROOT)}")
    print(f"Payload: {total / 1024 / 1024:.2f} MiB")


if __name__ == "__main__":
    main()
