# SPDX-License-Identifier: Apache-2.0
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
    for path in ("/api/landscape", "/api/export/csv", "/api/export/csv/template", "/api/auth/me"):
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
    assert viewer.post("/api/import/csv", content="Group,Category\nA,B\n", headers={"content-type": "text/plain"}).status_code == 403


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


def test_retry_after_lost_response_is_not_a_conflict(editor):
    """RF-178: a mesma aba repete a gravação com a revisão antiga (resposta perdida)."""
    put = lambda q: editor.put(f"/api/landscape?{q}", json=SAMPLE)  # noqa: E731
    assert put("baseRevision=0&clientId=aba1&seq=1").json()["revision"] == 1
    assert put("baseRevision=0&clientId=aba1&seq=2").json()["revision"] == 2
    assert put("baseRevision=1&clientId=aba1&seq=1").status_code == 409  # envio atrasado
    assert put("baseRevision=1&clientId=aba2&seq=9").status_code == 409  # outra aba
    editor.put("/api/landscape", json=SAMPLE)  # outro cliente gravou no meio
    assert put("baseRevision=2&clientId=aba1&seq=3").status_code == 409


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


def test_firestore_value_decoder():
    from app.cli import _fs_value

    raw = {"mapValue": {"fields": {
        "groups": {"arrayValue": {"values": [{"mapValue": {"fields": {"id": {"stringValue": "g_1"}, "size": {"integerValue": "3"}}}}]}},
        "ragEnabled": {"booleanValue": True}, "x": {"nullValue": None},
    }}}
    assert _fs_value(raw) == {"groups": [{"id": "g_1", "size": 3}], "ragEnabled": True, "x": None}


def test_index_html_etag_follows_content(client, tmp_path, monkeypatch):
    """Na Vercel as datas dos arquivos são fixas: o ETag do HTML tem de mudar com o conteúdo."""
    from app import main
    (tmp_path / "index.html").write_text("<script src=/assets/index-AAA.js></script>")
    monkeypatch.setattr(main, "_static", tmp_path)
    r1 = client.get("/qualquer")
    assert r1.status_code == 200 and r1.headers["cache-control"] == "no-cache"
    assert client.get("/", headers={"If-None-Match": r1.headers["etag"]}).status_code == 304
    (tmp_path / "index.html").write_text("<script src=/assets/index-BBB.js></script>")
    r2 = client.get("/", headers={"If-None-Match": r1.headers["etag"]})
    assert r2.status_code == 200 and "BBB" in r2.text
