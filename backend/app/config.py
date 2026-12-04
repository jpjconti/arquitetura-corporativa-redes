# SPDX-License-Identifier: Apache-2.0
"""Configuração lida de variáveis de ambiente (ver .env.example)."""

import os
from functools import lru_cache
from pathlib import Path

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ON_VERCEL = os.environ.get("VERCEL") == "1"


def normalize_database_url(url: str | None) -> str | None:
    """Aceita as URLs que Neon/Vercel/Heroku entregam (`postgres://`, `postgresql://`)
    e as converte para o driver psycopg 3 usado pelo SQLAlchemy."""
    if not url:
        return url
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://acd:acd@localhost:5432/acd"
    # Conexão direta (sem pooler), usada pelas migrações. A integração Neon da Vercel
    # cria DATABASE_URL (pooled) e DATABASE_URL_UNPOOLED (direta).
    database_url_unpooled: str | None = None
    # Roda `alembic upgrade head` na inicialização da aplicação (com trava no banco).
    # Ligado por padrão na Vercel, onde não existe o passo de subida do container.
    migrate_on_startup: bool = ON_VERCEL

    # Sessão
    session_cookie_name: str = "acd_session"
    session_ttl_hours: int = 12
    cookie_secure: bool = ON_VERCEL  # True atrás de HTTPS (a Vercel sempre serve HTTPS)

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

    # A Vercel limita o corpo da requisição a 4,5 MB; fora dela o limite é 8 MB.
    max_asset_bytes: int = (4 if ON_VERCEL else 8) * 1024 * 1024

    @field_validator("database_url", "database_url_unpooled", mode="before")
    @classmethod
    def _normalize(cls, v: str | None) -> str | None:
        return normalize_database_url(v)

    @model_validator(mode="after")
    def _unpooled_default(self) -> "Settings":
        if not self.database_url_unpooled:
            self.database_url_unpooled = self.database_url
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
