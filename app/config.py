"""
Application Configuration Module using Pydantic Settings.
Loads environment variables and provides validated system settings for WorldGames AI.
"""

from functools import lru_cache
import secrets
from typing import Any, Literal, Optional
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # App Settings
    APP_NAME: str = "WorldGames AI"
    APP_ENV: Literal["development", "testing", "production"] = "development"
    DEBUG: bool = False
    HOST: str = "127.0.0.1"
    PORT: int = 8086
    SITE_URL: str = "https://worldgame.in"

    @field_validator("DEBUG", mode="before")
    @classmethod
    def parse_debug(cls, v: Any) -> bool:
        """Gracefully handle boolean parsing across varied OS environment flags."""
        if isinstance(v, bool):
            return v
        if isinstance(v, str):
            clean_val = v.strip().lower()
            if clean_val in ("true", "1", "t", "yes", "y", "dev", "development"):
                return True
            if clean_val in ("false", "0", "f", "no", "n", "release", "prod", "production"):
                return False
        return bool(v)

    # NVIDIA NIM / LLM Configuration
    NVIDIA_API_KEY: str = "nvapi-placeholder"
    NVIDIA_BASE_URL: str = "https://integrate.api.nvidia.com/v1"
    NVIDIA_MODEL_NAME: str = "nvidia/nemotron-3.5-bolt-e4b"
    NVIDIA_FALLBACK_MODEL: str = "nvidia/nemotron-3.5-lightning-30b-a3b"
    CLOUDFLARE_ACCOUNT_ID: str = ""
    CLOUDFLARE_API_TOKEN: str = ""
    RAWG_API_KEY: str = ""
    IGDB_CLIENT_ID: str = ""
    IGDB_CLIENT_SECRET: str = ""
    AWS_L4_IMAGE_ENDPOINT: str = ""
    GROQ_API_KEY: str = ""
    LLM_TEMPERATURE: float = 0.7
    LLM_MAX_TOKENS: int = 4096
    LLM_TIMEOUT: int = 60

    # Research & Search API Configuration
    TAVILY_API_KEY: str = ""
    TAVILY_SEARCH_DEPTH: str = "advanced"
    API_TUBE_KEY: str = ""
    API_TUBE_BASE_URL: str = "https://api.apitube.io/v1"

    @field_validator("API_TUBE_KEY", mode="before")
    @classmethod
    def strip_apitube_key(cls, v: Any) -> str:
        return v.strip() if isinstance(v, str) else (str(v).strip() if v else "")

    # Permitted Image Provider Keys (Wikimedia Commons is default free provider)
    UNSPLASH_ACCESS_KEY: str = ""
    PEXELS_API_KEY: str = ""
    RAWG_API_KEY: str = ""
    IGDB_CLIENT_ID: str = ""
    IGDB_CLIENT_SECRET: str = ""
    STEAM_WEB_API_KEY: str = ""
    CLOUDFLARE_ACCOUNT_ID: str = ""
    CLOUDFLARE_API_TOKEN: str = ""
    CLOUDFLARE_IMAGE_MODEL: str = "@cf/black-forest-labs/flux-1-schnell"

    # PostgreSQL Database Configuration (override in .env)
    DATABASE_URL: str = "postgresql+psycopg2://postgres:your_password@localhost:5432/world_games_ai"
    DB_POOL_SIZE: int = 15
    DB_MAX_OVERFLOW: int = 30
    DB_ECHO: bool = False

    # Production Limits & Quality Gates
    DAILY_ARTICLE_LIMIT: int = 200
    DEFAULT_QUALITY_THRESHOLD: float = 8.0

    # Admin Portal Authentication (Compulsory from .env)
    ADMIN_TOTP_SECRET: str = ""
    LECTO_API_KEY: str = ""
    LECTO_CHARACTER_LIMIT: int = Field(default=450000, ge=0)
    GOOGLE_TRANSLATE_API_KEY: str = ""
    GOOGLE_TRANSLATE_MONTHLY_CHARS: int = 450000
    ADMIN_USERNAME: str = ""
    ADMIN_PASSWORD: str = ""
    JWT_SECRET_KEY: str = Field(default_factory=lambda: secrets.token_urlsafe(32))
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 15  # 15 days

    GA4_MEASUREMENT_ID: str = "G-V7FQSL5REQ"
    GA4_PROPERTY_ID: str = "569568216"
    GOOGLE_APPLICATION_CREDENTIALS: str = ""

    # Public Reader Google Sign-In
    GOOGLE_CLIENT_ID: str = ""
    COOKIE_DOMAIN: str = ".worldgame.in"
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"
    COOKIE_SECURE: Optional[bool] = None

    # SMTP Mail Configuration (for Footer Contact / Inquiry)
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_USE_TLS: bool = True
    CONTACT_TO_EMAIL: str = ""

    @property
    def cookie_secure_flag(self) -> bool:
        if self.COOKIE_SECURE is not None:
            return bool(self.COOKIE_SECURE)
        return self.APP_ENV == "production"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache()
def get_settings() -> Settings:
    """Returns a singleton cached instance of application settings."""
    return Settings()
