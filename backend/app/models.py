from datetime import datetime
from enum import Enum
from typing import Any, Dict, Optional
from pydantic import BaseModel


class JobStatus(str, Enum):
    QUEUED = "queued"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class JobResponse(BaseModel):
    job_id: str
    tool: str
    status: JobStatus
    progress: int = 0
    stage_th: str = "กำลังเตรียมไฟล์..."
    stage_en: str = "Preparing file..."
    filename: Optional[str] = None
    output_size: Optional[int] = None
    input_size: Optional[int] = None
    download_url: Optional[str] = None
    meta: Dict[str, Any] = {}
    error: Optional[str] = None
    created_at: datetime
    expires_at: datetime


class HealthResponse(BaseModel):
    status: str
    version: str
    engines: Dict[str, Any]
    file_ttl_minutes: int
    max_file_size_mb: int
