# SPDX-License-Identifier: Apache-2.0
"""Migrações Alembic chamadas de dentro da aplicação.

Usado na Vercel (e em qualquer ambiente sem passo de subida), onde várias instâncias podem
iniciar ao mesmo tempo: uma trava consultiva do Postgres garante que só uma aplica as
migrações; as demais esperam e encontram o esquema já atualizado.
"""

import logging
from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.pool import NullPool

from alembic import command
from alembic.config import Config

from .config import get_settings

log = logging.getLogger(__name__)
BACKEND_DIR = Path(__file__).resolve().parent.parent
LOCK_KEY = 7_420_115  # número arbitrário e fixo para a trava consultiva


def alembic_config() -> Config:
    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    return cfg


def upgrade_head() -> None:
    url = get_settings().database_url_unpooled
    eng = create_engine(url, poolclass=NullPool, connect_args={"prepare_threshold": None})
    try:
        with eng.connect() as conn:
            conn.execute(text("select pg_advisory_lock(:k)"), {"k": LOCK_KEY})
            try:
                cfg = alembic_config()
                cfg.attributes["connection"] = conn
                command.upgrade(cfg, "head")
                conn.commit()
            finally:
                conn.execute(text("select pg_advisory_unlock(:k)"), {"k": LOCK_KEY})
                conn.commit()
        log.info("Migrações aplicadas (alembic upgrade head).")
    finally:
        eng.dispose()
