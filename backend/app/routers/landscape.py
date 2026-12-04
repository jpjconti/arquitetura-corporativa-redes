# SPDX-License-Identifier: Apache-2.0
import re

from fastapi import APIRouter, Body, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import get_db
from ..landscape import ConflictError, assemble, put_asset, sync
from ..models import Asset, AuditLog, User
from ..security import current_user, require_editor

router = APIRouter(prefix="/api", tags=["landscape"])
ASSET_ID = re.compile(r"^[A-Za-z0-9_.-]{1,120}$")


@router.get("/landscape")
def get_landscape(_: User = Depends(current_user), db: Session = Depends(get_db)):
    return assemble(db)


@router.put("/landscape")
def put_landscape(
    payload: dict = Body(...),
    base_revision: int | None = Query(None, alias="baseRevision"),
    user: User = Depends(require_editor),
    db: Session = Depends(get_db),
):
    payload.pop("revision", None)
    if user.role != "admin":  # só o administrador altera o desenho (RF-150); editor mantém o atual
        payload.pop("mapElements", None)
    try:
        report = sync(db, payload, base_revision)
    except ConflictError as e:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, {"message": str(e), "revision": e.current}) from e
    db.add(AuditLog(user_id=user.id, action="landscape.save", detail={"revision": report["revision"], **report["counts"]}))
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
    from sqlalchemy import select

    rows = db.scalars(select(AuditLog).order_by(AuditLog.id.desc()).limit(min(limit, 500))).all()
    return [
        {"id": r.id, "userId": r.user_id, "action": r.action, "detail": r.detail, "createdAt": r.created_at.isoformat()}
        for r in rows
    ]
