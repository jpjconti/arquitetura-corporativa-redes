# SPDX-License-Identifier: Apache-2.0
"""Arquitetura como código: a arquitetura inteira em um único YAML, e o CSV de todas as camadas.

Formato do pacote (apiVersion acd/v1):

    apiVersion: acd/v1
    kind: ArchitectureBundle
    project: {name, description, version, status, lastUpdated, themeColor}
    tags: [{id, name, color}]
    layers:                       # nível 0 — macro camadas (Group)
      - id, title, description, size, mermaid
        components:               # nível 1 — componentes / subcamadas (Category)
          - id, title, description, size
            systems:              # nível 2 — sistemas (Tool)
              - id, name, description, website, tags: [nome ou id]
    useCases: [{id, title, description, mermaid}]
    e2e: { ...modelo do mapa E2E (mesmo formato de architecture/e2e.arch.yaml) }

Ids são opcionais na importação: quando faltam, são gerados a partir do título.
Tags podem ser referenciadas por id ou por nome. Isso permite montar qualquer arquitetura
do zero escrevendo só o YAML.
"""

from __future__ import annotations

import csv
import io
import re
import unicodedata
from typing import Any

import yaml
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import architecture
from .landscape import assemble
from .models import Asset

API_VERSION = "acd/v1"
PROJECT_KEYS = {
    "name": "projectName", "description": "projectDescription", "version": "version",
    "status": "internalStatus", "lastUpdated": "lastUpdated", "themeColor": "themeColor",
}


class BundleError(ValueError):
    pass


def _slug(text: str) -> str:
    t = unicodedata.normalize("NFD", text or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:60] or "item"


class _Ids:
    def __init__(self) -> None:
        self.used: set[str] = set()

    def take(self, wanted: Any, prefix: str, title: str) -> str:
        base = str(wanted) if wanted else f"{prefix}_{_slug(title)}"
        cand, n = base, 2
        while cand in self.used:
            cand, n = f"{base}-{n}", n + 1
        self.used.add(cand)
        return cand


def _drop_none(d: dict) -> dict:
    return {k: v for k, v in d.items() if v not in (None, "", [])}


class _Literal(str):
    pass


def _literal_repr(dumper: yaml.Dumper, data: str) -> yaml.Node:
    return dumper.represent_scalar("tag:yaml.org,2002:str", data, style="|")


class _Dumper(yaml.SafeDumper):
    pass


_Dumper.add_representer(_Literal, _literal_repr)


def _list_repr(dumper: yaml.Dumper, data: list) -> yaml.Node:
    """Listas curtas de valores simples ficam numa linha: at: [20, 380, 860, 150], tags: [Core]."""
    flow = len(data) <= 8 and all(isinstance(x, (int, float, str)) and len(str(x)) < 40 for x in data)
    return dumper.represent_sequence("tag:yaml.org,2002:seq", data, flow_style=flow)


_Dumper.add_representer(list, _list_repr)


def _text(v: Any) -> Any:
    """Textos de várias linhas saem em bloco literal, mais legíveis em diff."""
    return _Literal(v) if isinstance(v, str) and "\n" in v else v


# --- Exportação ---------------------------------------------------------------------------


