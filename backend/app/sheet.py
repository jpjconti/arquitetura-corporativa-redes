# SPDX-License-Identifier: Apache-2.0
"""Planilha v2: o formato de cadastro do portal (RF-110 a RF-115, ADR-007).

Uma linha por sistema; linhas sem sistema criam componentes vazios. As colunas são reconhecidas
pelo **nome do cabeçalho** (inglês, com sinônimos em português), em qualquer ordem, então a
planilha antiga de 10 colunas continua válida. Além de camadas, componentes, sistemas e tags, a
planilha traz o **layout do mapa** (zona, estilo, posição na grade de 24 colunas, blocos, tamanho
das caixas) e a **ficha de cada sistema**.

`parse()` transforma o texto CSV no JSON `LandscapeData` (o mesmo que `/api/landscape` usa) e num
relatório; `export()` faz o caminho inverso. Reimportar uma exportação reproduz o mesmo cadastro,
porque os ids vão nas colunas Layer ID, Component ID e System ID.
"""

from __future__ import annotations

import csv
import io
import re
import unicodedata
import uuid
from functools import lru_cache
from typing import Any

# --- Vocabulário ---------------------------------------------------------------------------

STYLES = {"layer": "camada", "external": "externo", "bar": "barra"}  # código -> rótulo na planilha
LIFECYCLE = {  # código -> rótulo na planilha (lista fixa, RF-120)
    "in_use": "Em uso",
    "deploying": "Em implantação",
    "planned": "Previsto",
    "retiring": "A descontinuar",
    "retired": "Descontinuado",
}

# campo interno -> cabeçalho canônico (ordem da exportação), sinônimos aceitos na importação
COLUMNS: list[tuple[str, str, tuple[str, ...]]] = [
    ("group", "Group", ("Camada", "Macro camada", "Layer")),
    ("group_desc", "Group Description", ("Descrição da camada", "Layer Description")),
    ("zone", "Group Zone", ("Zona", "Zone")),
    ("style", "Group Style", ("Estilo da camada", "Estilo", "Style")),
    ("row", "Group Row", ("Linha", "Row")),
    ("col", "Group Column", ("Coluna", "Column")),
    ("w", "Group Width", ("Largura", "Width")),
    ("h", "Group Height", ("Altura", "Height")),
    ("inner_cols", "Group Columns", ("Colunas da camada", "Columns")),
    ("block", "Block", ("Bloco",)),
    ("block_cols", "Block Columns", ("Colunas do bloco",)),
    ("cat", "Category", ("Componente", "Categoria", "Component")),
    ("cat_desc", "Category Description", ("Descrição do componente", "Component Description")),
    ("span_w", "Category Width", ("Largura do componente", "Component Width")),
    ("span_h", "Category Height", ("Altura do componente", "Component Height")),
    ("tool", "Tool Name", ("Sistema", "System", "System Name", "Nome do sistema")),
    ("desc", "Description", ("Descrição", "O que é", "Descrição do sistema")),
    ("purpose", "Purpose", ("Para que serve", "Finalidade")),
    ("usage", "Usage", ("Como é usado", "Uso")),
    ("access_url", "Access URL", ("Link de acesso", "URL de acesso")),
    ("access_instructions", "Access Instructions", ("Como acessar", "Instruções de acesso")),
    ("owner", "Owner", ("Responsável", "Time responsável")),
    ("contact", "Contact", ("Contato",)),
    ("lifecycle", "Lifecycle Status", ("Ciclo de vida", "Status do ciclo de vida", "Status")),
    ("docs", "Documentation Links", ("Documentação", "Links de documentação")),
    ("vendor", "Vendor", ("Fornecedor", "Produto", "Fornecedor / produto")),
    ("website", "Website", ("Site",)),
    ("tags", "Tags", ("Tag", "Classificações")),
    ("group_size", "Group Size", ()),
    ("cat_size", "Category Size", ()),
    ("layer_id", "Layer ID", ()),
    ("comp_id", "Component ID", ()),
    ("sys_id", "System ID", ()),
    # Desenho exato do mapa (RF-140): linhas com Map ID descrevem o desenho, não o cadastro
    ("map_id", "Map ID", ("ID no mapa",)),
    ("map_parent", "Map Parent", ("Pai no mapa",)),
    ("map_kind", "Map Kind", ("Tipo no mapa",)),
    ("map_name", "Map Name", ("Nome no mapa",)),
    ("map_desc", "Map Description", ("Descrição no mapa",)),
    ("map_x", "Map X", ()),
    ("map_y", "Map Y", ()),
    ("map_w", "Map Width", ("Largura no mapa",)),
    ("map_h", "Map Height", ("Altura no mapa",)),
    ("map_cols", "Map Columns", ("Colunas no mapa",)),
    ("map_span", "Map Span", ("Colunas ocupadas",)),
    ("map_rows", "Map Rows", ("Linhas ocupadas",)),
    ("map_comps", "Map Components", ("Componentes no mapa",)),
    ("map_layer", "Map Layer", ("Camada no mapa",)),
    ("map_from", "Map From", ("De",)),
    ("map_to", "Map To", ("Para",)),
    ("map_style", "Map Style", ("Estilo no mapa",)),
]
MAP_FIELDS = [f for f, _, _ in COLUMNS if f.startswith("map_")]
IGNORED = {"e2e boxes"}  # colunas de exportações antigas, sem efeito


