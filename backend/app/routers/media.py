from fastapi import APIRouter, File, Form, UploadFile

from app.models import JobResponse
from app.services.job_manager import job_manager
from app.services.media_tools import convert_media
from app.utils import save_upload_file

router = APIRouter(prefix="/api/media", tags=["media"])


@router.post("/convert", response_model=JobResponse)
async def api_convert_media(
    file: UploadFile = File(...),
    target_format: str = Form("mp3"),
    audio_bitrate: str = Form("192k"),
    video_resolution: str = Form("original"),
    crf: int = Form(26),
) -> JobResponse:
    job = job_manager.create_job("media-convert")
    input_path = await save_upload_file(file, job.work_dir)
    job.input_size = input_path.stat().st_size

    job_manager.run_in_background(
        job,
        lambda cb: convert_media(
            input_file=input_path,
            work_dir=job.work_dir,
            progress_cb=cb,
            target_format=target_format,
            audio_bitrate=audio_bitrate,
            video_resolution=video_resolution,
            crf=crf,
        ),
    )
    return job.to_response()
