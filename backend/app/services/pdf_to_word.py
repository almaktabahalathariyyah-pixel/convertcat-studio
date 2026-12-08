"""
Thai PDF -> Word (.docx) Engine
- Per-page Auto-OCR detection (distinguishes native text pages vs scanned/garbled pages)
- Layout & font preservation via pdf2docx for native pages
- Thai floating-vowel & PUA glyph normalization + Sarabun / TH Sarabun New font binding
- Local Free OCR (Tesseract tha+eng / RapidOCR / EasyOCR) + Optional Gemini Vision AI OCR
"""

import io
import shutil
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

import fitz  # PyMuPDF
from docx import Document
from docx.shared import Inches, Pt
from pdf2docx import Converter

from app.config import settings
from app.services.thai_normalizer import (
    _set_run_font,
    is_garbled_thai_text,
    normalize_docx_thai,
    normalize_thai_text,
)

ProgressCb = Callable[[int, str, str], None]

_easyocr_reader = None
_rapidocr_engine = None


def detect_ocr_engines() -> Dict[str, bool]:
    tesseract_ok = shutil.which("tesseract") is not None
    rapidocr_ok = False
    easyocr_ok = False
    try:
        import rapidocr_onnxruntime  # noqa: F401
        rapidocr_ok = True
    except ImportError:
        pass
    try:
        import easyocr  # noqa: F401
        easyocr_ok = True
    except ImportError:
        pass
    return {
        "tesseract": tesseract_ok,
        "rapidocr": rapidocr_ok,
        "easyocr": easyocr_ok,
        "gemini_env_configured": bool(settings.gemini_api_key),
    }


def _ocr_image_local(image_bytes: bytes) -> str:
    """Run local free OCR (Tesseract tha+eng -> EasyOCR th+en -> RapidOCR)."""
    global _easyocr_reader, _rapidocr_engine

    # 1. Tesseract (best Thai support in Docker/Linux/Windows when installed)
    if shutil.which("tesseract"):
        try:
            import pytesseract
            from PIL import Image

            img = Image.open(io.BytesIO(image_bytes))
            try:
                text = pytesseract.image_to_string(img, lang="tha+eng")
            except Exception:
                text = pytesseract.image_to_string(img, lang="eng")
            return normalize_thai_text(text)
        except Exception:
            pass

    # 2. EasyOCR (native Thai + English support)
    try:
        import easyocr

        if _easyocr_reader is None:
            _easyocr_reader = easyocr.Reader(["th", "en"], gpu=False, verbose=False)
        results = _easyocr_reader.readtext(image_bytes, detail=0, paragraph=True)
        return normalize_thai_text("\n".join(results))
    except ImportError:
        pass
    except Exception:
        pass

    # 3. RapidOCR (lightweight ONNX fallback)
    try:
        from rapidocr_onnxruntime import RapidOCR

        if _rapidocr_engine is None:
            _rapidocr_engine = RapidOCR()
        result, _ = _rapidocr_engine(image_bytes)
        if result:
            lines = [item[1] for item in result if len(item) >= 2]
            return normalize_thai_text("\n".join(lines))
    except ImportError:
        pass
    except Exception:
        pass

    return ""


def _ocr_image_gemini(image_bytes: bytes, api_key: str) -> str:
    """High-accuracy Thai + table OCR via Gemini Vision API."""
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    prompt = (
        "Extract ALL text from this document page image accurately in Thai and English. "
        "Preserve headings, paragraphs, bullet lists, and Markdown tables (| col | col |). "
        "Fix any broken Thai vowels or tone marks. Output ONLY the extracted document content, no commentary."
    )
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=[
            types.Part.from_bytes(data=image_bytes, mime_type="image/png"),
            prompt,
        ],
    )
    return normalize_thai_text(response.text or "")


