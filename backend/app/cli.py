# SPDX-License-Identifier: Apache-2.0
"""Linha de comando de administração.

    python -m app.cli create-user --role admin joao
    python -m app.cli import-json export.json
    python -m app.cli import-firestore            # lê direto do Firestore antigo
    python -m app.cli export-json backup.json
    python -m app.cli check-encoding
    python -m app.cli export-code arquitetura.acd.yaml [--images]
    python -m app.cli import-code arquitetura.acd.yaml
    python -m app.cli export-csv camadas.csv [--scope e2e]
"""

from __future__ import annotations

import argparse
import getpass
import json
import sys
from pathlib import Path
from typing import Any

import httpx
from sqlalchemy import func, select

from . import sheet
from .db import SessionLocal
from .landscape import assemble, put_asset, sync
from .models import Asset, AuditLog, User
from .security import ROLES, hash_password

# Projeto Firebase do portal antigo (firebase-applet-config.json)
FIRESTORE_PROJECT = "studio-2475736811-d5f19"
FIRESTORE_DATABASE = "ai-studio-arquiteturarefer-e9c9301e-7584-41ef-bf15-ea67ac1a1995"


def cmd_create_user(a: argparse.Namespace) -> None:
    pw = a.password or getpass.getpass("Senha (mín. 10 caracteres): ")
    if len(pw) < 10:
        sys.exit("A senha precisa ter pelo menos 10 caracteres.")
    with SessionLocal() as db:
        u = db.scalar(select(User).where(func.lower(User.username) == a.username.lower()))
        if u:
            u.password_hash, u.role, u.is_active = hash_password(pw), a.role, True
            msg = "atualizado"
        else:
            db.add(User(username=a.username, name=a.name or a.username, role=a.role, password_hash=hash_password(pw)))
            msg = "criado"
        db.commit()
    print(f"Usuário {a.username} ({a.role}) {msg}.")


def _resolve_refs(data: dict[str, Any], fetch_ref) -> dict[str, Any]:
    """Troca `ref:<id>` pelo conteúdo, quando disponível, para o sync gravar em assets."""
    def res(v):
        if isinstance(v, str) and v.startswith("ref:"):
            got = fetch_ref(v[4:])
            return got if got else v
        return v

    s = data.setdefault("settings", {})
    for key in ("e2eImageUrl", "e2eDiagramJson"):
        s[key] = res(s.get(key))
    for g in data.get("groups", []):
        g["imageUrl"] = res(g.get("imageUrl"))
    for u in data.get("useCases", []):
        u["imageUrl"] = res(u.get("imageUrl"))
    return data


def _import(data: dict[str, Any], source: str, extra_assets: dict[str, str] | None = None) -> None:
    with SessionLocal() as db:
        for asset_id, content in (extra_assets or {}).items():
            put_asset(db, asset_id, content)
        report = sync(db, data)
        db.add(AuditLog(user_id=None, action="landscape.import", detail={"source": source, **report["counts"]}))
        db.commit()
    print(json.dumps(report, indent=2, ensure_ascii=False))


def cmd_import_json(a: argparse.Namespace) -> None:
    data = json.loads(Path(a.file).read_text(encoding="utf-8"))
    missing: list[str] = []
    _resolve_refs(data, lambda rid: missing.append(rid))
    if missing:
        print(f"Aviso: {len(missing)} imagens referenciadas não estão no arquivo ({', '.join(missing)}). "
              "Use import-firestore para trazê-las.", file=sys.stderr)
    _import(data, f"json:{Path(a.file).name}")


def _fs_value(v: dict[str, Any]) -> Any:
    """Decodifica um valor tipado da API REST do Firestore."""
    if "stringValue" in v:
        return v["stringValue"]
    if "integerValue" in v:
        return int(v["integerValue"])
    if "doubleValue" in v:
        return float(v["doubleValue"])
    if "booleanValue" in v:
        return bool(v["booleanValue"])
    if "nullValue" in v:
        return None
    if "timestampValue" in v:
        return v["timestampValue"]
    if "arrayValue" in v:
        return [_fs_value(x) for x in v["arrayValue"].get("values", [])]
    if "mapValue" in v:
        return {k: _fs_value(x) for k, x in v["mapValue"].get("fields", {}).items()}
    return None


def cmd_import_firestore(a: argparse.Namespace) -> None:
    base = (f"https://firestore.googleapis.com/v1/projects/{a.project}/databases/{a.database}/documents")
    with httpx.Client(timeout=60) as http:
        r = http.get(f"{base}/landscapes/default")
        r.raise_for_status()
        data = {k: _fs_value(v) for k, v in r.json().get("fields", {}).items()}

        def fetch(ref_id: str) -> str | None:
            rr = http.get(f"{base}/landscape_images/{ref_id}")
            if rr.status_code != 200:
                print(f"Aviso: imagem {ref_id} não encontrada ({rr.status_code}).", file=sys.stderr)
                return None
            f = {k: _fs_value(v) for k, v in rr.json().get("fields", {}).items()}
            return f.get("dataUrl") or f.get("content")

        _resolve_refs(data, fetch)
    if a.save_json:
        Path(a.save_json).write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        print(f"Cópia bruta salva em {a.save_json}.")
    _import(data, f"firestore:{a.project}")


