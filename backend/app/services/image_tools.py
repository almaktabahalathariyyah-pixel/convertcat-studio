"""
Image & AI Studio Engine:
- AI Background Removal (rembg u2net / isnet with smart corner-color fallback if rembg unavailable)
- Optional background replacement (transparent / solid hex color / linear gradient)
- Batch Image Format Converter & Compressor (JPG, PNG, WebP, BMP, ICO, GIF, AVIF)
"""

import io
import zipfile
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

from PIL import Image, ImageDraw, ImageFilter

ProgressCb = Callable[[int, str, str], None]


def has_rembg() -> bool:
    try:
        import rembg  # noqa: F401
        return True
    except ImportError:
        return False


def _parse_hex_color(hex_str: str) -> Tuple[int, int, int]:
    h = hex_str.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        return (255, 255, 255)
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def _make_gradient_bg(size: Tuple[int, int], c1: Tuple[int, int, int], c2: Tuple[int, int, int]) -> Image.Image:
    w, h = size
    base = Image.new("RGBA", (w, h))
    draw = ImageDraw.Draw(base)
    for y in range(h):
        t = y / max(h - 1, 1)
        r = int(c1[0] + (c2[0] - c1[0]) * t)
        g = int(c1[1] + (c2[1] - c1[1]) * t)
        b = int(c1[2] + (c2[2] - c1[2]) * t)
        draw.line([(0, y), (w, y)], fill=(r, g, b, 255))
    return base


def _fallback_remove_bg(img: Image.Image) -> Image.Image:
    """
    Lightweight corner-sampled flood-fill background remover fallback
    when rembg/onnxruntime is not installed in the current Python environment.
    """
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    # Sample the 4 corners to estimate background color
    corners = [px[0, 0][:3], px[w - 1, 0][:3], px[0, h - 1][:3], px[w - 1, h - 1][:3]]
    bg_r = sum(c[0] for c in corners) // 4
    bg_g = sum(c[1] for c in corners) // 4
    bg_b = sum(c[2] for c in corners) // 4

    threshold = 48
    visited = bytearray(w * h)
    stack = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]

    while stack:
        x, y = stack.pop()
        if x < 0 or x >= w or y < 0 or y >= h:
            continue
        idx = y * w + x
        if visited[idx]:
            continue
        r, g, b, a = px[x, y]
        dist = abs(r - bg_r) + abs(g - bg_g) + abs(b - bg_b)
        if dist <= threshold * 3:
            visited[idx] = 1
            px[x, y] = (r, g, b, 0)
            stack.append((x + 1, y))
            stack.append((x - 1, y))
            stack.append((x, y + 1))
            stack.append((x, y - 1))

    # Soften alpha edges slightly
    alpha = rgba.split()[3].filter(ImageFilter.GaussianBlur(radius=0.6))
    rgba.putalpha(alpha)
    return rgba


def remove_background(
    input_img: Path,
    work_dir: Path,
    progress_cb: ProgressCb,
    bg_mode: str = "transparent",  # transparent | solid | gradient
    bg_color: str = "#ffffff",
    bg_color2: str = "#6366f1",
    output_format: str = "png",  # png | webp | jpg
) -> Dict[str, Any]:
    progress_cb(15, "กำลังโหลดรูปภาพ...", "Loading image...")
    raw_bytes = input_img.read_bytes()
    engine_used = "rembg-ai"

    if has_rembg():
        progress_cb(40, "กำลังลบพื้นหลังด้วย AI (rembg)...", "Removing background with AI (rembg)...")
        from rembg import remove

        out_bytes = remove(raw_bytes)
        fg = Image.open(io.BytesIO(out_bytes)).convert("RGBA")
    else:
        progress_cb(45, "กำลังลบพื้นหลังอัตโนมัติ (Smart Fallback)...", "Removing background (Smart Fallback)...")
        src = Image.open(io.BytesIO(raw_bytes))
        fg = _fallback_remove_bg(src)
        engine_used = "smart-fallback"

    progress_cb(78, "กำลังประกอบพื้นหลังและปรับความคมชัด...", "Compositing output image...")
    if bg_mode == "solid":
        rgb = _parse_hex_color(bg_color)
        canvas = Image.new("RGBA", fg.size, (*rgb, 255))
        canvas.alpha_composite(fg)
        result_img = canvas
    elif bg_mode == "gradient":
        c1 = _parse_hex_color(bg_color)
        c2 = _parse_hex_color(bg_color2)
        canvas = _make_gradient_bg(fg.size, c1, c2)
        canvas.alpha_composite(fg)
        result_img = canvas
    else:
        result_img = fg

    fmt = output_format.lower()
    if fmt == "jpeg":
        fmt = "jpg"
    if fmt not in ("png", "webp", "jpg"):
        fmt = "png"

    out_path = work_dir / f"{input_img.stem}_nobg.{fmt}"
    if fmt == "jpg":
        if result_img.mode == "RGBA":
            white = Image.new("RGB", result_img.size, (255, 255, 255))
            white.paste(result_img, mask=result_img.split()[3])
            white.save(out_path, format="JPEG", quality=92, optimize=True)
        else:
            result_img.convert("RGB").save(out_path, format="JPEG", quality=92, optimize=True)
    elif fmt == "webp":
        result_img.save(out_path, format="WEBP", quality=92)
    else:
        result_img.save(out_path, format="PNG", optimize=True)

    return {
        "output_path": out_path,
        "filename": out_path.name,
        "meta": {
            "engine": engine_used,
            "width": result_img.width,
            "height": result_img.height,
            "bg_mode": bg_mode,
            "format": fmt,
        },
    }


