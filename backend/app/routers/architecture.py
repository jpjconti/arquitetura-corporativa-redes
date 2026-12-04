# SPDX-License-Identifier: Apache-2.0
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..architecture import ModelError, latest, save_version, validate
from ..db import get_db
from ..models import ArchitectureModelVersion, AuditLog, User
from ..security import current_user, require_editor

router = APIRouter(prefix="/api/architecture", tags=["architecture"])


class ModelIn(BaseModel):
    yaml: str = Field(min_length=1, max_length=2_000_000)
    comment: str = ""
    baseVersion: int | None = None


def out(v: ArchitectureModelVersion, with_yaml: bool = True) -> dict:
    d = {
        "version": v.version, "comment": v.comment, "createdAt": v.created_at.isoformat() if v.created_at else None,
        "author": v.author.username if v.author else None,
    }
    if with_yaml:
        d["yaml"] = v.yaml
    return d


@router.get("/e2e")
def get_model(_: User = Depends(current_user), db: Session = Depends(get_db)):
    v = latest(db)
    if not v:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nenhum modelo cadastrado.")
    return out(v)


@router.get("/e2e/export", response_class=PlainTextResponse)
def export_model(_: User = Depends(current_user), db: Session = Depends(get_db)):
    v = latest(db)
    if not v:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nenhum modelo cadastrado.")
    return PlainTextResponse(v.yaml, headers={"Content-Disposition": 'attachment; filename="e2e.arch.yaml"'})


@router.get("/e2e/versions")
def versions(_: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(ArchitectureModelVersion).where(ArchitectureModelVersion.model == "e2e")
        .order_by(ArchitectureModelVersion.version.desc()).limit(100)
    ).all()
    return [out(v, with_yaml=False) for v in rows]


@router.get("/e2e/versions/{version}")
def get_version(version: int, _: User = Depends(current_user), db: Session = Depends(get_db)):
    v = db.scalar(select(ArchitectureModelVersion).where(
        ArchitectureModelVersion.model == "e2e", ArchitectureModelVersion.version == version))
    if not v:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Versão não encontrada.")
    return out(v)


@router.post("/e2e/validate")
def validate_model(body: ModelIn, _: User = Depends(current_user)):
    try:
        return {"ok": True, **validate(body.yaml)}
    except ModelError as e:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(e)) from e


@router.put("/e2e")
def put_model(body: ModelIn, user: User = Depends(require_editor), db: Session = Depends(get_db)):
    cur = latest(db)
    if body.baseVersion is not None and cur and cur.version != body.baseVersion:
        raise HTTPException(status.HTTP_409_CONFLICT, {
            "message": f"O modelo foi alterado por {cur.author.username if cur.author else 'outra pessoa'} (versão {cur.version}).",
            "version": cur.version,
        })
    try:
        v = save_version(db, body.yaml, user, body.comment)
    except ModelError as e:
        db.rollback()
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(e)) from e
    db.add(AuditLog(user_id=user.id, action="architecture.save", detail={"version": v.version}))
    db.commit()
    return out(v)
