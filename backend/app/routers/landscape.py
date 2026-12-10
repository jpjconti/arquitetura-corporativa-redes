# SPDX-License-Identifier: Apache-2.0
import re

from fastapi import APIRouter, Body, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import get_db
from ..landscape import ConflictError, assemble, get_settings_row, put_asset, sync
from ..models import Asset, AuditLog, User
from ..security import current_user, require_editor

router = APIRouter(prefix="/api", tags=["landscape"])
ASSET_ID = re.compile(r"^[A-Za-z0-9_.-]{1,120}$")


@router.get("/landscape")
def get_landscape(_: User = Depends(current_user), db: Session = Depends(get_db)):
    return assemble(db)


def _own_saves_since(db: Session, user: User, base: int, current: int, client_id: str, seq: int) -> bool:
    """Todas as revisões depois de `base` foram gravadas por esta mesma aba, em envios anteriores a este?

    Acontece quando o servidor gravou mas a resposta se perdeu (tempo esgotado, rede): a aba repete com a
    revisão antiga. Não é edição concorrente. Um envio atrasado (seq menor) continua sendo conflito."""
    n = current - base
    if not 0 < n <= 50:
        return False
    rows = db.scalars(select(AuditLog).where(AuditLog.action == "landscape.save").order_by(AuditLog.id.desc()).limit(n)).all()
    return {r.detail.get("revision") for r in rows} == set(range(base + 1, current + 1)) and all(
        r.user_id == user.id and r.detail.get("client") == client_id and r.detail.get("seq", seq) < seq for r in rows
    )


@router.put("/landscape")
def put_landscape(
    payload: dict = Body(...),
    base_revision: int | None = Query(None, alias="baseRevision"),
    client_id: str | None = Query(None, alias="clientId", max_length=64),
    seq: int | None = Query(None),
    user: User = Depends(require_editor),
    db: Session = Depends(get_db),
):
    payload.pop("revision", None)
    if user.role != "admin":  # só o administrador altera o desenho (RF-150); editor mantém o atual
        payload.pop("mapElements", None)
    traced = client_id is not None and seq is not None
    if base_revision is not None and traced:
        current = get_settings_row(db, lock=True).revision
        if _own_saves_since(db, user, base_revision, current, client_id, seq):
            base_revision = current
    try:
        report = sync(db, payload, base_revision)
    except ConflictError as e:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, {"message": str(e), "revision": e.current}) from e
    origin = {"client": client_id, "seq": seq} if traced else {}
    db.add(AuditLog(user_id=user.id, action="landscape.save", detail={"revision": report["revision"], **report["counts"], **origin}))
    db.commit()
    return report


@router.get("/assets/{asset_id}")
def get_asset(asset_id: str, _: User = Depends(current_user), db: Session = Depends(get_db)):
    row = db.get(Asset, asset_id)
    if not row:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Arquivo não encontrado.")
    return {"id": row.id, "content": row.content}


@router.put("/assets/{asset_id}", status_code=204)
def save_asset(
    asset_id: str,
    body: dict = Body(...),
    user: User = Depends(require_editor),
    db: Session = Depends(get_db),
):
    if not ASSET_ID.match(asset_id):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "id de arquivo inválido.")
    content = body.get("content")
    if not isinstance(content, str):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, 'Envie {"content": "..."}.')
    if len(content.encode()) > get_settings().max_asset_bytes:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Arquivo grande demais.")
    put_asset(db, asset_id, content)
    db.add(AuditLog(user_id=user.id, action="asset.save", detail={"id": asset_id, "bytes": len(content)}))
    db.commit()
    return Response(status_code=204)


@router.get("/audit")
def audit(limit: int = 50, _: User = Depends(require_editor), db: Session = Depends(get_db)):
    rows = db.scalars(select(AuditLog).order_by(AuditLog.id.desc()).limit(min(limit, 500))).all()
    return [
        {"id": r.id, "userId": r.user_id, "action": r.action, "detail": r.detail, "createdAt": r.created_at.isoformat()}
        for r in rows
    ]
