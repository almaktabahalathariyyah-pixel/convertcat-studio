"""
Backend PDF Power Tools:
- PDF -> Images (JPG / PNG, custom DPI, zipped)
- Compress PDF (low / medium / high)
- Protect PDF (password encryption) & Unlock PDF
- Watermark PDF (Thai / English text watermark with opacity & rotation)
"""

import gc
import io
import zipfile
from pathlib import Path
from typing import Any, Callable, Dict, Optional

import fitz  # PyMuPDF
from PIL import Image, ImageDraw, ImageFont
from pypdf import PdfReader, PdfWriter

ProgressCb = Callable[[int, str, str], None]


def pdf_to_images(
    input_pdf: Path,
    work_dir: Path,
    progress_cb: ProgressCb,
    fmt: str = "png",
    dpi: int = 150,
    quality: int = 90,
) -> Dict[str, Any]:
    fmt = fmt.lower()
    if fmt not in ("png", "jpg", "jpeg", "webp"):
        fmt = "png"
    ext = "jpg" if fmt == "jpeg" else fmt
    dpi = max(72, min(300, dpi))

    doc = fitz.open(str(input_pdf))
    total = len(doc)
    if total == 0:
        doc.close()
        raise ValueError("PDF has no pages")

    out_files = []
    for idx in range(total):
        pct = 10 + int(((idx + 1) / total) * 75)
        progress_cb(
            pct,
            f"กำลังแปลงหน้า {idx + 1}/{total} เป็นรูปภาพ...",
            f"Rendering page {idx + 1}/{total} to image...",
        )
        pix = doc[idx].get_pixmap(dpi=dpi)
        img = Image.frombytes("RGB" if pix.n < 4 else "RGBA", [pix.width, pix.height], pix.samples)
        page_file = work_dir / f"{input_pdf.stem}_page_{idx + 1:03d}.{ext}"
        if ext == "jpg":
            img.convert("RGB").save(page_file, format="JPEG", quality=quality, optimize=True)
        elif ext == "webp":
            img.save(page_file, format="WEBP", quality=quality)
        else:
            img.save(page_file, format="PNG", optimize=True)
        img.close()
        pix = None
        if idx % 5 == 4:
            gc.collect()
        out_files.append(page_file)

    doc.close()

    if len(out_files) == 1:
        return {
            "output_path": out_files[0],
            "filename": out_files[0].name,
            "meta": {"total_pages": 1, "format": ext, "dpi": dpi},
        }

    progress_cb(90, "กำลังรวมรูปภาพเป็นไฟล์ ZIP...", "Packaging images into ZIP...")
    zip_path = work_dir / f"{input_pdf.stem}_images.zip"
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in out_files:
            zf.write(f, arcname=f.name)

    return {
        "output_path": zip_path,
        "filename": zip_path.name,
        "meta": {"total_pages": total, "format": ext, "dpi": dpi},
    }


def compress_pdf(
    input_pdf: Path,
    output_pdf: Path,
    progress_cb: ProgressCb,
    level: str = "medium",  # low | medium | high
) -> Dict[str, Any]:
    progress_cb(15, "กำลังวิเคราะห์โครงสร้าง PDF...", "Analyzing PDF structure...")
    orig_size = input_pdf.stat().st_size

    quality_map = {"low": 82, "medium": 62, "high": 42}
    scale_map = {"low": 1.0, "medium": 0.85, "high": 0.68}
    jpeg_quality = quality_map.get(level, 62)
    scale = scale_map.get(level, 0.85)

    doc = fitz.open(str(input_pdf))
    total = len(doc)
    recompressed_images = 0

    for idx in range(total):
        pct = 20 + int(((idx + 1) / max(total, 1)) * 65)
        progress_cb(
            pct,
            f"กำลังบีบอัดหน้า {idx + 1}/{total}...",
            f"Compressing page {idx + 1}/{total}...",
        )
        page = doc[idx]
        for img_info in page.get_images(full=True):
            xref = img_info[0]
            try:
                base_img = doc.extract_image(xref)
                img_bytes = base_img["image"]
                im = Image.open(io.BytesIO(img_bytes))
                if im.mode in ("RGBA", "P"):
                    im = im.convert("RGB")
                if scale < 1.0 and min(im.width, im.height) > 400:
                    im = im.resize(
                        (max(1, int(im.width * scale)), max(1, int(im.height * scale))),
                        Image.Resampling.LANCZOS,
                    )
                buf = io.BytesIO()
                im.save(buf, format="JPEG", quality=jpeg_quality, optimize=True)
                if len(buf.getvalue()) < len(img_bytes):
                    page.replace_image(xref, stream=buf.getvalue())
                    recompressed_images += 1
            except Exception:
                continue

    progress_cb(90, "กำลังบันทึกไฟล์ PDF ที่บีบอัดแล้ว...", "Saving compressed PDF...")
    doc.save(str(output_pdf), garbage=4, deflate=True, clean=True)
    doc.close()

    new_size = output_pdf.stat().st_size
    saved_pct = round((1 - (new_size / max(orig_size, 1))) * 100, 1)

    return {
        "output_path": output_pdf,
        "filename": f"{input_pdf.stem}_compressed.pdf",
        "meta": {
            "original_size": orig_size,
            "compressed_size": new_size,
            "saved_percent": max(0.0, saved_pct),
            "level": level,
            "recompressed_images": recompressed_images,
        },
    }


