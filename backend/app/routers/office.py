from fastapi import APIRouter, File, UploadFile

from app.models import JobResponse
from app.services.job_manager import job_manager
from app.services.office_tools import convert_office_to_pdf
from app.utils import save_upload_file

router = APIRouter(prefix="/api/office", tags=["office"])


@router.post("/to-pdf", response_model=JobResponse)
async def api_office_to_pdf(file: UploadFile = File(...)) -> JobResponse:
    job = job_manager.create_job("office-to-pdf")
    input_path = await save_upload_file(file, job.work_dir)
    job.input_size = input_path.stat().st_size

    job_manager.run_in_background(
        job,
        lambda cb: convert_office_to_pdf(
            input_file=input_path,
            work_dir=job.work_dir,
            progress_cb=cb,
        ),
    )
    return job.to_response()
