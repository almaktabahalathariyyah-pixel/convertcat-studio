from typing import List, Optional
from fastapi import APIRouter, File, Form, UploadFile

from app.models import JobResponse
from app.services.image_tools import convert_images_batch, remove_background
from app.services.job_manager import job_manager
from app.utils import save_upload_file, save_upload_files

router = APIRouter(prefix="/api/image", tags=["image"])


@router.post("/remove-bg", response_model=JobResponse)
async def api_remove_bg(
    file: UploadFile = File(...),
    bg_mode: str = Form("transparent"),
    bg_color: str = Form("#ffffff"),
    bg_color2: str = Form("#6366f1"),
    output_format: str = Form("png"),
) -> JobResponse:
    job = job_manager.create_job("remove-bg")
    input_path = await save_upload_file(file, job.work_dir)
    job.input_size = input_path.stat().st_size

    job_manager.run_in_background(
        job,
        lambda cb: remove_background(
            input_img=input_path,
            work_dir=job.work_dir,
            progress_cb=cb,
            bg_mode=bg_mode,
            bg_color=bg_color,
            bg_color2=bg_color2,
            output_format=output_format,
        ),
    )
    return job.to_response()


@router.post("/convert", response_model=JobResponse)
async def api_convert_images(
    files: List[UploadFile] = File(...),
    target_format: str = Form("webp"),
    quality: int = Form(85),
    max_width: Optional[int] = Form(None),
    max_height: Optional[int] = Form(None),
) -> JobResponse:
    job = job_manager.create_job("image-convert")
    saved = await save_upload_files(files, job.work_dir)
    job.input_size = sum(p.stat().st_size for p in saved)

    job_manager.run_in_background(
        job,
        lambda cb: convert_images_batch(
            input_files=saved,
            work_dir=job.work_dir,
            progress_cb=cb,
            target_format=target_format,
            quality=quality,
            max_width=max_width,
            max_height=max_height,
        ),
    )
    return job.to_response()
