# SPDX-License-Identifier: Apache-2.0
"""Conversão entre o JSON `LandscapeData` do frontend e as tabelas relacionais.

`assemble()` monta o JSON a partir do banco; `sync()` grava um JSON completo numa única
transação, criando, atualizando e removendo linhas para refletir exatamente o que chegou.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .models import Asset, Category, Group, MapElement, ProjectSettings, Tag, Tool, ToolTag, UseCase
from .sheet import norm_lifecycle, norm_map_kind, norm_style

# Campos opcionais (JSON camelCase -> coluna, conversor). Layout do mapa e ficha do sistema (v2).
GROUP_EXTRA = [("zone", "zone", "s"), ("style", "style", "st"), ("gridRow", "grid_row", "i"),
               ("gridCol", "grid_col", "i"), ("gridW", "grid_w", "i"), ("gridH", "grid_h", "i"),
               ("innerCols", "inner_cols", "i")]
CATEGORY_EXTRA = [("block", "block", "s"), ("blockCols", "block_cols", "i"), ("spanW", "span_w", "i"),
                  ("spanH", "span_h", "i")]
TOOL_EXTRA = [("purpose", "purpose", "s"), ("usage", "usage", "s"), ("accessUrl", "access_url", "s"),
              ("accessInstructions", "access_instructions", "s"), ("owner", "owner", "s"),
              ("contact", "contact", "s"), ("lifecycle", "lifecycle", "lc"), ("docsLinks", "docs_links", "l"),
              ("vendor", "vendor", "s")]


def _extra_out(row: Any, fields: list[tuple[str, str, str]]) -> dict[str, Any]:
    return {k: getattr(row, col) for k, col, _ in fields}


def _extra_in(row: Any, src: dict, fields: list[tuple[str, str, str]]) -> None:
    for k, col, kind in fields:
        v = src.get(k)
        if kind == "i":
            v = _int(v)
            v = v if v is None or v > 0 else None
        elif kind == "st":
            v = norm_style(v)
        elif kind == "lc":
            v = norm_lifecycle(v)
        elif kind == "l":
            v = [str(x).strip() for x in v if str(x).strip()] if isinstance(v, list) else None
            v = v or None
        else:
            v = str(v).strip() if v is not None and str(v).strip() else None
        setattr(row, col, v)


# Chaves de configuração que nunca devem ser persistidas (herança do deploy antigo).
FORBIDDEN_SETTINGS_KEYS = {"accessPassword", "updatedAt"}


class ConflictError(Exception):
    def __init__(self, current: int):
        super().__init__(f"O cadastro foi alterado por outra pessoa (revisão atual {current}).")
        self.current = current


def _clean(d: dict) -> dict:
    """Remove chaves com valor None para o JSON ficar igual ao que o frontend produz."""
    return {k: v for k, v in d.items() if v is not None}


def get_settings_row(db: Session, lock: bool = False) -> ProjectSettings:
    """Linha única de configurações e revisão. `lock` serializa as gravações do cadastro."""
    row = db.get(ProjectSettings, 1, with_for_update=True, populate_existing=True) if lock else db.get(ProjectSettings, 1)
    if row is None:
        row = ProjectSettings(id=1, data={"projectName": "Nova arquitetura"}, revision=0)
        db.add(row)
        db.flush()
    return row


def assemble(db: Session) -> dict[str, Any]:
    settings = get_settings_row(db)
    tags = db.scalars(select(Tag).order_by(Tag.position, Tag.id)).all()
    groups = db.scalars(select(Group).order_by(Group.position, Group.id)).all()
    cats = db.scalars(select(Category).order_by(Category.position, Category.id)).all()
    tools = db.scalars(select(Tool).order_by(Tool.position, Tool.id)).all()
    use_cases = db.scalars(select(UseCase).order_by(UseCase.position, UseCase.id)).all()
    links = db.scalars(select(ToolTag).order_by(ToolTag.tool_id, ToolTag.position)).all()
    elements = db.scalars(select(MapElement).order_by(MapElement.position, MapElement.id)).all()

    tag_ids_by_tool: dict[str, list[str]] = {}
    for link in links:
        tag_ids_by_tool.setdefault(link.tool_id, []).append(link.tag_id)

    return {
        "settings": dict(settings.data or {}),
        "groups": [
            _clean({
                "id": g.id, "title": g.title, "description": g.description, "size": g.size,
                "mermaidCode": g.mermaid_code, "imageUrl": g.image_ref, **_extra_out(g, GROUP_EXTRA),
            })
            for g in groups
        ],
        "categories": [
            _clean({"id": c.id, "title": c.title, "description": c.description, "groupId": c.group_id, "size": c.size,
                    **_extra_out(c, CATEGORY_EXTRA)})
            for c in cats
        ],
        "tools": [
            _clean({
                "id": t.id, "name": t.name, "description": t.description or "", "website": t.website,
                "logoUrl": t.logo_url, "isCustomLogo": t.is_custom_logo, "stars": t.stars,
                "categoryId": t.category_id, "tagIds": tag_ids_by_tool.get(t.id, []), **_extra_out(t, TOOL_EXTRA),
            })
            for t in tools
        ],
        "tags": [_clean({"id": t.id, "name": t.name, "color": t.color}) for t in tags],
        "useCases": [
            _clean({
                "id": u.id, "title": u.title, "description": u.description,
                "mermaidCode": u.mermaid_code, "imageUrl": u.image_ref,
            })
            for u in use_cases
        ],
        "mapElements": [
            _clean({
                "id": e.id, "parentId": e.parent_id, "kind": e.kind, "name": e.name, "description": e.description,
                "at": e.at, "cols": e.cols, "span": e.span, "rows": e.rows, "categoryIds": e.category_ids or None,
                "groupId": e.group_id, "sourceId": e.source_id, "targetId": e.target_id, "style": e.style or None,
            })
            for e in elements
        ],
        "revision": settings.revision,
    }


def _at(v: Any) -> list[float] | None:
    if not isinstance(v, (list, tuple)) or len(v) != 4:
        return None
    try:
        out = [float(x) for x in v]
    except (TypeError, ValueError):
        return None
    return [int(x) if x.is_integer() else x for x in out] if out[2] > 0 and out[3] > 0 else None


STYLE_KEYS = {"fill", "stroke", "color", "shape", "dashed", "arrow", "size", "sysSize", "bold", "points", "align",
              # RF-158: aparência por nível (0 = camadas; 2 = etiquetas de sistema)
              "ovFill", "ovStroke", "ovColor", "ovSize", "sysFill", "sysColor",
              # RF-172/RF-174: conexão em cotovelo e elemento travado
              "route", "locked"}


def clean_style(v: Any) -> dict[str, Any] | None:
    """Estilo do elemento: só chaves conhecidas, valores curtos (cores, forma, fonte, pontos)."""
    if not isinstance(v, dict):
        return None
    out: dict[str, Any] = {}
    for k, val in v.items():
        if k not in STYLE_KEYS or val in (None, "", False):
            continue
        if k == "points":
            if isinstance(val, (list, tuple)) and len(val) == 4:
                try:
                    out[k] = [float(x) for x in val]
                except (TypeError, ValueError):
                    pass
        elif isinstance(val, (bool, int, float)):
            out[k] = val
        else:
            out[k] = str(val)[:40]
    return out or None


def _sync_map(db: Session, elements: list[dict[str, Any]], seen_cats: set[str],
              seen_groups: set[str] | None = None) -> int:
    """Substitui o desenho exato do mapa (RF-140). Categorias inexistentes saem das caixas."""
    db.execute(delete(MapElement))
    ids: set[str] = set()
    rows: list[MapElement] = []
    for pos, e in enumerate(elements):
        eid = _str(e.get("id")).strip()[:64]
        if not eid or eid in ids:
            continue
        ids.add(eid)
        cats = [c for c in (e.get("categoryIds") or []) if _str(c) in seen_cats]
        rows.append(MapElement(
            id=eid, parent_id=_str(e.get("parentId")).strip() or None, position=pos,
            kind=norm_map_kind(e.get("kind")) or "box", name=_str(e.get("name"))[:255],
            description=e.get("description") or None, at=_at(e.get("at")),
            cols=_pos_int(e.get("cols")), span=_pos_int(e.get("span")), rows=_pos_int(e.get("rows")),
            category_ids=list(dict.fromkeys(cats)) or None,
            group_id=(_str(e.get("groupId")).strip() or None) if seen_groups is None or _str(e.get("groupId")) in seen_groups else None,
            source_id=_str(e.get("sourceId")).strip()[:64] or None, target_id=_str(e.get("targetId")).strip()[:64] or None,
            style=clean_style(e.get("style")),
        ))
    for row in rows:  # pai inexistente -> elemento vai para a raiz
        if row.parent_id and row.parent_id not in ids:
            row.parent_id = None
    # conexão sem as duas pontas não existe
    rows = [row for row in rows if row.kind != "link" or (row.source_id in ids and row.target_id in ids)]
    db.add_all(rows)
    return len(rows)


def _pos_int(v: Any) -> int | None:
    n = _int(v)
    return n if n and n > 0 else None


def put_asset(db: Session, asset_id: str, content: str) -> None:
    row = db.get(Asset, asset_id)
    size = len(content.encode())
    if row is None:
        db.add(Asset(id=asset_id, content=content, size_bytes=size))
    elif row.content != content:
        row.content = content
        row.size_bytes = size


def _offload(db: Session, value: Any, asset_id: str) -> Any:
    """Conteúdo inline (data URL) vai para a tabela `assets` e vira `ref:<id>`."""
    if isinstance(value, str) and value.startswith("data:"):
        put_asset(db, asset_id, value)
        return f"ref:{asset_id}"
    return value


def _str(v: Any, default: str = "") -> str:
    return default if v is None else str(v)


def _int(v: Any) -> int | None:
    try:
        return None if v is None or v == "" else int(v)
    except (TypeError, ValueError):
        return None


def sync(db: Session, payload: dict[str, Any], base_revision: int | None = None) -> dict[str, Any]:
    """Grava o landscape completo. Retorna um resumo com contagens e itens descartados."""
    settings_row = get_settings_row(db, lock=True)
    if base_revision is not None and base_revision != settings_row.revision:
        raise ConflictError(settings_row.revision)

    report: dict[str, Any] = {"dropped": {"categories": [], "tools": [], "tagLinks": 0}}

    # Configurações (sem chaves proibidas; imagem e JSON C4 vão para assets)
    settings = {k: v for k, v in dict(payload.get("settings") or {}).items() if k not in FORBIDDEN_SETTINGS_KEYS}
    settings["e2eImageUrl"] = _offload(db, settings.get("e2eImageUrl"), "e2e_main")
    c4 = settings.get("e2eDiagramJson")
    if isinstance(c4, str) and c4 and not c4.startswith("ref:"):
        put_asset(db, "e2e_c4_json", c4)
        settings["e2eDiagramJson"] = "ref:e2e_c4_json"
    settings_row.data = _clean(settings)

    # Tags
    tag_rows = {t.id: t for t in db.scalars(select(Tag)).all()}
    seen_tags: set[str] = set()
    for pos, t in enumerate(payload.get("tags") or []):
        tid = _str(t.get("id"))
        if not tid or tid in seen_tags:
            continue
        seen_tags.add(tid)
        row = tag_rows.get(tid) or Tag(id=tid)
        row.name, row.color, row.position = _str(t.get("name")), t.get("color"), pos
        db.add(row)

    db.flush()

    # Grupos
    group_rows = {g.id: g for g in db.scalars(select(Group)).all()}
    seen_groups: set[str] = set()
    for pos, g in enumerate(payload.get("groups") or []):
        gid = _str(g.get("id"))
        if not gid or gid in seen_groups:
            continue
        seen_groups.add(gid)
        row = group_rows.get(gid) or Group(id=gid)
        row.title, row.description, row.size = _str(g.get("title")), g.get("description"), _int(g.get("size"))
        row.mermaid_code, row.position = g.get("mermaidCode"), pos
        row.image_ref = _offload(db, g.get("imageUrl"), f"group_{gid}")
        _extra_in(row, g, GROUP_EXTRA)
        db.add(row)

    db.flush()

    # Categorias (descarta as que apontam para grupo inexistente)
    cat_rows = {c.id: c for c in db.scalars(select(Category)).all()}
    seen_cats: set[str] = set()
    for pos, c in enumerate(payload.get("categories") or []):
        cid = _str(c.get("id"))
        if not cid or cid in seen_cats:
            continue
        if _str(c.get("groupId")) not in seen_groups:
            report["dropped"]["categories"].append(cid)
            continue
        seen_cats.add(cid)
        row = cat_rows.get(cid) or Category(id=cid)
        row.group_id, row.title = _str(c.get("groupId")), _str(c.get("title"))
        row.description, row.size, row.position = c.get("description"), _int(c.get("size")), pos
        _extra_in(row, c, CATEGORY_EXTRA)
        db.add(row)

    db.flush()

    # Sistemas
    tool_rows = {t.id: t for t in db.scalars(select(Tool)).all()}
    seen_tools: set[str] = set()
    links: list[ToolTag] = []
    for pos, t in enumerate(payload.get("tools") or []):
        tid = _str(t.get("id"))
        if not tid or tid in seen_tools:
            continue
        if _str(t.get("categoryId")) not in seen_cats:
            report["dropped"]["tools"].append(tid)
            continue
        seen_tools.add(tid)
        row = tool_rows.get(tid) or Tool(id=tid)
        row.category_id, row.name = _str(t.get("categoryId")), _str(t.get("name"))
        row.description, row.website = _str(t.get("description")), t.get("website")
        row.logo_url, row.is_custom_logo, row.stars = t.get("logoUrl"), t.get("isCustomLogo"), _int(t.get("stars"))
        row.position = pos
        _extra_in(row, t, TOOL_EXTRA)
        db.add(row)
        seen_link: set[str] = set()
        for lpos, tag_id in enumerate(t.get("tagIds") or []):
            tag_id = _str(tag_id)
            if tag_id in seen_tags and tag_id not in seen_link:
                seen_link.add(tag_id)
                links.append(ToolTag(tool_id=tid, tag_id=tag_id, position=lpos))
            else:
                report["dropped"]["tagLinks"] += 1

    db.flush()

    # Casos de uso
    uc_rows = {u.id: u for u in db.scalars(select(UseCase)).all()}
    seen_ucs: set[str] = set()
    for pos, u in enumerate(payload.get("useCases") or []):
        uid = _str(u.get("id"))
        if not uid or uid in seen_ucs:
            continue
        seen_ucs.add(uid)
        row = uc_rows.get(uid) or UseCase(id=uid)
        row.title, row.description, row.mermaid_code = _str(u.get("title")), u.get("description"), u.get("mermaidCode")
        row.image_ref, row.position = _offload(db, u.get("imageUrl"), f"usecase_{uid}"), pos
        db.add(row)

    db.flush()

    # Remoções: filhos primeiro
    db.execute(delete(ToolTag))
    if seen_tools:
        db.execute(delete(Tool).where(Tool.id.not_in(seen_tools)))
    else:
        db.execute(delete(Tool))
    for model, seen in ((Category, seen_cats), (Group, seen_groups), (Tag, seen_tags), (UseCase, seen_ucs)):
        db.execute(delete(model).where(model.id.not_in(seen)) if seen else delete(model))
    db.flush()
    db.add_all(links)

    # Desenho exato do mapa: só muda quando o documento traz a chave (clientes antigos não apagam)
    if "mapElements" in payload:
        map_count = _sync_map(db, list(payload.get("mapElements") or []), seen_cats, seen_groups)
    else:
        kept = db.scalars(select(MapElement)).all()
        for row in kept:
            if row.category_ids and any(c not in seen_cats for c in row.category_ids):
                row.category_ids = [c for c in row.category_ids if c in seen_cats] or None
            if row.group_id and row.group_id not in seen_groups:
                row.group_id = None
        map_count = len(kept)

    settings_row.revision += 1
    db.flush()
    report.update(
        revision=settings_row.revision,
        counts={
            "groups": len(seen_groups), "categories": len(seen_cats), "tools": len(seen_tools),
            "tags": len(seen_tags), "useCases": len(seen_ucs), "tagLinks": len(links),
            "mapElements": map_count,
        },
    )
    return report
