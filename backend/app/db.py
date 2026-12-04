# SPDX-License-Identifier: Apache-2.0
from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import ON_VERCEL, get_settings


class Base(DeclarativeBase):
    pass


# prepare_threshold=None desliga os prepared statements automáticos do psycopg 3, o que é
# necessário atrás de PgBouncer em modo de transação (pooler do Neon, Supabase etc.).
# Em funções serverless o pool fica pequeno: cada instância atende poucas conexões.
engine = create_engine(
    get_settings().database_url,
    pool_pre_ping=True,
    pool_size=2 if ON_VERCEL else 5,
    max_overflow=3 if ON_VERCEL else 10,
    pool_recycle=300,
    connect_args={"prepare_threshold": None},
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