def _key(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()


ALIASES: dict[str, str] = {}
for _field, _canon, _alts in COLUMNS:
    for _name in (_canon, *_alts):
        ALIASES.setdefault(_key(_name), _field)


def norm_style(v: Any) -> str | None:
    k = _key(str(v or ""))
    for code, label in STYLES.items():
        if k in (code, _key(label)):
            return code
    return None


MAP_KINDS = {  # código -> sinônimos aceitos
    "zone": ("zona", "moldura"), "layer": ("camada",), "block": ("bloco",),
    "box": ("caixa", "componente", "capability", "modulo"), "actor": ("ator", "externo"), "spacer": ("espaco", "vazio"),
    "text": ("texto", "anotacao"), "shape": ("forma",), "link": ("conexao", "seta", "ligacao"),
}


def parse_style(v: str) -> dict[str, Any] | None:
    """"fill=#fff; stroke=#334155; shape=ellipse; points=10,20,90,20" → dict."""
    out: dict[str, Any] = {}
    for part in re.split(r"\s*;\s*", v or ""):
        if "=" not in part:
            continue
        k, val = (x.strip() for x in part.split("=", 1))
        if k == "points":
            nums = [_num(x) for x in val.split(",")]
            if len(nums) == 4 and all(n is not None for n in nums):
                out[k] = nums
        elif k in ("dashed", "bold", "locked"):
            out[k] = val.lower() in ("1", "true", "sim", "yes")
        elif k in ("size", "sysSize", "ovSize"):
            n = _num(val)
            if n:
                out[k] = n
        elif k and val:
            out[k] = val
    return out or None


def format_style(st: dict[str, Any] | None) -> str:
    if not st:
        return ""
    parts = []
    for k, v in st.items():
        if k == "points":
            v = ",".join(str(int(x) if float(x).is_integer() else x) for x in v)
        elif isinstance(v, bool):
            v = "1" if v else "0"
        parts.append(f"{k}={v}")
    return "; ".join(parts)


def norm_map_kind(v: Any) -> str | None:
    k = _key(str(v or ""))
    for code, alts in MAP_KINDS.items():
        if k == code or k in alts:
            return code
    return None


def norm_lifecycle(v: Any) -> str | None:
    k = _key(str(v or ""))
    extra = {"in use": "in_use", "deploying": "deploying", "planned": "planned", "retiring": "retiring",
             "retired": "retired", "em implantacao": "deploying"}
    for code, label in LIFECYCLE.items():
        if k in (_key(code), _key(label)):
            return code
    return extra.get(k)


# --- Acentos quebrados (herança de exportações antigas) ------------------------------------

BAD = "�"
ACCENTED = "áàâãéêíóôõúçü"
WORD = re.compile(rf"[0-9A-Za-zÀ-ÖØ-öø-ÿ{BAD}]+")
MANUAL = {"un��o": "função", "�pticas": "ópticas", "�ptica": "óptica", "�ptico": "óptico"}


@lru_cache(maxsize=1)
def _dictionary() -> dict[str, int] | None:
    try:
        from spellchecker import SpellChecker
    except ImportError:
        return None
    return dict(SpellChecker(language="pt").word_frequency.dictionary)


class AccentFixer:
    """Restaura `�` palavra a palavra: vocabulário da planilha → dicionário pt → tabela manual."""

    def __init__(self, texts: list[str]) -> None:
        self.vocab: dict[str, int] = {}
        for t in texts:
            for w in WORD.findall(t):
                if BAD not in w:
                    self.vocab[w.lower()] = self.vocab.get(w.lower(), 0) + 1
        self.cache: dict[str, str | None] = {}
        self.fixed: dict[str, str] = {}
        self.unresolved: set[str] = set()

    def _resolve(self, word: str) -> str | None:
        low = word.lower()
        if low in MANUAL:
            return MANUAL[low]
        pat = re.compile("^" + re.escape(low).replace(re.escape(BAD), f"[{ACCENTED}]") + "$")
        for source in (self.vocab, _dictionary() or {}):
            hits = [w for w in source if pat.match(w)]
            if hits:
                return max(hits, key=lambda w: source[w])
        return None

    def __call__(self, text: str) -> str:
        if not text or BAD not in text:
            return text

        def sub(m: re.Match) -> str:
            w = m.group(0)
            if BAD not in w:
                return w
            if w not in self.cache:
                self.cache[w] = self._resolve(w)
            fix = self.cache[w]
            if fix is None:
                self.unresolved.add(w)
                return w
            out = fix.upper() if w.isupper() else (fix[:1].upper() + fix[1:] if w[:1].isupper() else fix)
            self.fixed[w] = out
            return out

        return WORD.sub(sub, text)


# --- Importação ----------------------------------------------------------------------------


def is_sheet(text: str) -> bool:
    first = text.lstrip("﻿").split("\n", 1)[0]
    try:
        cols = next(csv.reader([first]))
    except (csv.Error, StopIteration):
        return False
    fields = {ALIASES.get(_key(c)) for c in cols}
    return "group" in fields and "cat" in fields


def _int(v: str) -> int | None:
    try:
        n = int(float(str(v).strip()))
    except ValueError:
        return None
    return n if n > 0 else None


def _new_id(prefix: str) -> str:
    return f"{prefix}{uuid.uuid4().hex[:12]}"


def _slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", _key(s)).strip("_") or "x"


def parse(text: str) -> tuple[dict[str, Any], dict[str, Any]]:
    """CSV → (LandscapeData sem `settings`, relatório)."""
    reader = csv.reader(io.StringIO(text.lstrip("﻿")))
    rows: list[tuple[int, list[str]]] = []
    start = 1
    for r in reader:
        rows.append((start, r))
        start = reader.line_num + 1
    if not rows:
        raise ValueError("Planilha vazia.")
    header = rows[0][1]
    index: dict[str, int] = {}
    unknown: list[str] = []
    for i, name in enumerate(header):
        field = ALIASES.get(_key(name))
        if field and field not in index:
            index[field] = i
        elif name.strip() and _key(name) not in IGNORED and not field:
            unknown.append(name.strip())
    if "group" not in index or "cat" not in index:
        raise ValueError("A planilha precisa das colunas Group (Camada) e Category (Componente).")

    body = [(ln, r) for ln, r in rows[1:] if any(c.strip() for c in r)]
    fix = AccentFixer([c for _, r in body for c in r])

    def get(r: list[str], field: str) -> str:
        i = index.get(field)
        return fix(r[i].strip()) if i is not None and i < len(r) else ""

    groups: dict[str, dict[str, Any]] = {}
    cats: dict[tuple[str, str, str], dict[str, Any]] = {}
    tools: list[dict[str, Any]] = []
    seen_tool: dict[tuple[str, str], dict[str, Any]] = {}
    tag_ids: dict[str, str] = {}
    tags: list[dict[str, Any]] = []
    duplicates: list[dict[str, Any]] = []
    warnings: list[str] = []

    map_rows: list[tuple[int, dict[str, str]]] = []

    def setfirst(d: dict[str, Any], key: str, value: Any) -> None:
        if value not in (None, "") and d.get(key) in (None, ""):
            d[key] = value

    for line, r in body:
        if get(r, "map_id"):
            map_rows.append((line, {f: get(r, f) for f in MAP_FIELDS}))
            continue
        gname, cname = get(r, "group"), get(r, "cat")
        if not gname or not cname:
            warnings.append(f"Linha {line}: sem Group ou Category, ignorada.")
            continue
        gkey = gname.casefold()
        g = groups.get(gkey)
        if g is None:
            g = groups[gkey] = {"id": get(r, "layer_id") or f"g_{_slug(gname)}", "title": gname}
        setfirst(g, "description", get(r, "group_desc"))
        setfirst(g, "size", _int(get(r, "group_size")))
        setfirst(g, "zone", get(r, "zone"))
        raw_style = get(r, "style")
        if raw_style and not norm_style(raw_style):
            warnings.append(f"Linha {line}: Group Style \"{raw_style}\" desconhecido (use camada, externo ou barra).")
        setfirst(g, "style", norm_style(raw_style))
        for fld, key in (("row", "gridRow"), ("col", "gridCol"), ("w", "gridW"), ("h", "gridH"),
                         ("inner_cols", "innerCols")):
            setfirst(g, key, _int(get(r, fld)))

        block = get(r, "block")
        ckey = (gkey, block.casefold(), cname.casefold())
        c = cats.get(ckey)
        if c is None:
            c = cats[ckey] = {"id": get(r, "comp_id") or _new_id("c_"), "title": cname, "groupId": g["id"]}
            if block:
                c["block"] = block
        setfirst(c, "description", get(r, "cat_desc"))
        setfirst(c, "size", _int(get(r, "cat_size")))
        setfirst(c, "blockCols", _int(get(r, "block_cols")))
        setfirst(c, "spanW", _int(get(r, "span_w")))
        setfirst(c, "spanH", _int(get(r, "span_h")))

        name = get(r, "tool")
        if not name:
            continue
        tkey = (c["id"], name.casefold().strip())
        stags: list[str] = []
        for t in (x.strip() for x in get(r, "tags").split(",")):
            if t and t.casefold() not in [s.casefold() for s in stags]:
                stags.append(t)
        if tkey in seen_tool:
            duplicates.append({"line": line, "layer": gname, "component": cname, "system": name})
            continue
        raw_life = get(r, "lifecycle")
        if raw_life and not norm_lifecycle(raw_life):
            warnings.append(f"Linha {line}: Lifecycle Status \"{raw_life}\" desconhecido; use: "
                            + ", ".join(LIFECYCLE.values()) + ".")
        ids = []
        for t in stags:
            tk = t.casefold()
            if tk not in tag_ids:
                tag_ids[tk] = f"tag_{_slug(t)}"
                tags.append({"id": tag_ids[tk], "name": t})
            ids.append(tag_ids[tk])
        docs = [x.strip() for x in re.split(r"\s*\|\s*|\n", get(r, "docs")) if x.strip()]
        tool = {
            "id": get(r, "sys_id") or _new_id("t_"), "name": name, "categoryId": c["id"],
            "description": get(r, "desc"), "website": get(r, "website") or None, "tagIds": ids,
            "purpose": get(r, "purpose") or None, "usage": get(r, "usage") or None,
            "accessUrl": get(r, "access_url") or None, "accessInstructions": get(r, "access_instructions") or None,
            "owner": get(r, "owner") or None, "contact": get(r, "contact") or None,
            "lifecycle": norm_lifecycle(raw_life), "docsLinks": docs or None, "vendor": get(r, "vendor") or None,
        }
        tool = {k: v for k, v in tool.items() if v is not None}
        seen_tool[tkey] = tool
        tools.append(tool)

    # ids repetidos (ex.: Layer ID colado em duas camadas) viram ids novos
    used: set[str] = set()
    for coll, prefix in ((groups.values(), "g_"), (cats.values(), "c_")):
        for d in coll:
            if d["id"] in used:
                old = d["id"]
                d["id"] = _new_id(prefix)
                if prefix == "g_":
                    for c in cats.values():
                        if c["groupId"] == old and c is not d:
                            c["groupId"] = d["id"]
            used.add(d["id"])
    for t in tools:
        if t["id"] in used:
            t["id"] = _new_id("t_")
        used.add(t["id"])

    elements = _map_elements(map_rows, list(cats.values()), list(groups.values()), warnings)
    data = {"groups": list(groups.values()), "categories": list(cats.values()), "tools": tools,
            "tags": tags, "useCases": [], "mapElements": elements}
    report = {
        "format": "csv", "rows": len(body),
        "accentsFixed": dict(sorted(fix.fixed.items(), key=lambda kv: kv[0].lower())),
        "accentsUnresolved": sorted(fix.unresolved),
        "duplicates": duplicates, "unknownColumns": unknown,
        "warnings": warnings + overlap_warnings(data["groups"]),
    }
    return data, report


def _num(v: str) -> float | None:
    try:
        n = float(str(v).replace(",", ".").strip())
    except ValueError:
        return None
    return int(n) if n.is_integer() else n


def _map_elements(map_rows: list[tuple[int, dict[str, str]]], cats: list[dict[str, Any]],
                  groups: list[dict[str, Any]], warnings: list[str]) -> list[dict[str, Any]]:
    """Linhas com Map ID → `mapElements`. Componentes por Component ID, "Camada / Componente" ou nome."""
    by_id = {c["id"]: c for c in cats}
    gtitle = {g["id"]: g["title"] for g in groups}
    by_name: dict[str, list[str]] = {}
    by_path: dict[str, str] = {}
    for c in cats:
        by_name.setdefault(_key(c["title"]), []).append(c["id"])
        by_path[_key(f"{gtitle.get(c['groupId'], '')} / {c['title']}")] = c["id"]
    out: list[dict[str, Any]] = []
    seen: set[str] = set()
    for line, m in map_rows:
        eid = m["map_id"]
        if eid in seen:
            warnings.append(f"Linha {line}: Map ID \"{eid}\" repetido, ignorado.")
            continue
        seen.add(eid)
        kind = norm_map_kind(m["map_kind"]) or "box"
        if m["map_kind"] and not norm_map_kind(m["map_kind"]):
            warnings.append(f"Linha {line}: Map Kind \"{m['map_kind']}\" desconhecido; use "
                            "zone, layer, block, box, actor ou spacer.")
        coords = [_num(m[k]) for k in ("map_x", "map_y", "map_w", "map_h")]
        at = coords if all(v is not None for v in coords) else None
        if any(v is not None for v in coords) and at is None:
            warnings.append(f"Linha {line}: \"{eid}\" precisa de Map X, Map Y, Map Width e Map Height juntos.")
        if not m["map_parent"] and at is None:
            warnings.append(f"Linha {line}: \"{eid}\" está na raiz do mapa sem posição (Map X/Y/Width/Height).")
        refs: list[str] = []
        for ref in (x.strip() for x in re.split(r"\s*\|\s*", m["map_comps"]) if x.strip()):
            if ref in by_id:
                refs.append(ref)
                continue
            hit = by_path.get(_key(ref))
            names = by_name.get(_key(ref), [])
            if hit:
                refs.append(hit)
            elif len(names) == 1:
                refs.append(names[0])
            elif names:
                refs.append(names[0])
                warnings.append(f"Linha {line}: componente \"{ref}\" existe em mais de uma camada; "
                                "use \"Camada / Componente\" ou o Component ID.")
            else:
                warnings.append(f"Linha {line}: componente \"{ref}\" não existe no cadastro.")
        gref = m["map_layer"]
        gid = gref if gref in gtitle else next((g for g, t in gtitle.items() if _key(t) == _key(gref)), None) if gref else None
        if gref and not gid:
            warnings.append(f"Linha {line}: camada \"{gref}\" (Map Layer) não existe no cadastro.")
        if kind == "link" and not (m["map_from"] and m["map_to"]):
            warnings.append(f"Linha {line}: conexão \"{eid}\" precisa de Map From e Map To.")
        el = {"id": eid, "parentId": m["map_parent"] or None, "kind": kind,
              "name": m["map_name"] or ("" if kind in ("link", "shape", "spacer") else eid),
              "description": m["map_desc"] or None, "at": at, "cols": _int(m["map_cols"]),
              "span": _int(m["map_span"]), "rows": _int(m["map_rows"]),
              "categoryIds": list(dict.fromkeys(refs)) or None, "groupId": gid,
              "sourceId": m["map_from"] or None, "targetId": m["map_to"] or None,
              "style": parse_style(m["map_style"])}
        out.append({k: v for k, v in el.items() if v is not None and v != ""} | {"name": el["name"]})
    ids = {e["id"] for e in out}
    for e in out:
        if e["kind"] == "link" and (e.get("sourceId") not in ids or e.get("targetId") not in ids):
            warnings.append(f"Conexão \"{e['id']}\": ponta inexistente ({e.get('sourceId')} → {e.get('targetId')}); ignorada.")
    out = [e for e in out if e["kind"] != "link" or (e.get("sourceId") in ids and e.get("targetId") in ids)]
    for e in out:
        if e.get("parentId") and e["parentId"] not in ids:
            warnings.append(f"Map ID \"{e['id']}\": pai \"{e['parentId']}\" não existe; fica na raiz.")
    if out:
        drawn = {c for e in out for c in e.get("categoryIds", [])}
        missing = [c["title"] for c in cats if c["id"] not in drawn]
        if missing:
            warnings.append(f"{len(missing)} componente(s) sem caixa no desenho exato: " + ", ".join(missing[:10])
                            + ("…" if len(missing) > 10 else ""))
    return out


def overlap_warnings(groups: list[dict[str, Any]]) -> list[str]:
    """Camadas com posição explícita que se sobrepõem na grade (RF-115)."""
    placed = [g for g in groups if g.get("gridRow") and g.get("gridCol")]
    out = []
    for i, a in enumerate(placed):
        ar, ac = a["gridRow"], a["gridCol"]
        aw, ah = a.get("gridW") or 24, a.get("gridH") or 1
        for b in placed[i + 1:]:
            br, bc = b["gridRow"], b["gridCol"]
            bw, bh = b.get("gridW") or 24, b.get("gridH") or 1
            if ac < bc + bw and bc < ac + aw and ar < br + bh and br < ar + ah:
                out.append(f"As camadas \"{a['title']}\" e \"{b['title']}\" ocupam a mesma área da grade.")
    return out


# --- Exportação ----------------------------------------------------------------------------


def export(data: dict[str, Any]) -> str:
    """LandscapeData → CSV v2 (UTF-8 com BOM, todos os campos entre aspas)."""
    tag_name = {t["id"]: t["name"] for t in data.get("tags", [])}
    buf = io.StringIO()
    w = csv.writer(buf, quoting=csv.QUOTE_ALL, lineterminator="\n")
    w.writerow([canon for _, canon, _ in COLUMNS])

    def s(v: Any) -> str:
        return "" if v is None else str(v)

    for g in data.get("groups", []):
        gv = {"group": g["title"], "group_desc": g.get("description"), "zone": g.get("zone"),
              "style": STYLES.get(g.get("style") or "", ""), "row": g.get("gridRow"), "col": g.get("gridCol"),
              "w": g.get("gridW"), "h": g.get("gridH"), "inner_cols": g.get("innerCols"),
              "group_size": g.get("size"), "layer_id": g["id"]}
        cats = [c for c in data.get("categories", []) if c.get("groupId") == g["id"]]
        if not cats:
            w.writerow([s(gv.get(f)) for f, _, _ in COLUMNS])
            continue
        for c in cats:
            cv = {**gv, "block": c.get("block"), "block_cols": c.get("blockCols"), "cat": c["title"],
                  "cat_desc": c.get("description"), "span_w": c.get("spanW"), "span_h": c.get("spanH"),
                  "cat_size": c.get("size"), "comp_id": c["id"]}
            tools = [t for t in data.get("tools", []) if t.get("categoryId") == c["id"]]
            if not tools:
                w.writerow([s(cv.get(f)) for f, _, _ in COLUMNS])
                continue
            for t in tools:
                tv = {**cv, "tool": t["name"], "desc": t.get("description"), "purpose": t.get("purpose"),
                      "usage": t.get("usage"), "access_url": t.get("accessUrl"),
                      "access_instructions": t.get("accessInstructions"), "owner": t.get("owner"),
                      "contact": t.get("contact"), "lifecycle": LIFECYCLE.get(t.get("lifecycle") or "", ""),
                      "docs": " | ".join(t.get("docsLinks") or []), "vendor": t.get("vendor"),
                      "website": t.get("website"),
                      "tags": ", ".join(tag_name.get(x, x) for x in t.get("tagIds", [])), "sys_id": t["id"]}
                w.writerow([s(tv.get(f)) for f, _, _ in COLUMNS])
    cats = data.get("categories", [])
    gtitle = {g["id"]: g["title"] for g in data.get("groups", [])}
    count: dict[str, int] = {}
    for c in cats:
        count[_key(c["title"])] = count.get(_key(c["title"]), 0) + 1
    cat_ref = {c["id"]: c["title"] if count[_key(c["title"])] == 1 else f"{gtitle.get(c['groupId'], '')} / {c['title']}"
               for c in cats}
    for e in data.get("mapElements", []) or []:
        at = e.get("at") or [None] * 4
        mv = {"map_id": e["id"], "map_parent": e.get("parentId"), "map_kind": e.get("kind"), "map_name": e.get("name"),
              "map_desc": e.get("description"), "map_x": at[0], "map_y": at[1], "map_w": at[2], "map_h": at[3],
              "map_cols": e.get("cols"), "map_span": e.get("span"), "map_rows": e.get("rows"),
              "map_comps": " | ".join(cat_ref.get(c, c) for c in e.get("categoryIds") or []),
              "map_layer": e.get("groupId"), "map_from": e.get("sourceId"), "map_to": e.get("targetId"),
              "map_style": format_style(e.get("style"))}
        w.writerow([s(mv.get(f)) for f, _, _ in COLUMNS])
    return "﻿" + buf.getvalue()


def template() -> str:
    """Modelo vazio com uma linha de exemplo por tipo de uso (RF-131)."""
    ex = {
        "groups": [
            {"id": "g_exemplo", "title": "Canais", "description": "Por onde o cliente chega.", "gridRow": 1,
             "gridCol": 1, "gridW": 24, "gridH": 3, "zone": "Empresa", "style": "layer"},
        ],
        "categories": [{"id": "c_exemplo", "title": "App mobile", "groupId": "g_exemplo", "block": "Digital"}],
        "tools": [{"id": "t_exemplo", "name": "App Cliente", "categoryId": "c_exemplo",
                   "description": "Aplicativo do cliente.", "purpose": "Autoatendimento.",
                   "usage": "Clientes finais, 24x7.", "accessUrl": "https://exemplo.com",
                   "accessInstructions": "Login com a conta corporativa.", "owner": "Time Digital",
                   "contact": "digital@exemplo.com", "lifecycle": "in_use", "vendor": "Interno",
                   "docsLinks": ["https://wiki.exemplo.com/app"], "tagIds": ["tag_mobile"]}],
        "tags": [{"id": "tag_mobile", "name": "Móvel"}],
    }
    return export(ex)
