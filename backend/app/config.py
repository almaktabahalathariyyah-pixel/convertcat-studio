from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "ConvertCat Studio API"
    app_version: str = "1.0.0"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    max_file_size_mb: int = 100
    file_ttl_minutes: int = 30
    storage_dir: str = str(Path(__file__).resolve().parent.parent / "storage")
    gemini_api_key: str = ""
    cleanup_interval_seconds: int = 120

    @property
    def cors_origins_list(self) -> List[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        return origins or ["*"]

    @property
    def storage_path(self) -> Path:
        p = Path(self.storage_dir)
        p.mkdir(parents=True, exist_ok=True)
        return p


settings = Settings()
