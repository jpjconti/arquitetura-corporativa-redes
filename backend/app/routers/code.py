"""Importação e exportação da arquitetura como código (YAML) e CSV."""

from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from fastapi.responses import PlainTextResponse, Response
from sqlalchemy.orm import Session

from .. import architecture, bundle
from ..db import get_db
from ..landscape import sync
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


@router.post("/import/code/preview")
def preview(text: str = Body(..., media_type="text/plain"), _: User = Depends(require_editor)):
    try:
        landscape, e2e = bundle.to_landscape(bundle.parse(text))
    except bundle.BundleError as e:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(e)) from e
    return {
        "layers": len(landscape["groups"]), "components": len(landscape["categories"]),
        "systems": len(landscape["tools"]), "tags": len(landscape["tags"]),
        "useCases": len(landscape["useCases"]), "e2e": bool(e2e),
    }


@router.post("/import/code")
def import_code(text: str = Body(..., media_type="text/plain"), user: User = Depends(require_editor),
                db: Session = Depends(get_db)):
    """Substitui o cadastro inteiro (e o modelo E2E, se vier no pacote) pelo conteúdo do YAML."""
    try:
        landscape, e2e = bundle.to_landscape(bundle.parse(text))
        report = sync(db, landscape)
        if e2e:
            v = architecture.save_version(db, e2e, user, "Importado de pacote de código")
            report["e2eVersion"] = v.version
    except bundle.BundleError as e:
        db.rollback()
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(e)) from e
    db.add(AuditLog(user_id=user.id, action="code.import", detail=report["counts"]))
    db.commit()
    return report
