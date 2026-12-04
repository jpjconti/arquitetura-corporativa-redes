# SPDX-License-Identifier: Apache-2.0
"""RNF-005/RNF-006: configuração para a Vercel (URL do Neon, migrações na inicialização)."""

from sqlalchemy import text

from app.config import Settings, normalize_database_url
from app.db import engine
from app.migrate import upgrade_head


def test_database_url_normalization():
    assert normalize_database_url("postgres://u:p@h/db?sslmode=require") == \
        "postgresql+psycopg://u:p@h/db?sslmode=require"
    assert normalize_database_url("postgresql://u:p@h/db") == "postgresql+psycopg://u:p@h/db"
    assert normalize_database_url("postgresql+psycopg://u:p@h/db") == "postgresql+psycopg://u:p@h/db"
    assert normalize_database_url(None) is None


def test_settings_unpooled_defaults_to_pooled(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgres://u:p@ep-x-pooler.neon.tech/db")
    monkeypatch.delenv("DATABASE_URL_UNPOOLED", raising=False)
    s = Settings()
    assert s.database_url.startswith("postgresql+psycopg://")
    assert s.database_url_unpooled == s.database_url

    monkeypatch.setenv("DATABASE_URL_UNPOOLED", "postgres://u:p@ep-x.neon.tech/db")
    assert Settings().database_url_unpooled == "postgresql+psycopg://u:p@ep-x.neon.tech/db"


def test_upgrade_head_is_idempotent():
    # O esquema já foi criado pelo fixture; rodar de novo (como cada instância faz) não altera nada.
    with engine.connect() as c:
        before = c.execute(text("select version_num from alembic_version")).scalar_one()
    upgrade_head()
    upgrade_head()
    with engine.connect() as c:
        assert c.execute(text("select version_num from alembic_version")).scalar_one() == before
