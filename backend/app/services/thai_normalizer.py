"""
Thai PDF Text & DOCX Normalizer
Fixes classic Thai PDF extraction issues:
1. Legacy Thai Font Private Use Area (PUA U+F700 - U+F71A) glyph codes (Angsana/Cordia/Browallia/DB/PSL)
2. Split Sara Am (NIKHAHIT \u0E4D + SARA AA \u0E32 -> \u0E33) and swapped tone marks
3. Floating vowels & misplaced tone marks (reordering consonant + vowel + tone mark)
4. Spurious spaces inserted before Thai combining vowels/tone marks by PDF extractors
5. Enforcing clean Thai-compatible font bindings (ascii, hAnsi, cs, eastAsia) in .docx XML
"""

import re
from pathlib import Path
from typing import Dict

from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

# Legacy Windows/Mac Thai font PUA mapping -> Standard Unicode Thai
PUA_TO_UNICODE: Dict[str, str] = {
    "\uF700": "\u0E10",  # ฐ (sans base)
    "\uF701": "\u0E34",  # ิ (shifted left)
    "\uF702": "\u0E35",  # ี (shifted left)
    "\uF703": "\u0E36",  # ึ (shifted left)
    "\uF704": "\u0E37",  # ื (shifted left)
    "\uF705": "\u0E48",  # ่ (low, shifted left)
    "\uF706": "\u0E49",  # ้ (low, shifted left)
    "\uF707": "\u0E4A",  # ๊ (low, shifted left)
    "\uF708": "\u0E4B",  # ๋ (low, shifted left)
    "\uF709": "\u0E4C",  # ์ (low, shifted left)
    "\uF70A": "\u0E48",  # ่ (low)
    "\uF70B": "\u0E49",  # ้ (low)
    "\uF70C": "\u0E4A",  # ๊ (low)
    "\uF70D": "\u0E4B",  # ๋ (low)
    "\uF70E": "\u0E4C",  # ์ (low)
    "\uF70F": "\u0E0D",  # ญ (sans base)
    "\uF710": "\u0E31",  # ั (shifted left)
    "\uF711": "\u0E4D",  # ํ (shifted left)
    "\uF712": "\u0E47",  # ็ (shifted left)
    "\uF713": "\u0E48",  # ่ (high, shifted left)
    "\uF714": "\u0E49",  # ้ (high, shifted left)
    "\uF715": "\u0E4A",  # ๊ (high, shifted left)
    "\uF716": "\u0E4B",  # ๋ (high, shifted left)
    "\uF717": "\u0E4C",  # ์ (high, shifted left)
    "\uF718": "\u0E38",  # ุ (shifted down)
    "\uF719": "\u0E39",  # ู (shifted down)
    "\uF71A": "\u0E3A",  # ฺ (shifted down)
}

PUA_TABLE = str.maketrans(PUA_TO_UNICODE)

# Combining vowels and tone marks
ABOVE_BELOW_VOWELS = "\u0E31\u0E34\u0E35\u0E36\u0E37\u0E38\u0E39\u0E3A\u0E47"
TONE_MARKS = "\u0E48\u0E49\u0E4A\u0E4B\u0E4C\u0E4D\u0E4E"
ALL_COMBINING = ABOVE_BELOW_VOWELS + TONE_MARKS

# Regex patterns
RE_SPURIOUS_SPACE_BEFORE_COMBINING = re.compile(rf"([ก-ฮ])\s+([{ALL_COMBINING}])")
RE_SPURIOUS_SPACE_BEFORE_SARA_AM = re.compile(r"([ก-ฮ])\s+(\u0E33)")
RE_TONE_BEFORE_VOWEL = re.compile(rf"([{TONE_MARKS}])([{ABOVE_BELOW_VOWELS}])")
RE_NIKHAHIT_SARA_AA = re.compile(r"\u0E4D([\u0E48-\u0E4B]?)\u0E32")
RE_TONE_NIKHAHIT_SARA_AA = re.compile(r"([\u0E48-\u0E4B])\u0E4D\u0E32")
RE_DUPLICATE_VOWEL_TONE = re.compile(rf"([{ALL_COMBINING}])\1+")
RE_SARA_E_DOUBLE = re.compile(r"\u0E40\u0E40")  # เเ -> แ


