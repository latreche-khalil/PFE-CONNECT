"""Application configuration via environment variables."""
from __future__ import annotations

from functools import lru_cache
import importlib.util
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "PFE CONNECT"
    app_env: str = "development"
    demo_mode: bool = True

    # Database: PostgreSQL primary, SQLite lightweight dev fallback
    database_url: str = "sqlite:///./pfe_connect.db"

    # Security
    secret_key: str = "pfe-connect-dev-secret-key-change-in-production-32bytes"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 480

    # CORS
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:3000"

    # AI / NLP Matching
    enable_sentence_transformers: bool = False
    enable_neural_embeddings: bool = False
    embedding_model_name: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    match_weight_skills: float = 0.45
    match_weight_semantic: float = 0.25
    match_weight_domain: float = 0.20
    match_weight_research: float = 0.10

    # Optimization
    default_solver_time_limit_seconds: int = 15

    # Simple rate limit (requests per minute per IP on auth and public matching endpoints)
    auth_rate_limit_per_minute: int = 60
    public_matching_rate_limit_per_minute: int = 30

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        """Normalize PostgreSQL URLs (postgres:// or postgresql://) to psycopg3 (if installed) or psycopg2."""
        if not isinstance(value, str):
            return value
        cleaned = value.strip()
        driver = "psycopg" if importlib.util.find_spec("psycopg") is not None else "psycopg2"
        if cleaned.startswith("postgres://"):
            return f"postgresql+{driver}://" + cleaned[len("postgres://"):]
        if cleaned.startswith("postgresql://"):
            return f"postgresql+{driver}://" + cleaned[len("postgresql://"):]
        return cleaned

    @property
    def neural_embeddings_enabled(self) -> bool:
        return bool(self.enable_neural_embeddings or self.enable_sentence_transformers)

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith("postgresql")


@lru_cache
def get_settings() -> Settings:
    return Settings()
