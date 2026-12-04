# SPDX-License-Identifier: Apache-2.0
"""Importação e exportação da arquitetura como código (YAML) e CSV."""

from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from fastapi.responses import PlainTextResponse, Response
from sqlalchemy.orm import Session

from .. import architecture, bundle, csvload
from ..db import get_db
from ..landscape import get_settings_row, sync
from ..models import AuditLog, User
from ..security import current_user, require_editor

router = APIRouter(prefix="/api", tags=["arquitetura como código"])


@router.get("/export/code", response_class=PlainTextResponse)
def export_code(images: bool = Query(False, description="embute as imagens (data URL) no YAML"),
                _: User = Depends(current_user), db: Session = Depends(get_db)):
    text = bundle.dump(bundle.to_bundle(db, include_images=images))
    return PlainTextResponse(text, media_type="application/yaml; charset=utf-8",
                             headers={"Content-Disposition": 'attachment; filename="arquitetura.acd.yaml"'})


@router.get("/export/csv")
def export_csv(scope: str = Query("landscape", pattern="^(landscape|e2e)$"),
               _: User = Depends(current_user), db: Session = Depends(get_db)):
    text = bundle.landscape_csv(db) if scope == "landscape" else bundle.e2e_csv(db)
    name = "arquitetura-camadas.csv" if scope == "landscape" else "arquitetura-mapa-e2e.csv"
    return Response(text.encode("utf-8"), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{name}"'})


def _load(text: str, db: Session) -> tuple[dict, str | None, dict]:
    """Aceita o pacote YAML (acd/v1) ou a planilha CSV do portal. Retorna (cadastro, e2e, relatório)."""
    report: dict = {"format": "yaml"}
    try:
        if csvload.is_csv(text):
            doc, conv = csvload.from_csv(text)
            report = {"format": "csv", **conv}
        else:
            doc = bundle.parse(text)
        landscape, e2e = bundle.to_landscape(doc)
    except (bundle.BundleError, ValueError) as e:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(e)) from e
    if not doc.get("project"):
        # sem a seção "project" (caso da planilha), mantém nome, descrição, versão e demais ajustes atuais
        landscape["settings"] = {**dict(get_settings_row(db).data or {}), **landscape["settings"]}
    # cobertura do mapa E2E atual com o novo cadastro
    boxes = bundle.e2e_boxes_by_category(db) if not e2e else {}
    if boxes:
        titles = {bundle._norm_key(c["title"]) for c in landscape["categories"]}
        report["e2eKeysWithoutCategory"] = sorted(k for k in boxes if k not in titles)
        report["categoriesWithoutBox"] = sorted(
            c["title"] for c in landscape["categories"] if bundle._norm_key(c["title"]) not in boxes)
    return landscape, e2e, report


@router.post("/import/code/preview")
def preview(text: str = Body(..., media_type="text/plain"), _: User = Depends(require_editor),
            db: Session = Depends(get_db)):
    landscape, e2e, report = _load(text, db)
    return {
        "layers": len(landscape["groups"]), "components": len(landscape["categories"]),
        "systems": len(landscape["tools"]), "tags": len(landscape["tags"]),
        "useCases": len(landscape["useCases"]), "e2e": bool(e2e), "report": report,
    }


@router.post("/import/code")
def import_code(text: str = Body(..., media_type="text/plain"), user: User = Depends(require_editor),
                db: Session = Depends(get_db)):
    """Substitui o cadastro inteiro (e o modelo E2E, se vier no pacote) pelo conteúdo do YAML ou do CSV."""
    landscape, e2e, conv = _load(text, db)
    try:
        report = sync(db, landscape)
        if e2e:
            v = architecture.save_version(db, e2e, user, "Importado de pacote de código")
            report["e2eVersion"] = v.version
    except bundle.BundleError as e:
        db.rollback()
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(e)) from e
    db.add(AuditLog(user_id=user.id, action="code.import", detail={**report["counts"], "format": conv["format"]}))
    db.commit()
    return report