def normalize_thai_text(text: str) -> str:
    """Normalize Thai text extracted from PDFs to eliminate floating vowels & broken glyphs."""
    if not text:
        return text

    # 1. Translate legacy PUA glyphs to standard Unicode
    result = text.translate(PUA_TABLE)

    # 2. Remove zero-width artifacts sometimes injected by PDFs
    result = result.replace("\u200B", "").replace("\uFEFF", "")

    # 3. Fix double Sara E (เเ -> แ)
    result = RE_SARA_E_DOUBLE.sub("\u0E41", result)

    # 4. Remove accidental spaces between Thai consonant and combining marks / Sara Am
    result = RE_SPURIOUS_SPACE_BEFORE_COMBINING.sub(r"\1\2", result)
    result = RE_SPURIOUS_SPACE_BEFORE_SARA_AM.sub(r"\1\2", result)

    # 5. Fix split Sara Am (ํ + [tone] + า -> [tone] + ำ)
    result = RE_TONE_NIKHAHIT_SARA_AA.sub("\\1\u0E33", result)
    result = RE_NIKHAHIT_SARA_AA.sub("\\1\u0E33", result)

    # 6. Fix wrong order: tone mark placed before above/below vowel (e.g. ก้ี -> กี้)
    result = RE_TONE_BEFORE_VOWEL.sub(r"\2\1", result)

    # 7. Deduplicate repeated combining marks (e.g. กี่ี่ -> กี่)
    result = RE_DUPLICATE_VOWEL_TONE.sub(r"\1", result)

    return result


def is_garbled_thai_text(text: str) -> bool:
    """Detect whether extracted PDF page text is empty or severely garbled (needs OCR)."""
    cleaned = text.strip()
    if len(cleaned) < 15:
        return True

    # Count replacement chars, CID artifacts, or excessive PUA/control characters
    bad_chars = cleaned.count("\uFFFD") + len(re.findall(r"\(cid:\d+\)", cleaned))
    non_printable = sum(1 for ch in cleaned if ord(ch) < 32 and ch not in "\n\r\t")
    if (bad_chars + non_printable) / max(len(cleaned), 1) > 0.12:
        return True

    return False


def _set_run_font(run, font_name: str) -> None:
    run.font.name = font_name
    rPr = run._r.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    rFonts.set(qn("w:ascii"), font_name)
    rFonts.set(qn("w:hAnsi"), font_name)
    rFonts.set(qn("w:cs"), font_name)
    rFonts.set(qn("w:eastAsia"), font_name)


def normalize_docx_thai(
    docx_path: Path,
    font_name: str = "Sarabun",
    fix_floating_vowels: bool = True,
    enforce_thai_font: bool = True,
) -> Dict[str, int]:
    """Post-process a .docx file to normalize Thai text and enforce clean Thai font bindings."""
    doc = Document(str(docx_path))
    fixed_runs = 0
    total_runs = 0

    def process_paragraph(para) -> None:
        nonlocal fixed_runs, total_runs
        for run in para.runs:
            total_runs += 1
            if fix_floating_vowels and run.text:
                normalized = normalize_thai_text(run.text)
                if normalized != run.text:
                    run.text = normalized
                    fixed_runs += 1
            if enforce_thai_font and run.text and any("\u0E00" <= c <= "\u0E7F" for c in run.text):
                _set_run_font(run, font_name)

    for para in doc.paragraphs:
        process_paragraph(para)

    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                for para in cell.paragraphs:
                    process_paragraph(para)

    for section in doc.sections:
        for para in section.header.paragraphs:
            process_paragraph(para)
        for para in section.footer.paragraphs:
            process_paragraph(para)

    doc.save(str(docx_path))
    return {"total_runs": total_runs, "fixed_runs": fixed_runs}