def convert_images_batch(
    input_files: List[Path],
    work_dir: Path,
    progress_cb: ProgressCb,
    target_format: str = "webp",
    quality: int = 85,
    max_width: Optional[int] = None,
    max_height: Optional[int] = None,
) -> Dict[str, Any]:
    fmt = target_format.lower()
    if fmt == "jpeg":
        fmt = "jpg"
    allowed = {"jpg", "png", "webp", "bmp", "ico", "gif"}
    if fmt not in allowed:
        fmt = "webp"

    quality = max(10, min(100, quality))
    total = len(input_files)
    converted: List[Path] = []
    total_orig = 0
    total_new = 0

    for idx, src in enumerate(input_files):
        pct = 10 + int(((idx + 1) / max(total, 1)) * 78)
        progress_cb(
            pct,
            f"กำลังแปลงรูปภาพ {idx + 1}/{total}...",
            f"Converting image {idx + 1}/{total}...",
        )
        total_orig += src.stat().st_size
        im = Image.open(src)

        if max_width or max_height:
            mw = max_width or im.width
            mh = max_height or im.height
            im.thumbnail((mw, mh), Image.Resampling.LANCZOS)

        # Strip numeric upload prefix like 000_
        clean_stem = src.stem[4:] if len(src.stem) > 4 and src.stem[:3].isdigit() and src.stem[3] == "_" else src.stem
        out_path = work_dir / f"{clean_stem}_{idx + 1}.{fmt}" if total > 1 else work_dir / f"{clean_stem}.{fmt}"

        if fmt == "jpg":
            if im.mode in ("RGBA", "LA", "P"):
                bg = Image.new("RGB", im.size, (255, 255, 255))
                rgba = im.convert("RGBA")
                bg.paste(rgba, mask=rgba.split()[3])
                bg.save(out_path, format="JPEG", quality=quality, optimize=True)
            else:
                im.convert("RGB").save(out_path, format="JPEG", quality=quality, optimize=True)
        elif fmt == "png":
            im.save(out_path, format="PNG", optimize=True)
        elif fmt == "webp":
            im.save(out_path, format="WEBP", quality=quality, method=4)
        elif fmt == "ico":
            im.convert("RGBA").save(out_path, format="ICO", sizes=[(256, 256), (128, 128), (64, 64), (32, 32), (16, 16)])
        elif fmt == "bmp":
            im.convert("RGB").save(out_path, format="BMP")
        elif fmt == "gif":
            im.convert("RGBA").save(out_path, format="GIF")

        total_new += out_path.stat().st_size
        converted.append(out_path)

    if len(converted) == 1:
        return {
            "output_path": converted[0],
            "filename": converted[0].name,
            "meta": {
                "count": 1,
                "format": fmt,
                "original_size": total_orig,
                "converted_size": total_new,
            },
        }

    progress_cb(92, "กำลังรวมรูปภาพทั้งหมดเป็น ZIP...", "Packaging images into ZIP...")
    zip_path = work_dir / f"converted_images_{fmt}.zip"
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in converted:
            zf.write(f, arcname=f.name)

    return {
        "output_path": zip_path,
        "filename": zip_path.name,
        "meta": {
            "count": len(converted),
            "format": fmt,
            "original_size": total_orig,
            "converted_size": total_new,
        },
    }
