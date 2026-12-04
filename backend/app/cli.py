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

from . import architecture, bundle, csvload
from .db import SessionLocal
from .landscape import assemble, get_settings_row, put_asset, sync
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


def cmd_export_code(a: argparse.Namespace) -> None:
    with SessionLocal() as db:
        Path(a.file).write_text(bundle.dump(bundle.to_bundle(db, include_images=a.images)), encoding="utf-8")
    print(f"Arquitetura exportada como código em {a.file}.")


def _csv_report_comments(rep: dict) -> str:
    lines = [f"# Gerado da planilha: {rep['rows']} linhas.",
             f"# Acentos restaurados: {len(rep['accentsFixed'])} palavras"
             + (f"; sem correção: {', '.join(rep['accentsUnresolved'])}" if rep["accentsUnresolved"] else "") + "."]
    for d in rep["duplicates"]:
        extra = f" (tags descartadas: {', '.join(d['droppedTags'])})" if d["droppedTags"] else ""
        lines.append(f"# Linha {d['line']}: \"{d['system']}\" repetido em {d['component']}; mantida a primeira ocorrência{extra}.")
    return "\n".join(lines) + "\n"


def cmd_csv_to_code(a: argparse.Namespace) -> None:
    try:
        doc, rep = csvload.from_csv(Path(a.file).read_text(encoding="utf-8"))
    except ValueError as e:
        sys.exit(f"Erro: {e}")
    if a.e2e:  # junta o modelo do mapa: a importação salva uma nova versão dele
        import yaml
        doc["e2e"] = yaml.safe_load(Path(a.e2e).read_text(encoding="utf-8"))
    out = Path(a.output or Path(a.file).with_suffix(".acd.yaml"))
    out.write_text(_csv_report_comments(rep) + bundle.dump(doc), encoding="utf-8")
    print(f"{out}: {len(doc['layers'])} camadas, {sum(len(x.get('components', [])) for x in doc['layers'])} componentes, "
          f"{sum(len(c.get('systems', [])) for x in doc['layers'] for c in x.get('components', []))} sistemas, "
          f"{len(doc['tags'])} tags; {len(rep['accentsFixed'])} palavras com acento restaurado; "
          f"{len(rep['duplicates'])} linhas repetidas descartadas.")


def cmd_import_code(a: argparse.Namespace) -> None:
    text = Path(a.file).read_text(encoding="utf-8")
    try:
        doc = csvload.from_csv(text)[0] if csvload.is_csv(text) else bundle.parse(text)
        landscape, e2e = bundle.to_landscape(doc)
    except (bundle.BundleError, ValueError) as e:
        sys.exit(f"Erro: {e}")
    with SessionLocal() as db:
        if not doc.get("project"):  # mantém nome/descrição/versão atuais do projeto
            landscape["settings"] = {**dict(get_settings_row(db).data or {}), **landscape["settings"]}
        report = sync(db, landscape)
        if e2e:
            report["e2eVersion"] = architecture.save_version(db, e2e, None, f"Importado de {Path(a.file).name}").version
        db.add(AuditLog(user_id=None, action="code.import", detail={"source": Path(a.file).name, **report["counts"]}))
        db.commit()
    print(json.dumps(report, indent=2, ensure_ascii=False))


def cmd_export_csv(a: argparse.Namespace) -> None:
    with SessionLocal() as db:
        text = bundle.landscape_csv(db) if a.scope == "landscape" else bundle.e2e_csv(db)
    Path(a.file).write_text(text, encoding="utf-8")
    print(f"CSV ({a.scope}) exportado em {a.file}.")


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

    c = sub.add_parser("export-code", help="exporta a arquitetura inteira como código (YAML acd/v1)")
    c.add_argument("file")
    c.add_argument("--images", action="store_true", help="embute as imagens no YAML")
    c.set_defaults(fn=cmd_export_code)

    c = sub.add_parser("csv-to-code", help="converte a planilha CSV do portal num pacote YAML acd/v1 (sem tocar no banco)")
    c.add_argument("file")
    c.add_argument("-o", "--output", help="arquivo de saída (padrão: <planilha>.acd.yaml)")
    c.add_argument("--e2e", help="inclui um modelo do mapa E2E (ex.: ../architecture/e2e.arch.yaml)")
    c.set_defaults(fn=cmd_csv_to_code)

    c = sub.add_parser("import-code", help="importa um pacote YAML acd/v1 ou a planilha CSV (substitui o cadastro)")
    c.add_argument("file")
    c.set_defaults(fn=cmd_import_code)

    c = sub.add_parser("export-csv", help="exporta o CSV completo das camadas (ou do mapa E2E)")
    c.add_argument("file")
    c.add_argument("--scope", choices=["landscape", "e2e"], default="landscape")
    c.set_defaults(fn=cmd_export_csv)

    a = p.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
