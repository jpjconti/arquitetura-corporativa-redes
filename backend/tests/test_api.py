# SPDX-License-Identifier: Apache-2.0
import yaml

from tests.conftest import PASSWORD

SAMPLE = {
    "settings": {"projectName": "Teste", "accessPassword": "nao-deve-gravar", "e2eImageUrl": "data:image/png;base64,AAAA"},
    "tags": [{"id": "tag_fixa", "name": "Fixa"}, {"id": "tag_obs", "name": "OBSOLETO", "color": "#f00"}],
    "groups": [{"id": "g_1", "title": "EXPOSED & ABSTRACTION", "description": "Camada", "imageUrl": "data:image/png;base64,BBBB"}],
    "categories": [
        {"id": "c_1", "title": "API GATEWAY", "groupId": "g_1"},
        {"id": "c_orfa", "title": "Órfã", "groupId": "g_nao_existe"},
    ],
    "tools": [
        {"id": "t_1", "name": "3SCALE", "description": "Gateway", "categoryId": "c_1", "tagIds": ["tag_fixa", "tag_obs", "tag_x"]},
        {"id": "t_2", "name": "Sem categoria", "description": "", "categoryId": "c_orfa"},
    ],
    "useCases": [{"id": "uc_1", "title": "Caso SDN", "mermaidCode": "graph TD; A-->B"}],
}


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_everything_requires_login(client):
    for path in ("/api/landscape", "/api/architecture/e2e", "/api/export/code", "/api/export/csv", "/api/auth/me"):
        assert client.get(path).status_code == 401, path


def test_login_logout_and_me(client):
    assert client.post("/api/auth/login", json={"username": "editor", "password": "errada"}).status_code == 401
    r = client.post("/api/auth/login", json={"username": "EDITOR", "password": PASSWORD})
    assert r.status_code == 200 and r.json()["role"] == "editor"
    assert "httponly" in r.headers["set-cookie"].lower()
    assert client.get("/api/auth/me").json()["username"] == "editor"
    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").status_code == 401


def test_login_throttle(client):
    for _ in range(5):
        client.post("/api/auth/login", json={"username": "editor", "password": "x"})
    r = client.post("/api/auth/login", json={"username": "editor", "password": PASSWORD})
    assert r.status_code == 429


def test_viewer_cannot_write(viewer):
    assert viewer.get("/api/landscape").status_code == 200
    assert viewer.put("/api/landscape", json=SAMPLE).status_code == 403
    assert viewer.put("/api/architecture/e2e", json={"yaml": "elements: []"}).status_code == 403
    assert viewer.post("/api/import/code", content="layers: []", headers={"content-type": "text/plain"}).status_code == 403


def test_landscape_roundtrip(editor):
    r = editor.put("/api/landscape", json=SAMPLE)
    assert r.status_code == 200, r.text
    rep = r.json()
    assert rep["dropped"]["categories"] == ["c_orfa"]
    assert rep["dropped"]["tools"] == ["t_2"]
    assert rep["dropped"]["tagLinks"] == 1
    data = editor.get("/api/landscape").json()
    assert "accessPassword" not in data["settings"]
    assert data["settings"]["e2eImageUrl"] == "ref:e2e_main"
    assert data["groups"][0]["imageUrl"] == "ref:group_g_1"
    assert data["tools"] == [{"id": "t_1", "name": "3SCALE", "description": "Gateway", "categoryId": "c_1",
                              "tagIds": ["tag_fixa", "tag_obs"]}]
    assert editor.get("/api/assets/group_g_1").json()["content"] == "data:image/png;base64,BBBB"
    # remoção: grupo some e leva categorias e sistemas
    data["groups"], data["categories"], data["tools"] = [], [], []
    rev = data.pop("revision")
    assert editor.put(f"/api/landscape?baseRevision={rev}", json=data).status_code == 200
    assert editor.get("/api/landscape").json()["tools"] == []


def test_conflict_detection(editor):
    editor.put("/api/landscape", json=SAMPLE)
    r = editor.put("/api/landscape?baseRevision=0", json=SAMPLE)
    assert r.status_code == 409
    assert r.json()["detail"]["revision"] == 1


def test_architecture_model_versions(editor):
    first = editor.get("/api/architecture/e2e").json()
    assert first["version"] == 1 and "elements" in first["yaml"]
    bad = editor.put("/api/architecture/e2e", json={"yaml": "elements:\n  - {id: a, at: [0,0,1,1]}\nrelations:\n  - {from: a, to: b}"})
    assert bad.status_code == 422 and '"b" não existe' in bad.json()["detail"]
    ok = editor.put("/api/architecture/e2e", json={"yaml": "elements:\n  - {id: a, at: [0,0,10,10]}", "baseVersion": 1})
    assert ok.status_code == 200 and ok.json()["version"] == 2
    stale = editor.put("/api/architecture/e2e", json={"yaml": "elements: []", "baseVersion": 1})
    assert stale.status_code == 409
    assert [v["version"] for v in editor.get("/api/architecture/e2e/versions").json()] == [2, 1]


