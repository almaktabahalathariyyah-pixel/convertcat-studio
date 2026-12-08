from pathlib import Path
from typing import List
from fastapi import HTTPException, UploadFile

from app.config import settings


def sanitize_filename(name: str, fallback: str = "file") -> str:
    clean = Path(name or fallback).name
    clean = "".join(c if c.isalnum() or c in "._- ()ก-๛" else "_" for c in clean)
    return clean.strip() or fallback


async def save_upload_file(upload: UploadFile, dest_dir: Path, prefix: str = "") -> Path:
    max_bytes = settings.max_file_size_mb * 1024 * 1024
    safe_name = sanitize_filename(upload.filename or "upload.bin")
    dest_path = dest_dir / f"{prefix}{safe_name}"
    total = 0
    with dest_path.open("wb") as f:
        while True:
            chunk = await upload.read(1024 * 1024)
            if not chunk:
                break
            total += len(chunk)
            if total > max_bytes:
                f.close()
                dest_path.unlink(missing_ok=True)
                raise HTTPException(
                    status_code=413,
                    detail=f"File exceeds maximum size of {settings.max_file_size_mb} MB",
                )
            f.write(chunk)
    return dest_path


async def save_upload_files(uploads: List[UploadFile], dest_dir: Path) -> List[Path]:
    paths: List[Path] = []
    for idx, up in enumerate(uploads):
        paths.append(await save_upload_file(up, dest_dir, prefix=f"{idx:03d}_"))
    return paths
