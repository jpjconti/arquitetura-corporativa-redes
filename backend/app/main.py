# SPDX-License-Identifier: Apache-2.0
"""Aplicação única: API em /api e o frontend React (build estático) em /."""

import hashlib
import logging
from contextlib import asynccontextmanager
from urllib.parse import urlparse

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select, text

from .config import get_settings
from .db import SessionLocal
from .migrate import upgrade_head
from .models import User
from .routers import ai, auth, code, mapdesign, users
from .routers import landscape as landscape_router
from .security import hash_password

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("acd")


def bootstrap() -> None:
    """Cria o primeiro administrador, se configurado."""
    s = get_settings()
    with SessionLocal() as db:
        has_users = db.scalar(select(User.id).limit(1)) is not None
        if not has_users:
            if s.admin_username and s.admin_password:
                db.add(User(username=s.admin_username, name="Administrador", role="admin",
                            password_hash=hash_password(s.admin_password)))
                db.commit()
                log.info("Usuário administrador '%s' criado.", s.admin_username)
            else:
                log.warning(
                    "Nenhum usuário cadastrado. Defina ADMIN_USERNAME e ADMIN_PASSWORD ou rode "
                    "`python -m app.cli create-user --role admin <usuario>`."
                )


@asynccontextmanager
async def lifespan(_: FastAPI):
    if get_settings().migrate_on_startup:
        upgrade_head()
    bootstrap()
    yield


app = FastAPI(title="Portal de Arquitetura", version="2.0.0", lifespan=lifespan,
              docs_url="/api/docs", openapi_url="/api/openapi.json", redoc_url=None)


@app.middleware("http")
async def same_origin_writes(request: Request, call_next):
    """Bloqueia escrita vinda de outra origem (defesa extra contra CSRF, além do SameSite=Lax)."""
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.url.path.startswith("/api/"):
        origin = request.headers.get("origin")
        if origin:
            host = request.headers.get("x-forwarded-host") or request.headers.get("host", "")
            if urlparse(origin).netloc != host:
                return JSONResponse({"detail": "Origem não permitida."}, status_code=403)
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "same-origin")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    return response


@app.get("/api/health", tags=["infra"])
def health():
    with SessionLocal() as db:
        db.execute(text("select 1"))
    return {"status": "ok"}


for r in (auth.router, users.router, landscape_router.router, code.router, ai.router, mapdesign.router):
    app.include_router(r)


@app.api_route("/api/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"], include_in_schema=False)
def api_not_found(path: str):
    return JSONResponse({"detail": "Rota não encontrada."}, status_code=404)


# --- Frontend estático (SPA) ------------------------------------------------------------
_static = get_settings().static_dir
if (_static / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=_static / "assets"), name="assets")


@app.get("/{path:path}", include_in_schema=False)
def spa(path: str, request: Request):
    candidate = (_static / path).resolve()
    if path and candidate.is_file() and _static.resolve() in candidate.parents:
        return FileResponse(candidate)
    index = _static / "index.html"
    if index.is_file():
        # ETag pelo conteúdo: na Vercel todos os arquivos têm a mesma data, e o ETag padrão
        # (data + tamanho) se repetia entre deploys, deixando o Chrome com o HTML antigo (304).
        html = index.read_bytes()
        etag = '"' + hashlib.sha256(html).hexdigest()[:32] + '"'
        if request.headers.get("if-none-match") == etag:
            return Response(status_code=304, headers={"ETag": etag, "Cache-Control": "no-cache"})
        return Response(html, media_type="text/html; charset=utf-8", headers={"ETag": etag, "Cache-Control": "no-cache"})
    return JSONResponse({"detail": "Frontend não compilado. Rode `npm run build` em frontend/."}, status_code=404)
