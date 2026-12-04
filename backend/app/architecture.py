# SPDX-License-Identifier: Apache-2.0
"""Modelo YAML do mapa E2E: validação e versionamento.

A validação aqui espelha a do frontend (frontend/src/e2emap/model.ts) para que um modelo
inválido nunca seja gravado, mesmo que alguém chame a API diretamente.
"""

from __future__ import annotations

import re
from typing import Any

import yaml
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import get_settings
from .models import ArchitectureModelVersion, User

ID_RE = re.compile(r"^[A-Za-z0-9-]+$")
KINDS = {"zone", "layer", "block", "capability", "actor"}


class ModelError(ValueError):
    pass


def validate(text: str) -> dict[str, Any]:
    try:
        doc = yaml.safe_load(text)
    except yaml.YAMLError as e:  # pragma: no cover - mensagem vem do PyYAML
        mark = getattr(e, "problem_mark", None)
        where = f" (linha {mark.line + 1})" if mark else ""
        raise ModelError(f"YAML inválido{where}: {getattr(e, 'problem', e)}") from e
    if not isinstance(doc, dict) or not isinstance(doc.get("elements"), list):
        raise ModelError('O modelo precisa de uma lista "elements".')

    ids: set[str] = set()
    counts = {"elements": 0, "capabilities": 0}

    def walk(node: Any, positioned_parent: bool) -> None:
        if not isinstance(node, dict):
            raise ModelError("Cada elemento precisa ser um objeto.")
        if node.get("spacer"):
            return
        nid = node.get("id")
        if not nid:
            raise ModelError(f"Há um elemento sem id{': ' + str(node.get('name')) if node.get('name') else ''}.")
        nid = str(nid)
        if not ID_RE.match(nid):
            raise ModelError(f'id inválido: "{nid}" (use letras, números e hífen).')
        if nid in ids:
            raise ModelError(f'id duplicado: "{nid}".')
        kind = node.get("kind") or ("block" if node.get("children") else "capability")
        if kind not in KINDS:
            raise ModelError(f'"{nid}": kind "{kind}" desconhecido (use {", ".join(sorted(KINDS))}).')
        at = node.get("at")
        if at is not None and (not isinstance(at, list) or len(at) != 4 or not all(isinstance(v, (int, float)) for v in at)):
            raise ModelError(f'"{nid}": "at" deve ser [x, y, largura, altura].')
        if at is None and not positioned_parent:
            raise ModelError(f'"{nid}" ficou sem posição: dê um "at" ao elemento ou ao seu pai.')
        ids.add(nid)
        counts["elements"] += 1
        if kind == "capability":
            counts["capabilities"] += 1
        for child in node.get("children") or []:
            walk(child, True)

    for el in doc["elements"]:
        walk(el, False)

    for i, rel in enumerate(doc.get("relations") or [], start=1):
        if not isinstance(rel, dict):
            raise ModelError(f"Relação {i} precisa ser um objeto.")
        for end in ("from", "to"):
            if str(rel.get(end)) not in ids:
                raise ModelError(f'Relação {i}: "{rel.get(end)}" não existe.')

    counts["relations"] = len(doc.get("relations") or [])
    return counts


def latest(db: Session, model: str = "e2e") -> ArchitectureModelVersion | None:
    return db.scalar(
        select(ArchitectureModelVersion)
        .where(ArchitectureModelVersion.model == model)
        .order_by(ArchitectureModelVersion.version.desc())
        .limit(1)
    )


def save_version(db: Session, text: str, author: User | None, comment: str = "", model: str = "e2e") -> ArchitectureModelVersion:
    validate(text)
    current = db.scalar(
        select(func.max(ArchitectureModelVersion.version)).where(ArchitectureModelVersion.model == model)
    ) or 0
    row = ArchitectureModelVersion(
        model=model, version=current + 1, yaml=text, comment=comment[:500], author_id=author.id if author else None
    )
    db.add(row)
    db.flush()
    return row


def seed_if_empty(db: Session) -> None:
    if latest(db) is not None:
        return
    path = get_settings().architecture_seed
    if path.exists():
        save_version(db, path.read_text(encoding="utf-8"), None, "Modelo inicial do repositório")
        db.commit()
