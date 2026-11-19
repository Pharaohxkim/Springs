"""Generate placeholder app icons from the design tokens.

Not a build step: run it once when the crest changes, and commit the output.

    python scripts/make-icons.py

Outputs:
  frontend/src-tauri/icons/{32,128,256,512,128@2x}.png, icon.ico, icon.icns
  frontend/public/icons/icon-{192,512}.png, icon-maskable-512.png
"""

from __future__ import annotations

import struct
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
TAURI_ICONS = ROOT / "frontend" / "src-tauri" / "icons"
PUBLIC_ICONS = ROOT / "frontend" / "public" / "icons"

PAPER = "#F5EFE3"
PETROL = "#1F3A38"

MASTER = 1024


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        Path(r"C:\Windows\Fonts\georgia.ttf"),
        Path(r"C:\Windows\Fonts\georgiab.ttf"),
        Path("/System/Library/Fonts/Supplemental/Georgia.ttf"),
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"),
    ]
    for path in candidates:
        if path.exists():
            return ImageFont.truetype(str(path), size=size)
    return ImageFont.load_default(size=size)


def draw_crest(size: int, *, maskable: bool = False) -> Image.Image:
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)

    if maskable:
        # Full-bleed background, mark inside the 80% safe zone.
        draw.rectangle([0, 0, size, size], fill=PAPER)
        inset = int(size * 0.16)
    else:
        draw.rounded_rectangle(
            [0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=PAPER
        )
        inset = int(size * 0.08)

    stroke = max(2, int(size * 0.035))
    box = [inset, inset, size - inset, size - inset]
    draw.ellipse(box, outline=PETROL, width=stroke)

    inner = inset + int(size * 0.075)
    draw.ellipse(
        [inner, inner, size - inner, size - inner],
        outline=PETROL,
        width=max(1, stroke // 3),
    )

    font = load_font(int(size * 0.30))
    text = "SS"
    left, top, right, bottom = draw.textbbox((0, 0), text, font=font)
    draw.text(
        ((size - (right - left)) / 2 - left, (size - (bottom - top)) / 2 - top),
        text,
        font=font,
        fill=PETROL,
    )
    return image


def write_icns(pngs: list[tuple[bytes, bytes]], target: Path) -> None:
    """Minimal ICNS container: chunks of PNG data, big-endian lengths."""
    chunks = b"".join(kind + struct.pack(">I", len(data) + 8) + data for kind, data in pngs)
    target.write_bytes(b"icns" + struct.pack(">I", len(chunks) + 8) + chunks)


def main() -> None:
    TAURI_ICONS.mkdir(parents=True, exist_ok=True)
    PUBLIC_ICONS.mkdir(parents=True, exist_ok=True)

    master = draw_crest(MASTER)

    for size in (32, 128, 256, 512):
        master.resize((size, size), Image.LANCZOS).save(TAURI_ICONS / f"{size}x{size}.png")
    master.resize((256, 256), Image.LANCZOS).save(TAURI_ICONS / "128x128@2x.png")
    master.resize((256, 256), Image.LANCZOS).save(TAURI_ICONS / "icon.png")

    # Windows .ico needs 256 px; let Pillow build the ladder.
    master.resize((256, 256), Image.LANCZOS).save(
        TAURI_ICONS / "icon.ico",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )

    icns_pngs: list[tuple[bytes, bytes]] = []
    for kind, size in (("ic07", 128), ("ic08", 256), ("ic09", 512), ("ic10", 1024)):
        buffer = TAURI_ICONS / f".icns-{size}.png"
        master.resize((size, size), Image.LANCZOS).save(buffer)
        icns_pngs.append((kind.encode("ascii"), buffer.read_bytes()))
        buffer.unlink()
    write_icns(icns_pngs, TAURI_ICONS / "icon.icns")

    master.resize((192, 192), Image.LANCZOS).save(PUBLIC_ICONS / "icon-192.png")
    master.resize((512, 512), Image.LANCZOS).save(PUBLIC_ICONS / "icon-512.png")
    draw_crest(MASTER, maskable=True).resize((512, 512), Image.LANCZOS).save(
        PUBLIC_ICONS / "icon-maskable-512.png"
    )

    print(f"OK: icons written to {TAURI_ICONS} and {PUBLIC_ICONS}")


if __name__ == "__main__":
    main()
