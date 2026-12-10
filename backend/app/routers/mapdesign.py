# SPDX-License-Identifier: Apache-2.0
"""Versões do desenho do mapa (RF-155): salvar, listar e restaurar. Somente administrador."""
from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..landscape import assemble, get_settings_row, sync
from ..models import AuditLog, MapVersion, User
from ..security import require_admin

router = APIRouter(prefix="/api/map", tags=["map"])
KEEP = 50  # versões guardadas


def _summary(v: MapVersion) -> dict:
    return {"id": v.id, "comment": v.comment, "author": v.author, "createdAt": v.created_at.isoformat(),
            "elements": len(v.elements or [])}


@router.get("/versions")
def list_versions(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.scalars(select(MapVersion).order_by(MapVersion.id.desc()).limit(KEEP)).all()
    return [_summary(v) for v in rows]


@router.post("/versions")
def save_version(payload: dict = Body(default={}), user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Guarda o desenho atual. Se for igual ao da última versão, não duplica (devolve a última)."""
    # o editor manda o desenho que está na tela (o salvamento automático pode estar a caminho)
    sent = payload.get("elements")
    elements = sent if isinstance(sent, list) and all(isinstance(e, dict) for e in sent) else assemble(db)["mapElements"]
    last = db.scalars(select(MapVersion).order_by(MapVersion.id.desc()).limit(1)).first()
    if last and last.elements == elements:
        return {**_summary(last), "duplicate": True}
    v = MapVersion(comment=str(payload.get("comment") or "")[:255], elements=elements, author=user.username)
    db.add(v)
    db.flush()
    old = db.scalars(select(MapVersion).order_by(MapVersion.id.desc()).offset(KEEP)).all()
    for o in old:
        db.delete(o)
    db.add(AuditLog(user_id=user.id, action="map.version.save", detail={"version": v.id}))
    db.commit()
    return _summary(v)


@router.post("/versions/{version_id}/restore")
def restore_version(version_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Volta o desenho para a versão; o cadastro (camadas, componentes, sistemas) não muda."""
    v = db.get(MapVersion, version_id)
    if not v:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Versão não encontrada.")
    get_settings_row(db, lock=True)  # espera uma gravação em andamento antes de ler o cadastro
    data = assemble(db)
    data["mapElements"] = v.elements or []
    report = sync(db, data, data.pop("revision", None))
    db.add(AuditLog(user_id=user.id, action="map.version.restore", detail={"version": v.id}))
    db.commit()
    return {"restored": v.id, "revision": report["revision"]}
