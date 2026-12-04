# SPDX-License-Identifier: Apache-2.0
"""Carga completa a partir da planilha (CSV) exportada pelo portal.

Converte o CSV de 10 colunas (Group, Group Description, Group Size, Category, Category Description,
Category Size, Tool Name, Website, Description, Tags) — o mesmo do botão "Export CSV" e as 10
primeiras colunas da exportação completa — num pacote `acd/v1`, para substituir o cadastro inteiro.

Além da conversão:
- **acentos quebrados** (`�`, herança de uma importação antiga com codificação errada) são
  restaurados palavra a palavra: primeiro pelas palavras corretas da própria planilha, depois por
  um dicionário de português (pyspellchecker), depois por uma pequena tabela manual;
- **sistema repetido na mesma categoria** fica só uma vez (a primeira linha); as demais entram no
  relatório;
- linhas sem sistema viram componentes vazios (lacunas), como no portal.
"""

from __future__ import annotations

import csv
import io
import re
from functools import lru_cache
from typing import Any

HEADER = ["Group", "Group Description", "Group Size", "Category", "Category Description",
          "Category Size", "Tool Name", "Website", "Description", "Tags"]
BAD = "\ufffd"
ACCENTED = "áàâãéêíóôõúçü"
WORD = re.compile(rf"[0-9A-Za-zÀ-ÖØ-öø-ÿ{BAD}]+")
# Casos que nem a planilha nem o dicionário resolvem bem.
MANUAL = {"un��o": "função", "�pticas": "ópticas", "�ptica": "óptica", "�ptico": "óptico"}


def is_csv(text: str) -> bool:
    first = text.lstrip("\ufeff").split("\n", 1)[0]
    return first.replace('"', "").startswith("Group,Group Description")


@lru_cache(maxsize=1)
def _dictionary() -> dict[str, int] | None:
    try:
        from spellchecker import SpellChecker
    except ImportError:  # dependência opcional: sem ela, vale só o vocabulário da planilha
        return None
    return dict(SpellChecker(language="pt").word_frequency.dictionary)


def _match_case(src: str, fixed: str) -> str:
    if src.isupper():
        return fixed.upper()
    if src[:1].isupper():
        return fixed[:1].upper() + fixed[1:]
    return fixed


class AccentFixer:
    def __init__(self, texts: list[str]) -> None:
        self.vocab: dict[str, int] = {}
        for t in texts:
            for w in WORD.findall(t):
                if BAD not in w:
                    k = w.lower()
                    self.vocab[k] = self.vocab.get(k, 0) + 1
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
            out = _match_case(w, fix)
            self.fixed[w] = out
            return out

        return WORD.sub(sub, text)


def _size(v: str) -> int | None:
    try:
        return int(str(v).strip())
    except ValueError:
        return None


def from_csv(text: str) -> tuple[dict[str, Any], dict[str, Any]]:
    """Retorna (pacote acd/v1, relatório da conversão)."""
    reader = csv.reader(io.StringIO(text.lstrip("\ufeff")))
    rows: list[tuple[int, list[str]]] = []  # (linha do arquivo onde o registro começa, campos)
    start = 1
    for r in reader:
        rows.append((start, r))
        start = reader.line_num + 1
    if not rows or [c.strip() for c in rows[0][1][:10]] != HEADER:
        raise ValueError("CSV fora do formato esperado. Cabeçalho: " + ",".join(HEADER))
    body = [(ln, r + [""] * (10 - len(r))) for ln, r in rows[1:] if any(c.strip() for c in r)]
    fix = AccentFixer([c for _, r in body for c in r])

    layers: dict[str, dict[str, Any]] = {}
    comps: dict[tuple[str, str], dict[str, Any]] = {}
    seen: dict[tuple[str, str, str], dict[str, Any]] = {}
    tags: list[str] = []
    duplicates: list[dict[str, Any]] = []

    for line, r in body:
        g, gd, gs, c, cd, cs, name, site, desc, tagtxt = (x.strip() for x in r[:10])
        if not g or not c:
            raise ValueError(f"Linha {line}: Group e Category são obrigatórios.")
        gkey = g.upper()
        layer = layers.get(gkey)
        if layer is None:
            layer = layers[gkey] = {"title": g, "description": fix(gd) or None, "size": _size(gs), "components": []}
        elif not layer["description"] and gd:
            layer["description"] = fix(gd)
        ckey = (gkey, c.upper())
        comp = comps.get(ckey)
        if comp is None:
            comp = comps[ckey] = {"title": c, "description": fix(cd) or None, "size": _size(cs), "systems": []}
            layer["components"].append(comp)
        elif not comp["description"] and cd:
            comp["description"] = fix(cd)
        if not name:
            continue
        stags = []
        for t in (x.strip() for x in tagtxt.split(",")):
            if t and t not in stags:
                stags.append(t)
        skey = (gkey, c.upper(), name.strip().lower())
        if skey in seen:
            kept = seen[skey]
            duplicates.append({"line": line, "layer": g, "component": c, "system": name,
                               "droppedTags": [t for t in stags if t not in (kept.get("tags") or [])]})
            continue
        sysd = {"name": name, "description": fix(desc) or None, "website": site or None, "tags": stags or None}
        sysd = {k: v for k, v in sysd.items() if v is not None}
        seen[skey] = sysd
        tags.extend(t for t in stags if t not in tags)
        comp["systems"].append(sysd)

    def clean(d: dict[str, Any]) -> dict[str, Any]:
        return {k: v for k, v in d.items() if v not in (None, [], "")}

    doc = {
        "apiVersion": "acd/v1",
        "kind": "ArchitectureBundle",
        "tags": [{"name": t} for t in tags],
        "layers": [clean({**lay, "components": [clean(cp) for cp in lay["components"]]}) for lay in layers.values()],
    }
    report = {
        "rows": len(body),
        "accentsFixed": dict(sorted(fix.fixed.items(), key=lambda kv: kv[0].lower())),
        "accentsUnresolved": sorted(fix.unresolved),
        "duplicates": duplicates,
    }
    return doc, report