def protect_or_unlock_pdf(
    input_pdf: Path,
    output_pdf: Path,
    progress_cb: ProgressCb,
    mode: str = "protect",  # protect | unlock
    password: str = "",
) -> Dict[str, Any]:
    if not password:
        raise ValueError("Password is required")

    progress_cb(30, "กำลังอ่านไฟล์ PDF...", "Reading PDF...")
    reader = PdfReader(str(input_pdf))

    if mode == "unlock":
        if reader.is_encrypted:
            ok = reader.decrypt(password)
            if ok == 0:
                raise ValueError("รหัสผ่านไม่ถูกต้อง / Incorrect password")
        writer = PdfWriter()
        for page in reader.pages:
            writer.add_page(page)
        progress_cb(80, "กำลังปลดล็อกไฟล์ PDF...", "Unlocking PDF...")
        with output_pdf.open("wb") as f:
            writer.write(f)
        return {
            "output_path": output_pdf,
            "filename": f"{input_pdf.stem}_unlocked.pdf",
            "meta": {"mode": "unlock", "pages": len(reader.pages)},
        }

    writer = PdfWriter()
    for page in reader.pages:
        writer.add_page(page)
    progress_cb(75, "กำลังเข้ารหัสล็อก PDF...", "Encrypting PDF...")
    writer.encrypt(user_password=password, owner_password=password, algorithm="AES-256")
    with output_pdf.open("wb") as f:
        writer.write(f)
    return {
        "output_path": output_pdf,
        "filename": f"{input_pdf.stem}_protected.pdf",
        "meta": {"mode": "protect", "pages": len(reader.pages)},
    }


def _find_thai_font_path() -> Optional[str]:
    candidates = [
        "C:/Windows/Fonts/tahoma.ttf",
        "C:/Windows/Fonts/leelawui.ttf",
        "C:/Windows/Fonts/angsana.ttc",
        "/usr/share/fonts/truetype/tlwg/Sarabun-Regular.ttf",
        "/usr/share/fonts/truetype/noto/NotoSansThai-Regular.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for p in candidates:
        if Path(p).exists():
            return p
    return None


def watermark_pdf(
    input_pdf: Path,
    output_pdf: Path,
    progress_cb: ProgressCb,
    text: str = "CONFIDENTIAL",
    opacity: float = 0.25,
    font_size: int = 44,
    angle: int = 35,
) -> Dict[str, Any]:
    progress_cb(20, "กำลังสร้างลายน้ำ...", "Generating watermark...")
    doc = fitz.open(str(input_pdf))
    total = len(doc)
    opacity = max(0.05, min(0.95, opacity))
    font_path = _find_thai_font_path()

    # Render watermark as a crisp transparent PNG so Thai vowels & rotation render identically everywhere
    wm_canvas = Image.new("RGBA", (1200, 1200), (255, 255, 255, 0))
    draw = ImageDraw.Draw(wm_canvas)
    try:
        pil_font = ImageFont.truetype(font_path, size=font_size * 2) if font_path else ImageFont.load_default()
    except Exception:
        pil_font = ImageFont.load_default()

    bbox = draw.textbbox((0, 0), text, font=pil_font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    alpha = int(255 * opacity)
    draw.text(((1200 - tw) / 2, (1200 - th) / 2), text, fill=(100, 116, 139, alpha), font=pil_font)
    rotated = wm_canvas.rotate(angle, resample=Image.Resampling.BICUBIC, expand=False)
    wm_buf = io.BytesIO()
    rotated.save(wm_buf, format="PNG")
    wm_bytes = wm_buf.getvalue()

    for idx in range(total):
        pct = 30 + int(((idx + 1) / max(total, 1)) * 60)
        progress_cb(
            pct,
            f"กำลังประทับลายน้ำหน้า {idx + 1}/{total}...",
            f"Applying watermark to page {idx + 1}/{total}...",
        )
        page = doc[idx]
        rect = page.rect
        side = min(rect.width, rect.height) * 0.85
        cx, cy = rect.width / 2, rect.height / 2
        target = fitz.Rect(cx - side / 2, cy - side / 2, cx + side / 2, cy + side / 2)
        page.insert_image(target, stream=wm_bytes, overlay=True)

    doc.save(str(output_pdf), deflate=True)
    doc.close()
    return {
        "output_path": output_pdf,
        "filename": f"{input_pdf.stem}_watermarked.pdf",
        "meta": {"total_pages": total, "watermark_text": text},
    }
