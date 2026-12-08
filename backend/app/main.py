from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.models import HealthResponse
from app.routers import image, jobs, media, office, pdf
from app.services.image_tools import has_rembg
from app.services.job_manager import job_manager
from app.services.media_tools import resolve_ffmpeg
from app.services.office_tools import has_libreoffice
from app.services.pdf_to_word import detect_ocr_engines


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await job_manager.start_cleanup_loop()
    yield
    await job_manager.stop_cleanup_loop()


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials="*" not in settings.cors_origins_list,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

app.include_router(jobs.router)
app.include_router(pdf.router)
app.include_router(office.router)
app.include_router(image.router)
app.include_router(media.router)


@app.get("/", tags=["system"])
async def root() -> dict:
    return {
        "name": settings.app_name,
        "version": settings.app_version,
        "docs": "/docs",
        "health": "/api/health",
    }


@app.get("/api/health", response_model=HealthResponse, tags=["system"])
async def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        version=settings.app_version,
        file_ttl_minutes=settings.file_ttl_minutes,
        max_file_size_mb=settings.max_file_size_mb,
        engines={
            "ocr": detect_ocr_engines(),
            "rembg_ai": has_rembg(),
            "ffmpeg": resolve_ffmpeg() is not None,
            "libreoffice": has_libreoffice(),
        },
    )