def test_code_export_import_roundtrip(editor):
    editor.put("/api/landscape", json=SAMPLE)
    text = editor.get("/api/export/code").text
    doc = yaml.safe_load(text)
    assert doc["apiVersion"] == "acd/v1"
    assert doc["layers"][0]["components"][0]["systems"][0]["tags"] == ["Fixa", "OBSOLETO"]
    assert doc["e2e"]["elements"]
    before = editor.get("/api/landscape").json()
    editor.put("/api/landscape", json={"settings": {}, "groups": [], "categories": [], "tools": [], "tags": []})
    r = editor.post("/api/import/code", content=text.encode(), headers={"content-type": "text/plain"})
    assert r.status_code == 200, r.text
    after = editor.get("/api/landscape").json()
    for key in ("groups", "categories", "tools", "tags", "useCases"):
        assert after[key] == before[key], key
    assert r.json()["e2eVersion"] == 2


def test_import_code_from_scratch(editor):
    text = """
apiVersion: acd/v1
project: {name: Nova arquitetura}
tags: [{name: Core}, {name: Legado}]
layers:
  - title: Camada de Dados
    components:
      - title: Armazenamento
        systems:
          - {name: PostgreSQL, tags: [Core]}
          - Minio
  - title: Camada Vazia
"""
    prev = editor.post("/api/import/code/preview", content=text, headers={"content-type": "text/plain"}).json()
    assert {k: v for k, v in prev.items() if k != "report"} == {"layers": 2, "components": 1, "systems": 2, "tags": 2, "useCases": 0, "e2e": False}
    assert prev["report"]["format"] == "yaml"
    assert editor.post("/api/import/code", content=text, headers={"content-type": "text/plain"}).status_code == 200
    data = editor.get("/api/landscape").json()
    assert [g["id"] for g in data["groups"]] == ["g_camada-de-dados", "g_camada-vazia"]
    pg = next(t for t in data["tools"] if t["name"] == "PostgreSQL")
    assert pg["tagIds"] == ["tag_core"]
    bad = editor.post("/api/import/code", content="layers:\n  - title: X\n    components:\n      - title: Y\n        systems:\n          - {name: Z, tags: [Inexistente]}",
                      headers={"content-type": "text/plain"})
    assert bad.status_code == 422 and "Inexistente" in bad.json()["detail"]


def test_csv_exports(editor):
    editor.put("/api/landscape", json={**SAMPLE, "categories": SAMPLE["categories"] + [{"id": "c_2", "title": "SERVICE ORDER", "groupId": "g_1"}]})
    csv_text = editor.get("/api/export/csv").content.decode("utf-8-sig")
    lines = csv_text.strip().splitlines()
    assert lines[0].startswith('"Group","Group Description"')
    assert '"3SCALE"' in lines[1] and '"Fixa, OBSOLETO"' in lines[1]
    assert lines[2].endswith('"order-management"')  # caixa do E2E ligada via portal: SERVICE ORDER
    e2e_csv = editor.get("/api/export/csv?scope=e2e").content.decode("utf-8-sig")
    assert '"service-provisioning","layer"' in e2e_csv and "Relation From" in e2e_csv


def test_cross_origin_write_blocked(editor):
    r = editor.put("/api/landscape", json=SAMPLE, headers={"origin": "https://evil.example"})
    assert r.status_code == 403


def test_user_admin(admin):
    r = admin.post("/api/users", json={"username": "novo", "password": "curta", "role": "editor"})
    assert r.status_code == 422
    r = admin.post("/api/users", json={"username": "novo", "password": "senha-boa-12345", "role": "editor"})
    assert r.status_code == 201
    uid = r.json()["id"]
    assert admin.patch(f"/api/users/{uid}", json={"is_active": False}).json()["isActive"] is False
    me = admin.get("/api/auth/me").json()
    assert admin.patch(f"/api/users/{me['id']}", json={"role": "viewer"}).status_code == 400


def test_users_list_forbidden_for_editor(editor):
    assert editor.get("/api/users").status_code == 403


def test_rag_local_mode(viewer):
    r = viewer.post("/api/rag/chat", json={"message": "Quais gateways existem?", "history": []})
    assert r.status_code == 200 and r.json()["strategy"] == "local-context"


def test_example_bundle_imports(editor):
    import pathlib

    text = (pathlib.Path(__file__).resolve().parents[2] / "examples" / "arquitetura-exemplo.acd.yaml").read_text(encoding="utf-8")
    r = editor.post("/api/import/code", content=text.encode(), headers={"content-type": "text/plain"})
    assert r.status_code == 200, r.text
    assert r.json()["counts"]["tools"] == 5
    model = editor.get("/api/architecture/e2e").json()
    assert "Loja Digital" in model["yaml"]


def test_repository_e2e_model_is_valid():
    import pathlib

    from app.architecture import validate

    counts = validate((pathlib.Path(__file__).resolve().parents[2] / "architecture" / "e2e.arch.yaml").read_text(encoding="utf-8"))
    assert counts["elements"] > 100 and counts["relations"] >= 10


def test_firestore_value_decoder():
    from app.cli import _fs_value

    raw = {"mapValue": {"fields": {
        "groups": {"arrayValue": {"values": [{"mapValue": {"fields": {"id": {"stringValue": "g_1"}, "size": {"integerValue": "3"}}}}]}},
        "ragEnabled": {"booleanValue": True}, "x": {"nullValue": None},
    }}}
    assert _fs_value(raw) == {"groups": [{"id": "g_1", "size": 3}], "ragEnabled": True, "x": None}