def to_bundle(db: Session, include_images: bool = False) -> dict[str, Any]:
    data = assemble(db)
    assets = {a.id: a.content for a in db.scalars(select(Asset)).all()} if include_images else {}

    def img(v: Any) -> Any:
        if include_images and isinstance(v, str) and v.startswith("ref:"):
            return assets.get(v[4:], v)
        return v

    tag_name = {t["id"]: t["name"] for t in data["tags"]}
    cats_by_group: dict[str, list[dict]] = {}
    for c in data["categories"]:
        cats_by_group.setdefault(c["groupId"], []).append(c)
    tools_by_cat: dict[str, list[dict]] = {}
    for t in data["tools"]:
        tools_by_cat.setdefault(t["categoryId"], []).append(t)

    s = data["settings"]
    project = _drop_none({k: s.get(v) for k, v in PROJECT_KEYS.items()})
    extras = _drop_none({
        "ragEnabled": s.get("ragEnabled"), "ragEndpoint": s.get("ragEndpoint"),
        "e2eMermaid": _text(s.get("e2eMermaid")),
        "e2eImage": img(s.get("e2eImageUrl")),
    })
    if extras:
        project["settings"] = extras

    layers = []
    for g in data["groups"]:
        comps = []
        for c in cats_by_group.get(g["id"], []):
            systems = [
                _drop_none({
                    "id": t["id"], "name": t["name"], "description": _text(t.get("description")),
                    "website": t.get("website"), "logoUrl": t.get("logoUrl") if include_images or not str(t.get("logoUrl") or "").startswith("data:") else None,
                    "tags": [tag_name.get(x, x) for x in t.get("tagIds", [])],
                })
                for t in tools_by_cat.get(c["id"], [])
            ]
            comps.append(_drop_none({
                "id": c["id"], "title": c["title"], "description": _text(c.get("description")),
                "size": c.get("size"), "systems": systems,
            }))
        layers.append(_drop_none({
            "id": g["id"], "title": g["title"], "description": _text(g.get("description")), "size": g.get("size"),
            "mermaid": _text(g.get("mermaidCode")), "image": img(g.get("imageUrl")),
            "components": comps,
        }))

    bundle: dict[str, Any] = {
        "apiVersion": API_VERSION,
        "kind": "ArchitectureBundle",
        "project": project,
        "tags": [_drop_none({"id": t["id"], "name": t["name"], "color": t.get("color")}) for t in data["tags"]],
        "layers": layers,
        "useCases": [
            _drop_none({
                "id": u["id"], "title": u["title"], "description": _text(u.get("description")),
                "mermaid": _text(u.get("mermaidCode")), "image": img(u.get("imageUrl")),
            })
            for u in data["useCases"]
        ],
    }
    model = architecture.latest(db)
    if model:
        bundle["e2e"] = yaml.safe_load(model.yaml)
    return bundle


def dump(bundle: dict[str, Any]) -> str:
    header = (
        "# Arquitetura como código — pacote completo (apiVersion acd/v1)\n"
        "# Importe com: python -m app.cli import-code <arquivo> ou pelo portal (Importar código).\n"
    )
    return header + yaml.dump(bundle, Dumper=_Dumper, allow_unicode=True, sort_keys=False, width=110)


# --- Importação ---------------------------------------------------------------------------


def parse(text: str) -> dict[str, Any]:
    try:
        doc = yaml.safe_load(text)
    except yaml.YAMLError as e:
        mark = getattr(e, "problem_mark", None)
        raise BundleError(f"YAML inválido{f' (linha {mark.line + 1})' if mark else ''}: {getattr(e, 'problem', e)}") from e
    if not isinstance(doc, dict):
        raise BundleError("O arquivo precisa ser um objeto YAML.")
    if doc.get("apiVersion") not in (None, API_VERSION):
        raise BundleError(f"apiVersion não suportada: {doc.get('apiVersion')} (esperado {API_VERSION}).")
    if not isinstance(doc.get("layers", []), list):
        raise BundleError('"layers" precisa ser uma lista.')
    return doc