def _append_markdown_like_text(doc: Document, text: str, font_name: str) -> None:
    """Append OCR text (including basic Markdown headings & tables) into a python-docx Document."""
    lines = text.splitlines()
    table_buffer: List[List[str]] = []

    def flush_table() -> None:
        if not table_buffer:
            return
        max_cols = max(len(r) for r in table_buffer)
        if max_cols == 0:
            table_buffer.clear()
            return
        tbl = doc.add_table(rows=len(table_buffer), cols=max_cols)
        tbl.style = "Table Grid"
        for r_idx, row_cells in enumerate(table_buffer):
            for c_idx in range(max_cols):
                val = row_cells[c_idx] if c_idx < len(row_cells) else ""
                p = tbl.cell(r_idx, c_idx).paragraphs[0]
                run = p.add_run(val)
                run.font.size = Pt(11)
                if r_idx == 0:
                    run.bold = True
                _set_run_font(run, font_name)
        table_buffer.clear()

    for raw_line in lines:
        line = raw_line.strip()
        if line.startswith("|") and line.endswith("|"):
            inner = [c.strip() for c in line.strip("|").split("|")]
            # Skip markdown separator row like |---|---|
            if all(set(c) <= set("-: ") for c in inner):
                continue
            table_buffer.append(inner)
            continue

        flush_table()
        if not line:
            continue

        if line.startswith("### "):
            p = doc.add_heading(level=3)
            run = p.add_run(line[4:])
            _set_run_font(run, font_name)
        elif line.startswith("## "):
            p = doc.add_heading(level=2)
            run = p.add_run(line[3:])
            _set_run_font(run, font_name)
        elif line.startswith("# "):
            p = doc.add_heading(level=1)
            run = p.add_run(line[2:])
            _set_run_font(run, font_name)
        else:
            p = doc.add_paragraph()
            run = p.add_run(line)
            run.font.size = Pt(12)
            _set_run_font(run, font_name)

    flush_table()


def parse_page_range(page_range: str, total_pages: int) -> List[int]:
    """Parse 1-based page range string like '1-3, 5, 8-10' into sorted unique 0-based indices."""
    raw = (page_range or "").strip()
    if not raw:
        return list(range(total_pages))

    indices = set()
    for part in raw.split(","):
        token = part.strip()
        if not token:
            continue
        if "-" in token:
            bounds = token.split("-", 1)
            try:
                start = max(1, int(bounds[0].strip()))
                end = min(total_pages, int(bounds[1].strip()))
                for p in range(start, end + 1):
                    indices.add(p - 1)
            except ValueError:
                continue
        else:
            try:
                p = int(token)
                if 1 <= p <= total_pages:
                    indices.add(p - 1)
            except ValueError:
                continue

    result = sorted(indices)
    if not result:
        raise ValueError(f"ไม่พบหน้าที่ระบุในช่วง '{raw}' (ไฟล์นี้มีทั้งหมด {total_pages} หน้า)")
    return result


