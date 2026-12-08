"""
Office / Document -> PDF Engine
- Primary: LibreOffice Headless (`soffice --headless --convert-to pdf`) for full Word/Excel/PowerPoint/HTML fidelity
- Fallback (when LibreOffice is not installed locally): Pure-Python PDF rendering with Thai font support for DOCX, XLSX, MD, TXT, HTML
"""

import html
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any, Callable, Dict, List

import markdown as md_lib
from docx import Document
from openpyxl import load_workbook
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from reportlab.lib import colors

from app.services.pdf_tools import _find_thai_font_path

ProgressCb = Callable[[int, str, str], None]


def has_libreoffice() -> bool:
    return shutil.which("soffice") is not None or shutil.which("libreoffice") is not None


def _get_libreoffice_cmd() -> str:
    return shutil.which("soffice") or shutil.which("libreoffice") or "soffice"


def _register_thai_reportlab_font() -> str:
    font_path = _find_thai_font_path()
    if font_path and font_path.lower().endswith(".ttf"):
        font_name = "ThaiUniversal"
        if font_name not in pdfmetrics.getRegisteredFontNames():
            pdfmetrics.registerFont(TTFont(font_name, font_path))
        return font_name
    return "Helvetica"


def _render_lines_to_pdf(
    output_pdf: Path,
    paragraphs: List[str],
    tables: List[List[List[str]]] | None = None,
) -> None:
    font_name = _register_thai_reportlab_font()
    doc = SimpleDocTemplate(
        str(output_pdf),
        pagesize=A4,
        leftMargin=2 * cm,
        rightMargin=2 * cm,
        topMargin=2 * cm,
        bottomMargin=2 * cm,
    )
    styles = getSampleStyleSheet()
    body_style = ParagraphStyle(
        "ThaiBody",
        parent=styles["Normal"],
        fontName=font_name,
        fontSize=11,
        leading=17,
        spaceAfter=6,
    )
    heading_style = ParagraphStyle(
        "ThaiHeading",
        parent=styles["Heading2"],
        fontName=font_name,
        fontSize=15,
        leading=21,
        spaceBefore=10,
        spaceAfter=8,
    )

    story = []
    for text in paragraphs:
        stripped = text.strip()
        if not stripped:
            story.append(Spacer(1, 6))
            continue
        escaped = html.escape(stripped)
        if stripped.startswith("# "):
            story.append(Paragraph(html.escape(stripped[2:]), heading_style))
        else:
            story.append(Paragraph(escaped, body_style))

    for tbl_data in tables or []:
        if not tbl_data:
            continue
        wrapped = [
            [Paragraph(html.escape(str(cell or "")), body_style) for cell in row]
            for row in tbl_data
        ]
        t = Table(wrapped, repeatRows=1)
        t.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#eef2ff")),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("PADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        story.append(Spacer(1, 8))
        story.append(t)
        story.append(Spacer(1, 10))

    if not story:
        story.append(Paragraph("(Empty Document)", body_style))

    doc.build(story)


def convert_office_to_pdf(
    input_file: Path,
    work_dir: Path,
    progress_cb: ProgressCb,
) -> Dict[str, Any]:
    ext = input_file.suffix.lower()
    output_pdf = work_dir / f"{input_file.stem}.pdf"

    # 1. Use LibreOffice if installed (best quality for .docx, .xlsx, .pptx, .odt, .rtf)
    if has_libreoffice() and ext in (".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".odt", ".ods", ".odp", ".rtf", ".html", ".htm"):
        progress_cb(30, "กำลังแปลงเอกสารด้วย LibreOffice...", "Converting document with LibreOffice...")
        cmd = [
            _get_libreoffice_cmd(),
            "--headless",
            "--convert-to",
            "pdf",
            "--outdir",
            str(work_dir),
            str(input_file),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        if proc.returncode == 0 and output_pdf.exists():
            return {
                "output_path": output_pdf,
                "filename": output_pdf.name,
                "meta": {"engine": "libreoffice", "source_ext": ext},
            }

    # 2. Pure-Python fallback for local Windows without LibreOffice
    progress_cb(45, "กำลังแปลงเอกสารเป็น PDF (Python Engine)...", "Converting document to PDF (Python Engine)...")

    if ext == ".docx":
        doc = Document(str(input_file))
        paragraphs = [p.text for p in doc.paragraphs]
        tables = [[[cell.text.strip() for cell in row.cells] for row in tbl.rows] for tbl in doc.tables]
        _render_lines_to_pdf(output_pdf, paragraphs, tables)
    elif ext == ".xlsx":
        wb = load_workbook(str(input_file), data_only=True)
        paragraphs = []
        tables = []
        for sheet in wb.worksheets:
            paragraphs.append(f"# {sheet.title}")
            rows = [[str(c) if c is not None else "" for c in row] for row in sheet.iter_rows(values_only=True)]
            non_empty = [r for r in rows if any(cell.strip() for cell in r)]
            if non_empty:
                tables.append(non_empty[:200])
        _render_lines_to_pdf(output_pdf, paragraphs, tables)
    elif ext in (".md", ".markdown"):
        raw = input_file.read_text(encoding="utf-8", errors="replace")
        rendered_html = md_lib.markdown(raw)
        plain = re.sub(r"<[^>]+>", "", rendered_html)
        _render_lines_to_pdf(output_pdf, plain.splitlines())
    elif ext in (".html", ".htm"):
        raw = input_file.read_text(encoding="utf-8", errors="replace")
        plain = re.sub(r"<(script|style).*?>.*?</\1>", "", raw, flags=re.S | re.I)
        plain = re.sub(r"<[^>]+>", "\n", plain)
        _render_lines_to_pdf(output_pdf, [line for line in plain.splitlines() if line.strip()])
    elif ext == ".txt":
        raw = input_file.read_text(encoding="utf-8", errors="replace")
        _render_lines_to_pdf(output_pdf, raw.splitlines())
    else:
        raise ValueError(
            f"ไฟล์สกุล {ext} ต้องใช้ LibreOffice บนเซิร์ฟเวอร์ (รองรับเต็มรูปแบบเมื่อ Deploy ด้วย Docker)"
        )

    return {
        "output_path": output_pdf,
        "filename": output_pdf.name,
        "meta": {"engine": "python-fallback", "source_ext": ext},
    }