def to_landscape(doc: dict[str, Any]) -> tuple[dict[str, Any], str | None]:
    """Converte o pacote no formato LandscapeData. Retorna também o YAML do modelo E2E, se houver."""
    ids = _Ids()
    project = doc.get("project") or {}
    settings = {v: project[k] for k, v in PROJECT_KEYS.items() if project.get(k) is not None}
    extra = project.get("settings") or {}
    for k in ("ragEnabled", "ragEndpoint", "e2eMermaid"):
        if extra.get(k) is not None:
            settings[k] = extra[k]
    if extra.get("e2eImage"):
        settings["e2eImageUrl"] = extra["e2eImage"]

    tags, tag_lookup = [], {}
    for t in doc.get("tags") or []:
        if not isinstance(t, dict) or not t.get("name"):
            raise BundleError("Cada tag precisa de um nome.")
        tid = ids.take(t.get("id"), "tag", t["name"])
        tags.append(_drop_none({"id": tid, "name": str(t["name"]), "color": t.get("color")}))
        tag_lookup[tid] = tid
        tag_lookup[str(t["name"]).strip().lower()] = tid

    groups, cats, tools = [], [], []
    for li, layer in enumerate(doc.get("layers") or [], start=1):
        if not isinstance(layer, dict) or not layer.get("title"):
            raise BundleError(f"Camada {li}: falta o título.")
        gid = ids.take(layer.get("id"), "g", layer["title"])
        groups.append(_drop_none({
            "id": gid, "title": str(layer["title"]), "description": layer.get("description"),
            "size": layer.get("size"), "mermaidCode": layer.get("mermaid"), "imageUrl": layer.get("image"),
        }))
        for ci, comp in enumerate(layer.get("components") or [], start=1):
            if not isinstance(comp, dict) or not comp.get("title"):
                raise BundleError(f'Camada "{layer["title"]}", componente {ci}: falta o título.')
            cid = ids.take(comp.get("id"), "c", comp["title"])
            cats.append(_drop_none({
                "id": cid, "title": str(comp["title"]), "description": comp.get("description"),
                "groupId": gid, "size": comp.get("size"),
            }))
            for si, sysd in enumerate(comp.get("systems") or [], start=1):
                if isinstance(sysd, str):
                    sysd = {"name": sysd}
                if not isinstance(sysd, dict) or not sysd.get("name"):
                    raise BundleError(f'Componente "{comp["title"]}", sistema {si}: falta o nome.')
                tag_ids = []
                for ref in sysd.get("tags") or []:
                    key = str(ref).strip()
                    tid = tag_lookup.get(key) or tag_lookup.get(key.lower())
                    if not tid:
                        raise BundleError(f'Sistema "{sysd["name"]}": tag "{ref}" não declarada em "tags".')
                    tag_ids.append(tid)
                tools.append(_drop_none({
                    "id": ids.take(sysd.get("id"), "t", f"{comp['title']}-{sysd['name']}"),
                    "name": str(sysd["name"]), "description": sysd.get("description") or "",
                    "website": sysd.get("website"), "logoUrl": sysd.get("logoUrl"),
                    "categoryId": cid, "tagIds": tag_ids,
                }) | {"description": sysd.get("description") or "", "tagIds": tag_ids})

    use_cases = []
    for ui, uc in enumerate(doc.get("useCases") or [], start=1):
        if not isinstance(uc, dict) or not uc.get("title"):
            raise BundleError(f"Caso de uso {ui}: falta o título.")
        use_cases.append(_drop_none({
            "id": ids.take(uc.get("id"), "uc", uc["title"]), "title": str(uc["title"]),
            "description": uc.get("description"), "mermaidCode": uc.get("mermaid"), "imageUrl": uc.get("image"),
        }))

    e2e_yaml = None
    if doc.get("e2e"):
        e2e_yaml = yaml.dump(doc["e2e"], Dumper=_Dumper, allow_unicode=True, sort_keys=False, width=110)
        try:
            architecture.validate(e2e_yaml)
        except architecture.ModelError as e:
            raise BundleError(f"Modelo E2E: {e}") from e

    landscape = {"settings": settings, "tags": tags, "groups": groups, "categories": cats, "tools": tools,
                 "useCases": use_cases}
    return landscape, e2e_yaml


# --- CSV -------------------------------------------------------------------------------------

