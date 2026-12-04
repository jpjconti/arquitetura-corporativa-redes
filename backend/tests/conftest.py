# SPDX-License-Identifier: Apache-2.0
"""Os testes rodam contra um Postgres real (TEST_DATABASE_URL), com o esquema criado pelas migrações."""

import os

os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+psycopg://acd:acd@localhost:5432/acd_test"
)
os.environ.pop("ADMIN_USERNAME", None)
os.environ.pop("GEMINI_API_KEY", None)
os.environ.pop("OPENAI_API_KEY", None)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from app.db import SessionLocal, engine  # noqa: E402
from app.models import User  # noqa: E402
from app.security import hash_password, throttle  # noqa: E402

HERE = os.path.dirname(__file__)
PASSWORD = "senha-forte-123"


@pytest.fixture(scope="session", autouse=True)
def schema():
    with engine.begin() as c:
        c.execute(text("drop schema public cascade; create schema public;"))
    cfg = Config(os.path.join(HERE, "..", "alembic.ini"))
    cfg.set_main_option("script_location", os.path.join(HERE, "..", "alembic"))
    command.upgrade(cfg, "head")
    yield


@pytest.fixture(autouse=True)
def clean():
    with engine.begin() as c:
        c.execute(text(
            "truncate tool_tags, tools, categories, groups, tags, use_cases, assets, project_settings, "
            "architecture_model_versions, audit_log, sessions, users restart identity cascade"
        ))
    throttle._fails.clear()
    with SessionLocal() as db:
        for name, role in (("admin", "admin"), ("editor", "editor"), ("leitor", "viewer")):
            db.add(User(username=name, name=name.title(), role=role, password_hash=hash_password(PASSWORD)))
        db.commit()
    yield


@pytest.fixture
def client():
    from app.main import app

    with TestClient(app) as c:
        yield c


def login(client: TestClient, username: str) -> TestClient:
    r = client.post("/api/auth/login", json={"username": username, "password": PASSWORD})
    assert r.status_code == 200, r.text
    return client


@pytest.fixture
def editor(client):
    return login(client, "editor")


@pytest.fixture
def admin(client):
    return login(client, "admin")


@pytest.fixture
def viewer(client):
    return login(client, "leitor")
