import io
import time
import wave
from pathlib import Path

import fitz
from docx import Document
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import app
from app.services.thai_normalizer import is_garbled_thai_text, normalize_thai_text

client = TestClient(app)


def _poll_job(job_id: str, timeout: float = 30.0) -> dict:
    deadline = time.time() + timeout
    while time.time() < deadline:
        res = client.get(f"/api/jobs/{job_id}")
        assert res.status_code == 200
        data = res.json()
        if data["status"] in ("completed", "failed"):
            return data
        time.sleep(0.2)
    raise TimeoutError(f"Job {job_id} did not finish within {timeout}s")


def _make_sample_pdf(text: str = "Hello ConvertCat Studio") -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 100), text, fontsize=16)
    buf = doc.tobytes()
    doc.close()
    return buf


def _make_sample_png() -> bytes:
    img = Image.new("RGB", (200, 200), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.ellipse((50, 50, 150, 150), fill=(239, 68, 68))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_sample_wav() -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(16000)
        wf.writeframes(b"\x00\x00" * 8000)  # 0.5 sec silence
    return buf.getvalue()


def test_thai_normalizer_pua_and_floating_vowels():
    # Legacy PUA glyphs (shifted tone marks and vowels)
    pua_sample = "ก\uF702\uF713"  # ก + ี(shifted) + ่(shifted) -> กี่
    assert normalize_thai_text(pua_sample) == "กี่"

    # Split Sara Am: ข + ํ + า -> ขำ
    assert normalize_thai_text("ข\u0E4D\u0E32") == "ขำ"

    # Tone mark before above vowel: ก + ้ + ี -> กี้
    assert normalize_thai_text("ก\u0E49\u0E35") == "กี้"

    # Spurious space before combining mark
    assert normalize_thai_text("สวัสด ีครับ") == "สวัสดีครับ"

    # Double Sara E -> Sara Ae
    assert normalize_thai_text("เเม่") == "แม่"

    # Garbled detection
    assert is_garbled_thai_text("") is True
    assert is_garbled_thai_text("นี่คือข้อความภาษาไทยปกติที่อ่านได้ชัดเจนมากครับ") is False


def test_health_endpoint():
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert "engines" in body
    assert body["file_ttl_minutes"] == 30


def test_pdf_to_word_and_delete():
    pdf_bytes = _make_sample_pdf("ConvertCat Studio PDF to Word Test")
    res = client.post(
        "/api/pdf/to-word",
        files={"file": ("sample.pdf", pdf_bytes, "application/pdf")},
        data={"ocr_mode": "auto", "fix_thai_vowels": "true", "font_name": "Sarabun"},
    )
    assert res.status_code == 200
    job_id = res.json()["job_id"]
    done = _poll_job(job_id)
    assert done["status"] == "completed", done.get("error")
    assert done["filename"].endswith(".docx")

    dl = client.get(done["download_url"])
    assert dl.status_code == 200
    assert len(dl.content) > 500

    # Immediate delete
    del_res = client.delete(f"/api/jobs/{job_id}")
    assert del_res.status_code == 200
    assert client.get(f"/api/jobs/{job_id}").status_code == 404


def test_pdf_to_images_compress_watermark_security():
    pdf_bytes = _make_sample_pdf("PDF Power Tools Test Page")

    # PDF -> PNG
    r1 = client.post(
        "/api/pdf/to-images",
        files={"file": ("doc.pdf", pdf_bytes, "application/pdf")},
        data={"fmt": "png", "dpi": "100"},
    )
    assert _poll_job(r1.json()["job_id"])["status"] == "completed"

    # Compress PDF
    r2 = client.post(
        "/api/pdf/compress",
        files={"file": ("doc.pdf", pdf_bytes, "application/pdf")},
        data={"level": "medium"},
    )
    assert _poll_job(r2.json()["job_id"])["status"] == "completed"

    # Watermark PDF
    r3 = client.post(
        "/api/pdf/watermark",
        files={"file": ("doc.pdf", pdf_bytes, "application/pdf")},
        data={"text": "ลับมาก / CONFIDENTIAL", "opacity": "0.3"},
    )
    assert _poll_job(r3.json()["job_id"])["status"] == "completed"

    # Protect -> Unlock PDF
    r4 = client.post(
        "/api/pdf/security",
        files={"file": ("doc.pdf", pdf_bytes, "application/pdf")},
        data={"mode": "protect", "password": "secret123"},
    )
    done4 = _poll_job(r4.json()["job_id"])
    assert done4["status"] == "completed"
    locked_bytes = client.get(done4["download_url"]).content

    r5 = client.post(
        "/api/pdf/security",
        files={"file": ("locked.pdf", locked_bytes, "application/pdf")},
        data={"mode": "unlock", "password": "secret123"},
    )
    assert _poll_job(r5.json()["job_id"])["status"] == "completed"


def test_office_docx_to_pdf():
    doc = Document()
    doc.add_heading("รายงานทดสอบภาษาไทย", level=1)
    doc.add_paragraph("ทดสอบการแปลง Word เป็น PDF ด้วย ConvertCat Studio")
    buf = io.BytesIO()
    doc.save(buf)

    res = client.post(
        "/api/office/to-pdf",
        files={
            "file": (
                "report.docx",
                buf.getvalue(),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    done = _poll_job(res.json()["job_id"])
    assert done["status"] == "completed", done.get("error")
    assert done["filename"].endswith(".pdf")


def test_image_remove_bg_and_batch_convert():
    png_bytes = _make_sample_png()

    # Remove BG
    r1 = client.post(
        "/api/image/remove-bg",
        files={"file": ("circle.png", png_bytes, "image/png")},
        data={"bg_mode": "transparent", "output_format": "png"},
    )
    done1 = _poll_job(r1.json()["job_id"], timeout=60.0)
    assert done1["status"] == "completed", done1.get("error")

    # Batch convert -> WebP
    r2 = client.post(
        "/api/image/convert",
        files=[
            ("files", ("a.png", png_bytes, "image/png")),
            ("files", ("b.png", png_bytes, "image/png")),
        ],
        data={"target_format": "webp", "quality": "80"},
    )
    done2 = _poll_job(r2.json()["job_id"])
    assert done2["status"] == "completed", done2.get("error")
    assert done2["filename"].endswith(".zip")


def test_media_wav_to_mp3():
    wav_bytes = _make_sample_wav()
    res = client.post(
        "/api/media/convert",
        files={"file": ("beep.wav", wav_bytes, "audio/wav")},
        data={"target_format": "mp3", "audio_bitrate": "128k"},
    )
    done = _poll_job(res.json()["job_id"], timeout=40.0)
    assert done["status"] == "completed", done.get("error")
    assert done["filename"].endswith(".mp3")
