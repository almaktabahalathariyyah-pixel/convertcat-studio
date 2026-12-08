from typing import Optional
from fastapi import APIRouter, File, Form, Header, UploadFile

from app.models import JobResponse
from app.services.job_manager import job_manager
from app.services.pdf_to_word import convert_pdf_to_word
from app.services.pdf_tools import (
    compress_pdf,
    pdf_to_images,
    protect_or_unlock_pdf,
    watermark_pdf,
)
from app.utils import save_upload_file

router = APIRouter(prefix="/api/pdf", tags=["pdf"])


@router.post("/to-word", response_model=JobResponse)
async def api_pdf_to_word(
    file: UploadFile = File(...),
    ocr_mode: str = Form("auto"),
    fix_thai_vowels: bool = Form(True),
    font_name: str = Form("Sarabun"),
    use_gemini_ocr: bool = Form(False),
    page_range: str = Form(""),
    x_gemini_api_key: Optional[str] = Header(default=None),
) -> JobResponse:
    job = job_manager.create_job("pdf-to-word")
    input_path = await save_upload_file(file, job.work_dir)
    job.input_size = input_path.stat().st_size
    output_path = job.work_dir / f"{input_path.stem}.docx"

    job_manager.run_in_background(
        job,
        lambda cb: convert_pdf_to_word(
            input_pdf=input_path,
            output_docx=output_path,
            progress_cb=cb,
            ocr_mode=ocr_mode,
            fix_thai_vowels=fix_thai_vowels,
            font_name=font_name,
            use_gemini_ocr=use_gemini_ocr,
            gemini_api_key=x_gemini_api_key,
            page_range=page_range,
        ),
    )
    return job.to_response()


@router.post("/to-images", response_model=JobResponse)
async def api_pdf_to_images(
    file: UploadFile = File(...),
    fmt: str = Form("png"),
    dpi: int = Form(150),
    quality: int = Form(90),
) -> JobResponse:
    job = job_manager.create_job("pdf-to-images")
    input_path = await save_upload_file(file, job.work_dir)
    job.input_size = input_path.stat().st_size

    job_manager.run_in_background(
        job,
        lambda cb: pdf_to_images(
            input_pdf=input_path,
            work_dir=job.work_dir,
            progress_cb=cb,
            fmt=fmt,
            dpi=dpi,
            quality=quality,
        ),
    )
    return job.to_response()


@router.post("/compress", response_model=JobResponse)
async def api_compress_pdf(
    file: UploadFile = File(...),
    level: str = Form("medium"),
) -> JobResponse:
    job = job_manager.create_job("compress-pdf")
    input_path = await save_upload_file(file, job.work_dir)
    job.input_size = input_path.stat().st_size
    output_path = job.work_dir / f"{input_path.stem}_compressed.pdf"

    job_manager.run_in_background(
        job,
        lambda cb: compress_pdf(
            input_pdf=input_path,
            output_pdf=output_path,
            progress_cb=cb,
            level=level,
        ),
    )
    return job.to_response()


@router.post("/security", response_model=JobResponse)
async def api_security_pdf(
    file: UploadFile = File(...),
    mode: str = Form("protect"),
    password: str = Form(...),
) -> JobResponse:
    job = job_manager.create_job(f"{mode}-pdf")
    input_path = await save_upload_file(file, job.work_dir)
    job.input_size = input_path.stat().st_size
    output_path = job.work_dir / f"{input_path.stem}_{mode}.pdf"

    job_manager.run_in_background(
        job,
        lambda cb: protect_or_unlock_pdf(
            input_pdf=input_path,
            output_pdf=output_path,
            progress_cb=cb,
            mode=mode,
            password=password,
        ),
    )
    return job.to_response()


@router.post("/watermark", response_model=JobResponse)
async def api_watermark_pdf(
    file: UploadFile = File(...),
    text: str = Form("CONFIDENTIAL"),
    opacity: float = Form(0.25),
    font_size: int = Form(44),
    angle: int = Form(35),
) -> JobResponse:
    job = job_manager.create_job("watermark-pdf")
    input_path = await save_upload_file(file, job.work_dir)
    job.input_size = input_path.stat().st_size
    output_path = job.work_dir / f"{input_path.stem}_watermarked.pdf"

    job_manager.run_in_background(
        job,
        lambda cb: watermark_pdf(
            input_pdf=input_path,
            output_pdf=output_path,
            progress_cb=cb,
            text=text,
            opacity=opacity,
            font_size=font_size,
            angle=angle,
        ),
    )
    return job.to_response()
