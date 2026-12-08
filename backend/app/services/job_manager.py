import asyncio
import shutil
import threading
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable, Dict, Optional

from app.config import settings
from app.models import JobResponse, JobStatus


class JobRecord:
    def __init__(self, job_id: str, tool: str, work_dir: Path, input_size: int = 0):
        now = datetime.now(timezone.utc)
        self.job_id = job_id
        self.tool = tool
        self.work_dir = work_dir
        self.status = JobStatus.QUEUED
        self.progress = 0
        self.stage_th = "อยู่ในคิวประมวลผล..."
        self.stage_en = "Queued for processing..."
        self.output_path: Optional[Path] = None
        self.filename: Optional[str] = None
        self.output_size: Optional[int] = None
        self.input_size: Optional[int] = input_size
        self.meta: Dict[str, Any] = {}
        self.error: Optional[str] = None
        self.created_at = now
        self.expires_at = now + timedelta(minutes=settings.file_ttl_minutes)

    def to_response(self) -> JobResponse:
        return JobResponse(
            job_id=self.job_id,
            tool=self.tool,
            status=self.status,
            progress=self.progress,
            stage_th=self.stage_th,
            stage_en=self.stage_en,
            filename=self.filename,
            output_size=self.output_size,
            input_size=self.input_size,
            download_url=f"/api/jobs/{self.job_id}/download" if self.status == JobStatus.COMPLETED and self.output_path else None,
            meta=self.meta,
            error=self.error,
            created_at=self.created_at,
            expires_at=self.expires_at,
        )


class JobManager:
    def __init__(self) -> None:
        self._jobs: Dict[str, JobRecord] = {}
        self._lock = threading.Lock()
        self._cleanup_task: Optional[asyncio.Task] = None

    def create_job(self, tool: str, input_size: int = 0) -> JobRecord:
        job_id = uuid.uuid4().hex[:16]
        work_dir = settings.storage_path / job_id
        work_dir.mkdir(parents=True, exist_ok=True)
        record = JobRecord(job_id=job_id, tool=tool, work_dir=work_dir, input_size=input_size)
        with self._lock:
            self._jobs[job_id] = record
        return record

    def get_job(self, job_id: str) -> Optional[JobRecord]:
        with self._lock:
            return self._jobs.get(job_id)

    def update_progress(self, job_id: str, progress: int, stage_th: str, stage_en: str) -> None:
        with self._lock:
            job = self._jobs.get(job_id)
            if job:
                job.status = JobStatus.PROCESSING
                job.progress = max(0, min(99, progress))
                job.stage_th = stage_th
                job.stage_en = stage_en

    def complete_job(
        self,
        job_id: str,
        output_path: Path,
        filename: str,
        meta: Optional[Dict[str, Any]] = None,
    ) -> None:
        with self._lock:
            job = self._jobs.get(job_id)
            if job:
                job.status = JobStatus.COMPLETED
                job.progress = 100
                job.stage_th = "แปลงไฟล์เสร็จสมบูรณ์!"
                job.stage_en = "Conversion complete!"
                job.output_path = output_path
                job.filename = filename
                job.output_size = output_path.stat().st_size if output_path.exists() else 0
                if meta:
                    job.meta.update(meta)

    def fail_job(self, job_id: str, error: str) -> None:
        with self._lock:
            job = self._jobs.get(job_id)
            if job:
                job.status = JobStatus.FAILED
                job.stage_th = "เกิดข้อผิดพลาดในการแปลงไฟล์"
                job.stage_en = "Conversion failed"
                job.error = error

    def delete_job(self, job_id: str) -> bool:
        with self._lock:
            job = self._jobs.pop(job_id, None)
        if not job:
            return False
        shutil.rmtree(job.work_dir, ignore_errors=True)
        return True

    def run_in_background(
        self,
        job: JobRecord,
        worker_fn: Callable[[Callable[[int, str, str], None]], Dict[str, Any]],
    ) -> None:
        def _runner() -> None:
            def progress_cb(pct: int, th: str, en: str) -> None:
                self.update_progress(job.job_id, pct, th, en)

            try:
                self.update_progress(job.job_id, 5, "กำลังเริ่มประมวลผล...", "Starting processing...")
                result = worker_fn(progress_cb)
                self.complete_job(
                    job.job_id,
                    output_path=result["output_path"],
                    filename=result["filename"],
                    meta=result.get("meta", {}),
                )
            except Exception as exc:
                self.fail_job(job.job_id, str(exc))

        thread = threading.Thread(target=_runner, daemon=True)
        thread.start()

    def cleanup_expired(self) -> int:
        now = datetime.now(timezone.utc)
        expired_ids = []
        with self._lock:
            for jid, job in self._jobs.items():
                if job.expires_at <= now:
                    expired_ids.append(jid)
            for jid in expired_ids:
                job = self._jobs.pop(jid, None)
                if job:
                    shutil.rmtree(job.work_dir, ignore_errors=True)

        # Also clean orphan directories in storage older than TTL
        if settings.storage_path.exists():
            cutoff = now.timestamp() - (settings.file_ttl_minutes * 60)
            for child in settings.storage_path.iterdir():
                if child.is_dir() and child.name not in self._jobs:
                    try:
                        if child.stat().st_mtime < cutoff:
                            shutil.rmtree(child, ignore_errors=True)
                    except OSError:
                        pass
        return len(expired_ids)

    async def start_cleanup_loop(self) -> None:
        async def _loop() -> None:
            while True:
                await asyncio.sleep(settings.cleanup_interval_seconds)
                self.cleanup_expired()

        self._cleanup_task = asyncio.create_task(_loop())

    async def stop_cleanup_loop(self) -> None:
        if self._cleanup_task:
            self._cleanup_task.cancel()
            try:
                await self._cleanup_task
            except asyncio.CancelledError:
                pass


job_manager = JobManager()