def convert_pdf_to_word(
    input_pdf: Path,
    output_docx: Path,
    progress_cb: ProgressCb,
    ocr_mode: str = "auto",  # "auto" | "force" | "off"
    fix_thai_vowels: bool = True,
    font_name: str = "Sarabun",
    use_gemini_ocr: bool = False,
    gemini_api_key: Optional[str] = None,
    page_range: str = "",
) -> Dict[str, Any]:
    """Convert PDF to Word (.docx) with Thai normalization, optional page range, and automatic OCR."""
    progress_cb(10, "กำลังวิเคราะห์หน้าเอกสาร PDF...", "Analyzing PDF pages...")

    pdf_doc = fitz.open(str(input_pdf))
    total_doc_pages = len(pdf_doc)
    if total_doc_pages == 0:
        pdf_doc.close()
        raise ValueError("PDF file has no pages")

    selected_indices = parse_page_range(page_range, total_doc_pages)
    total_pages = len(selected_indices)

    # If user selected a subset of pages, slice into a lightweight temp PDF first
    working_pdf = input_pdf
    if len(selected_indices) < total_doc_pages:
        sliced_path = output_docx.parent / f"{input_pdf.stem}_sliced.pdf"
        sliced_doc = fitz.open()
        for idx in selected_indices:
            sliced_doc.insert_pdf(pdf_doc, from_page=idx, to_page=idx)
        sliced_doc.save(str(sliced_path))
        sliced_doc.close()
        pdf_doc.close()
        working_pdf = sliced_path
        pdf_doc = fitz.open(str(working_pdf))

    scanned_pages: List[int] = []
    native_pages: List[int] = []

    for idx in range(total_pages):
        page = pdf_doc[idx]
        text = page.get_text("text") or ""
        if ocr_mode == "force":
            scanned_pages.append(idx)
        elif ocr_mode == "off":
            native_pages.append(idx)
        else:
            if is_garbled_thai_text(text):
                scanned_pages.append(idx)
            else:
                native_pages.append(idx)

    effective_gemini_key = (gemini_api_key or "").strip() or settings.gemini_api_key
    ocr_engine_used = "none"

    # Case 1: All pages have usable native text -> use pdf2docx for best layout/font fidelity
    if not scanned_pages:
        progress_cb(30, "กำลังแปลงเลย์เอาต์และฟอนต์เป็น Word...", "Converting layout & fonts to Word...")
        pdf_doc.close()
        cv = Converter(str(working_pdf))
        try:
            cv.convert(str(output_docx), start=0, end=None)
        finally:
            cv.close()

        progress_cb(78, "กำลังแก้สระลอยและจัดฟอนต์ภาษาไทย...", "Fixing Thai floating vowels & fonts...")
        norm_stats = normalize_docx_thai(
            output_docx,
            font_name=font_name,
            fix_floating_vowels=fix_thai_vowels,
            enforce_thai_font=True,
        )
        return {
            "output_path": output_docx,
            "filename": f"{input_pdf.stem}.docx",
            "meta": {
                "total_pages": total_pages,
                "ocr_pages": 0,
                "native_pages": total_pages,
                "ocr_engine": "none",
                "fixed_thai_runs": norm_stats["fixed_runs"],
                "font_applied": font_name,
            },
        }

    # Case 2: Has scanned pages (all or mixed) -> build page-by-page DOCX with OCR for scanned pages
    doc = Document()
    for section in doc.sections:
        section.top_margin = Inches(0.8)
        section.bottom_margin = Inches(0.8)
        section.left_margin = Inches(0.85)
        section.right_margin = Inches(0.85)

    ocr_pages_count = 0
    for idx in range(total_pages):
        pct = 15 + int(((idx + 1) / total_pages) * 75)
        page = pdf_doc[idx]

        if idx in scanned_pages:
            progress_cb(
                pct,
                f"กำลังทำ OCR หน้าสแกน {idx + 1}/{total_pages}...",
                f"Running OCR on scanned page {idx + 1}/{total_pages}...",
            )
            pix = page.get_pixmap(dpi=250)
            img_bytes = pix.tobytes("png")

            extracted = ""
            if use_gemini_ocr and effective_gemini_key:
                try:
                    extracted = _ocr_image_gemini(img_bytes, effective_gemini_key)
                    ocr_engine_used = "gemini-vision"
                except Exception:
                    extracted = _ocr_image_local(img_bytes)
                    ocr_engine_used = "local-fallback"
            else:
                extracted = _ocr_image_local(img_bytes)
                if extracted:
                    ocr_engine_used = "local-ocr"

            if extracted.strip():
                _append_markdown_like_text(doc, extracted, font_name)
                ocr_pages_count += 1
            else:
                # Preserve page image inside Word if no OCR text could be extracted
                p = doc.add_paragraph()
                run = p.add_run()
                run.add_picture(io.BytesIO(img_bytes), width=Inches(6.5))
                if ocr_engine_used == "none":
                    ocr_engine_used = "image-embedded"
        else:
            progress_cb(
                pct,
                f"กำลังดึงข้อความภาษาไทยหน้า {idx + 1}/{total_pages}...",
                f"Extracting Thai text from page {idx + 1}/{total_pages}...",
            )
            raw_text = page.get_text("text") or ""
            clean_text = normalize_thai_text(raw_text) if fix_thai_vowels else raw_text
            _append_markdown_like_text(doc, clean_text, font_name)

        if idx < total_pages - 1:
            doc.add_page_break()

    pdf_doc.close()
    doc.save(str(output_docx))

    progress_cb(94, "กำลังปรับแต่งฟอนต์และสระภาษาไทยขั้นสุดท้าย...", "Finalizing Thai typography...")
    norm_stats = normalize_docx_thai(
        output_docx,
        font_name=font_name,
        fix_floating_vowels=fix_thai_vowels,
        enforce_thai_font=True,
    )

    return {
        "output_path": output_docx,
        "filename": f"{input_pdf.stem}.docx",
        "meta": {
            "total_pages": total_pages,
            "ocr_pages": ocr_pages_count,
            "native_pages": len(native_pages),
            "ocr_engine": ocr_engine_used,
            "fixed_thai_runs": norm_stats["fixed_runs"],
            "font_applied": font_name,
        },
    }
