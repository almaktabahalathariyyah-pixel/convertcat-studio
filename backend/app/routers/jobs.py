import mimetypes
from urllib.parse import quote
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from app.models import JobResponse, JobStatus
from app.services.job_manager import job_manager

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


@router.get("/{job_id}", response_model=JobResponse)
async def get_job_status(job_id: str) -> JobResponse:
    job = job_manager.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found or expired")
    return job.to_response()


@router.get("/{job_id}/download")
async def download_job_result(job_id: str) -> FileResponse:
    job = job_manager.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found or expired")
    if job.status != JobStatus.COMPLETED or not job.output_path or not job.output_path.exists():
        raise HTTPException(status_code=400, detail="Job output is not ready")

    filename = job.filename or job.output_path.name
    media_type, _ = mimetypes.guess_type(filename)
    encoded_name = quote(filename)
    headers = {
        "Content-Disposition": f"attachment; filename=\"output{job.output_path.suffix}\"; filename*=UTF-8''{encoded_name}",
        "Access-Control-Expose-Headers": "Content-Disposition",
    }
    return FileResponse(
        path=str(job.output_path),
        media_type=media_type or "application/octet-stream",
        headers=headers,
    )


@router.delete("/{job_id}")
async def delete_job_now(job_id: str) -> dict:
    deleted = job_manager.delete_job(job_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Job not found or already deleted")
    return {"deleted": True, "job_id": job_id}