def cmd_export_json(a: argparse.Namespace) -> None:
    with SessionLocal() as db:
        data = assemble(db)
        assets = {x.id: x.content for x in db.scalars(select(Asset)).all()}
    data.pop("revision", None)
    if not a.refs:
        _resolve_refs(data, lambda rid: assets.get(rid))
    Path(a.file).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Exportado para {a.file}.")


def cmd_check_encoding(_: argparse.Namespace) -> None:
    """Lista textos com o caractere de substituição (U+FFFD), herdado de importações com codificação errada."""
    with SessionLocal() as db:
        data = assemble(db)
    hits = 0
    for kind in ("groups", "categories", "tools", "useCases"):
        for item in data[kind]:
            for field in ("title", "name", "description"):
                val = item.get(field)
                if isinstance(val, str) and "�" in val:
                    hits += 1
                    print(f"{kind}/{item['id']}.{field}: {val[:120]}")
    print(f"\n{hits} campo(s) com caracteres corrompidos. O byte original foi perdido na importação antiga; "
          "corrija pelo portal ou por um JSON revisado com import-json.")


def cmd_import_csv(a: argparse.Namespace) -> None:
    """Carga completa pela planilha (mesmas regras da importação pelo portal)."""
    text = Path(a.file).read_text(encoding="utf-8")
    if not sheet.is_sheet(text):
        sys.exit("Erro: a planilha precisa das colunas Group e Category no cabeçalho.")
    try:
        data, rep = sheet.parse(text)
    except ValueError as e:
        sys.exit(f"Erro: {e}")
    with SessionLocal() as db:
        current = assemble(db)
        data["settings"] = dict(current.get("settings") or {})
        data["useCases"] = current.get("useCases", [])
        colors = {t["name"].casefold(): t.get("color") for t in current["tags"] if t.get("color")}
        for t in data["tags"]:
            t["color"] = colors.get(t["name"].casefold(), t.get("color"))
        report = sync(db, data)
        db.add(AuditLog(user_id=None, action="sheet.import", detail={"source": Path(a.file).name, **report["counts"]}))
        db.commit()
    for w in rep["warnings"]:
        print("Aviso:", w)
    print(f"{len(rep['accentsFixed'])} palavras com acento restaurado; {len(rep['duplicates'])} linhas repetidas ignoradas.")
    print(json.dumps(report["counts"], indent=2, ensure_ascii=False))


def cmd_export_csv(a: argparse.Namespace) -> None:
    with SessionLocal() as db:
        text = sheet.export(assemble(db))
    Path(a.file).write_text(text, encoding="utf-8")
    print(f"Planilha exportada em {a.file}.")


def cmd_template(a: argparse.Namespace) -> None:
    Path(a.file).write_text(sheet.template(), encoding="utf-8")
    print(f"Modelo de planilha gravado em {a.file}.")


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser(prog="python -m app.cli")
    sub = p.add_subparsers(required=True)

    c = sub.add_parser("create-user", help="cria ou redefine um usuário")
    c.add_argument("username")
    c.add_argument("--role", choices=ROLES, default="viewer")
    c.add_argument("--name", default="")
    c.add_argument("--password", help="omita para digitar sem eco")
    c.set_defaults(fn=cmd_create_user)

    c = sub.add_parser("import-json", help="importa um JSON exportado do portal antigo (substitui o cadastro)")
    c.add_argument("file")
    c.set_defaults(fn=cmd_import_json)

    c = sub.add_parser("import-firestore", help="importa direto do Firestore do portal antigo (substitui o cadastro)")
    c.add_argument("--project", default=FIRESTORE_PROJECT)
    c.add_argument("--database", default=FIRESTORE_DATABASE)
    c.add_argument("--save-json", help="também grava uma cópia bruta em arquivo")
    c.set_defaults(fn=cmd_import_firestore)

    c = sub.add_parser("export-json", help="exporta o cadastro para JSON (backup)")
    c.add_argument("file")
    c.add_argument("--refs", action="store_true", help="mantém ref:<id> em vez de embutir as imagens")
    c.set_defaults(fn=cmd_export_json)

    c = sub.add_parser("check-encoding", help="lista textos com acentos corrompidos")
    c.set_defaults(fn=cmd_check_encoding)

    c = sub.add_parser("import-csv", help="carga completa pela planilha CSV (substitui camadas, componentes, sistemas e tags)")
    c.add_argument("file")
    c.set_defaults(fn=cmd_import_csv)

    c = sub.add_parser("template", help="grava o modelo vazio da planilha")
    c.add_argument("file")
    c.set_defaults(fn=cmd_template)

    c = sub.add_parser("export-csv", help="exporta a planilha completa (formato v2)")
    c.add_argument("file")
    c.set_defaults(fn=cmd_export_csv)

    a = p.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
