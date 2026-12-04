# SPDX-License-Identifier: Apache-2.0
"""Planilha v2: exportação, modelo vazio e carga completa (RF-110 a RF-115).

A planilha CSV é o formato de cadastro do portal: camadas, componentes, sistemas, tags, layout do
mapa e ficha dos sistemas. A importação substitui o cadastro inteiro numa transação; os dados do
projeto (nome, versão etc.) e as cores das tags com o mesmo nome são mantidos.
"""

from fastapi import APIRouter, Body, Depends, HTTPException, status
from fastapi.responses import Response
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .. import sheet
from ..db import get_db
from ..landscape import assemble, get_settings_row, sync
from ..models import Asset, AuditLog, User
from ..security import current_user, require_admin, require_editor

router = APIRouter(prefix="/api", tags=["planilha"])


def _csv(text: str, name: str) -> Response:
    return Response(text.encode("utf-8"), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{name}"'})


@router.get("/export/csv")
def export_csv(_: User = Depends(current_user), db: Session = Depends(get_db)):
    return _csv(sheet.export(assemble(db)), "arquitetura.csv")


@router.get("/export/csv/template")
def export_template(_: User = Depends(current_user)):
    return _csv(sheet.template(), "modelo-planilha-arquitetura.csv")


def _load(text: str, db: Session) -> tuple[dict, dict]:
    if not sheet.is_sheet(text):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY,
                            "Envie a planilha CSV do portal (colunas Group e Category no cabeçalho).")
    try:
        data, report = sheet.parse(text)
    except ValueError as e:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(e)) from e
    current = assemble(db)
    data["settings"] = dict(current.get("settings") or {})  # a planilha não traz dados do projeto
    colors = {t["name"].casefold(): t.get("color") for t in current.get("tags", []) if t.get("color")}
    for t in data["tags"]:
        if t["name"].casefold() in colors:
            t["color"] = colors[t["name"].casefold()]
    data["useCases"] = current.get("useCases", [])  # casos de uso não vêm na planilha: ficam como estão
    report["removed"] = {
        "groups": len(current["groups"]), "categories": len(current["categories"]),
        "tools": len(current["tools"]), "tags": len(current["tags"]),
    }
    return data, report


@router.post("/import/csv/preview")
def preview(text: str = Body(..., media_type="text/plain"), _: User = Depends(require_editor),
            db: Session = Depends(get_db)):
    data, report = _load(text, db)
    return {"layers": len(data["groups"]), "components": len(data["categories"]),
            "systems": len(data["tools"]), "tags": len(data["tags"]),
            "mapElements": len(data.get("mapElements") or []), "report": report}


@router.post("/import/csv")
def import_csv(text: str = Body(..., media_type="text/plain"), user: User = Depends(require_editor),
               db: Session = Depends(get_db)):
    """Substitui camadas, componentes, sistemas e tags pelo conteúdo da planilha."""
    data, _ = _load(text, db)
    report = sync(db, data)
    db.add(AuditLog(user_id=user.id, action="sheet.import", detail=report["counts"]))
    db.commit()
    get_settings_row(db)
    return report


@router.get("/export/backup")
def export_backup(_: User = Depends(current_user), db: Session = Depends(get_db)):
    """Backup completo em JSON (inclui casos de uso, configurações e imagens embutidas)."""
    import json

    from ..cli import _resolve_refs

    data = assemble(db)
    data.pop("revision", None)
    assets = {a.id: a.content for a in db.scalars(select(Asset)).all()}
    _resolve_refs(data, lambda rid: assets.get(rid))
    return Response(json.dumps(data, ensure_ascii=False, indent=1).encode("utf-8"), media_type="application/json",
                    headers={"Content-Disposition": 'attachment; filename="arquitetura-backup.json"'})


RESET_PHRASE = "APAGAR TUDO"


@router.post("/admin/reset")
def reset_architecture(body: dict = Body(...), user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Nova arquitetura (RF-130): apaga cadastro, casos de uso, imagens e configurações. Usuários ficam."""
    if (body or {}).get("confirm") != RESET_PHRASE:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f'Para confirmar, envie "confirm": "{RESET_PHRASE}".')
    report = sync(db, {"settings": {"projectName": "Nova arquitetura"}, "groups": [], "categories": [], "tools": [],
                       "tags": [], "useCases": [], "mapElements": []})
    db.execute(delete(Asset))
    db.add(AuditLog(user_id=user.id, action="architecture.reset", detail=report["counts"]))
    db.commit()
    return {"ok": True}