# As 10 primeiras colunas seguem o formato que o portal já importa (Importar CSV);
# as seguintes trazem ids e o vínculo com o mapa E2E.
CSV_HEADERS = [
    "Group", "Group Description", "Group Size", "Category", "Category Description", "Category Size",
    "Tool Name", "Website", "Description", "Tags",
    "Layer ID", "Component ID", "System ID", "E2E Boxes",
]


def _norm_key(s: str) -> str:
    t = unicodedata.normalize("NFD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", t).strip()


def e2e_boxes_by_category(db: Session) -> dict[str, list[str]]:
    """Mapa título de categoria (normalizado) → ids de caixas do E2E que apontam para ela via `portal:`."""
    model = architecture.latest(db)
    out: dict[str, list[str]] = {}
    if not model:
        return out

    def walk(n: Any) -> None:
        if not isinstance(n, dict):
            return
        for key in ([n["portal"]] if isinstance(n.get("portal"), str) else n.get("portal") or []):
            out.setdefault(_norm_key(str(key)), []).append(str(n.get("id")))
        for c in n.get("children") or []:
            walk(c)

    for el in (yaml.safe_load(model.yaml) or {}).get("elements", []):
        walk(el)
    return out


def landscape_csv(db: Session) -> str:
    data = assemble(db)
    boxes = e2e_boxes_by_category(db)
    tag_name = {t["id"]: t["name"] for t in data["tags"]}
    buf = io.StringIO()
    w = csv.writer(buf, quoting=csv.QUOTE_ALL)
    w.writerow(CSV_HEADERS)
    for g in data["groups"]:
        g_cols = [g["title"], g.get("description", ""), g.get("size", 3)]
        cats = [c for c in data["categories"] if c["groupId"] == g["id"]]
        if not cats:
            w.writerow(g_cols + [""] * 7 + [g["id"], "", "", ""])
            continue
        for c in cats:
            c_cols = [c["title"], c.get("description", ""), c.get("size", 3)]
            box = " | ".join(boxes.get(_norm_key(c["title"]), []))
            tools = [t for t in data["tools"] if t["categoryId"] == c["id"]]
            if not tools:
                w.writerow(g_cols + c_cols + [""] * 4 + [g["id"], c["id"], "", box])
                continue
            for t in tools:
                tags = ", ".join(tag_name.get(x, x) for x in t.get("tagIds", []))
                w.writerow(g_cols + c_cols + [t["name"], t.get("website", ""), t.get("description", ""), tags,
                                              g["id"], c["id"], t["id"], box])
    return "﻿" + buf.getvalue()


def e2e_csv(db: Session) -> str:
    """Uma linha por caixa do mapa E2E, com caminho, tipo, posição e chaves do portal."""
    model = architecture.latest(db)
    buf = io.StringIO()
    w = csv.writer(buf, quoting=csv.QUOTE_ALL)
    w.writerow(["Box ID", "Kind", "Name", "Parent ID", "Path", "Level", "Portal Categories", "At"])
    if model:
        def walk(n: Any, parent: str, path: list[str], depth: int) -> None:
            if not isinstance(n, dict) or n.get("spacer"):
                return
            kind = n.get("kind") or ("block" if n.get("children") else "capability")
            name = str(n.get("name") or n.get("id"))
            portal = n.get("portal")
            portal = " | ".join([portal] if isinstance(portal, str) else portal or [])
            w.writerow([n.get("id"), kind, name, parent, " > ".join(path + [name]), depth, portal,
                        " ".join(str(v) for v in n.get("at") or [])])
            for c in n.get("children") or []:
                walk(c, str(n.get("id")), path + [name], depth + 1)

        for el in (yaml.safe_load(model.yaml) or {}).get("elements", []):
            walk(el, "", [], 0)
        rel = yaml.safe_load(model.yaml).get("relations") or []
        w.writerow([])
        w.writerow(["Relation From", "Relation To", "Label", "Bidirectional"])
        for r in rel:
            w.writerow([r.get("from"), r.get("to"), r.get("label", ""), "sim" if r.get("both") else "não"])
    return "﻿" + buf.getvalue()
