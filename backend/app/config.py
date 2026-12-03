"""Configuração lida de variáveis de ambiente (ver .env.example)."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://acd:acd@localhost:5432/acd"

    # Sessão
    session_cookie_name: str = "acd_session"
    session_ttl_hours: int = 12
    cookie_secure: bool = False  # True atrás de HTTPS

    # Usuário administrador criado no primeiro boot, se ainda não houver usuários
    admin_username: str | None = None
    admin_password: str | None = None

    # Proteção contra força bruta no login
    login_max_attempts: int = 5
    login_lock_minutes: int = 15

    # IA (opcional). As chaves ficam só no servidor.
    gemini_api_key: str | None = None
    openai_api_key: str | None = None
    gemini_text_model: str = "gemini-2.5-flash"
    gemini_image_model: str = "gemini-2.5-flash-image"
    openai_model: str = "gpt-4o-mini"

    # Caminhos
    static_dir: Path = Path(__file__).resolve().parent.parent / "static"
    architecture_seed: Path = Path(__file__).resolve().parents[2] / "architecture" / "e2e.arch.yaml"

    max_asset_bytes: int = 8 * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    return Settings()
