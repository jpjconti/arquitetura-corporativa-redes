# SPDX-License-Identifier: Apache-2.0
"""Planilha v2 (RF-110 a RF-115, RF-120): cabeçalhos, layout, ficha, carga completa e exportação."""

import pathlib

from app import sheet

EXAMPLE = pathlib.Path(__file__).resolve().parents[2] / "examples" / "arquitetura-exemplo.csv"
HDR = {"content-type": "text/plain"}

LEGACY = (
    "Group,Group Description,Group Size,Category,Category Description,Category Size,Tool Name,Website,Description,Tags\n"
    '"DADOS","Camada de dados.","3","INGESTION","Coleta e ingest�o cont�nua.","3","Kafka","","Streaming","Core, Legado"\n'
    '"DADOS","","3","INGESTION","","3","kafka ","","duplicado","Core"\n'
    '"DADOS","","3","VAZIO","Sem sistemas: ingestão futura.","3","","","",""\n'
    '"REDE","Fun��es de rede.","3","NEF","Un��o do 3GPP; redes �pticas.","3","","","",""\n'
)


def test_legacy_ten_column_sheet_still_imports():
    assert sheet.is_sheet(LEGACY)
    data, rep = sheet.parse(LEGACY)
    assert [g["title"] for g in data["groups"]] == ["DADOS", "REDE"]
    assert [c["title"] for c in data["categories"]] == ["INGESTION", "VAZIO", "NEF"]
    assert data["categories"][0]["description"] == "Coleta e ingestão contínua."
    assert data["groups"][1]["description"] == "Funções de rede."
    assert data["categories"][2]["description"] == "Função do 3GPP; redes ópticas."
    assert [t["name"] for t in data["tools"]] == ["Kafka"]  # repetido (maiúsculas/espaços) ignorado
    assert rep["duplicates"][0]["line"] == 3
    assert [t["name"] for t in data["tags"]] == ["Core", "Legado"]


def test_portuguese_headers_any_order_layout_and_details():
    text = (
        "Sistema,Componente,Camada,Bloco,Estilo,Linha,Coluna,Largura,Altura,Para que serve,Ciclo de vida,Documentação,Fornecedor\n"
        "Sys A,Comp 1,Camada X,Bloco 1,barra,2,10,3,4,Faz A,A descontinuar,http://a | http://b,ACME\n"
        "Sys B,Comp 2,Camada X,,,,,,,Faz B,Previsto,,\n"
        "Sys C,Comp 3,Camada X,,,,,,,,status estranho,,\n"
    )
    data, rep = sheet.parse(text)
    g = data["groups"][0]
    assert (g["style"], g["gridRow"], g["gridCol"], g["gridW"], g["gridH"]) == ("bar", 2, 10, 3, 4)
    a, b, c = data["tools"]
    assert a["purpose"] == "Faz A" and a["lifecycle"] == "retiring" and a["docsLinks"] == ["http://a", "http://b"]
    assert a["vendor"] == "ACME" and b["lifecycle"] == "planned" and "lifecycle" not in c
    assert data["categories"][0]["block"] == "Bloco 1"
    assert any("status estranho" in w for w in rep["warnings"])


def test_same_component_name_in_different_blocks_is_two_boxes():
    text = ("Group,Block,Category,Tool Name\n"
            "Resource,Fixed,EMS,EMS Fixo\nResource,RAN,EMS,EMS RAN\nResource,RAN,EMS,EMS RAN 2\n")
    data, _ = sheet.parse(text)
    assert [(c["block"], c["title"]) for c in data["categories"]] == [("Fixed", "EMS"), ("RAN", "EMS")]
    assert len(data["tools"]) == 3


def test_overlapping_layers_warn():
    text = ("Group,Group Row,Group Column,Group Width,Group Height,Category\n"
            "A,1,1,6,2,x\nB,2,4,6,2,y\nC,5,1,12,1,z\n")
    _, rep = sheet.parse(text)
    assert rep["warnings"] == ['As camadas "A" e "B" ocupam a mesma área da grade.']


def test_example_export_roundtrip_is_identical():
    data, rep = sheet.parse(EXAMPLE.read_text(encoding="utf-8"))
    assert (len(data["groups"]), len(data["categories"]), len(data["tools"])) == (5, 17, 11)
    assert not rep["warnings"] and not rep["unknownColumns"]
    again, _ = sheet.parse(sheet.export(data))
    assert again == data


def test_import_preview_and_full_replacement_keep_project_and_tag_colors(editor):
    editor.put("/api/landscape", json={"settings": {"projectName": "Meu Projeto"}, "groups": [{"id": "g_old", "title": "Velha"}],
                                       "categories": [], "tools": [], "tags": [{"id": "tag_core", "name": "Core", "color": "#123456"}]})
    text = EXAMPLE.read_bytes()
    prev = editor.post("/api/import/csv/preview", content=text, headers=HDR).json()
    assert (prev["layers"], prev["components"], prev["systems"], prev["tags"]) == (5, 17, 11, 2)
    assert prev["report"]["removed"]["groups"] == 1
    r = editor.post("/api/import/csv", content=text, headers=HDR)
    assert r.status_code == 200, r.text
    data = editor.get("/api/landscape").json()
    assert data["settings"]["projectName"] == "Meu Projeto"
    assert [g["title"] for g in data["groups"]] == ["Parceiros", "Canais", "Serviços", "Dados", "Integração"]
    assert next(t for t in data["tags"] if t["name"] == "Core")["color"] == "#123456"
    oms = next(t for t in data["tools"] if t["name"] == "OMS")
    assert oms["accessUrl"] == "https://oms.exemplo.com" and oms["lifecycle"] == "in_use"
    assert oms["docsLinks"] == ["https://wiki.exemplo.com/oms", "https://wiki.exemplo.com/oms/runbook"]
    exported = editor.get("/api/export/csv").content.decode("utf-8-sig")
    assert exported.splitlines()[0].startswith('"Group","Group Description","Group Zone","Group Style"')
    assert "Em uso" in exported and "barra" in exported
    # reimportar a exportação mantém os mesmos ids (não duplica)
    ids = {t["id"] for t in data["tools"]}
    editor.post("/api/import/csv", content=exported.encode(), headers=HDR)
    assert {t["id"] for t in editor.get("/api/landscape").json()["tools"]} == ids


def test_import_rejects_non_sheet_and_template_is_valid(editor):
    assert editor.post("/api/import/csv/preview", content=b"apiVersion: acd/v1\n", headers=HDR).status_code == 422
    tpl = editor.get("/api/export/csv/template").content.decode("utf-8-sig")
    data, rep = sheet.parse(tpl)
    assert len(data["tools"]) == 1 and not rep["warnings"]


def test_landscape_put_normalizes_style_and_lifecycle(editor):
    r = editor.put("/api/landscape", json={
        "settings": {}, "tags": [], "useCases": [],
        "groups": [{"id": "g", "title": "G", "style": "barra", "gridRow": "0"}],
        "categories": [{"id": "c", "title": "C", "groupId": "g", "spanW": 2}],
        "tools": [{"id": "t", "name": "T", "categoryId": "c", "lifecycle": "Previsto", "docsLinks": ["x", " "]}]})
    assert r.status_code == 200, r.text
    d = editor.get("/api/landscape").json()
    assert d["groups"][0]["style"] == "bar" and "gridRow" not in d["groups"][0]
    assert d["categories"][0]["spanW"] == 2
    assert d["tools"][0]["lifecycle"] == "planned" and d["tools"][0]["docsLinks"] == ["x"]


def test_reset_requires_admin(editor):
    assert editor.post("/api/admin/reset", json={"confirm": "APAGAR TUDO"}).status_code == 403


def test_backup_and_reset_new_architecture(admin):
    admin.post("/api/import/csv", content=EXAMPLE.read_bytes(), headers=HDR)
    backup = admin.get("/api/export/backup").json()
    assert len(backup["tools"]) == 11
    assert admin.post("/api/admin/reset", json={"confirm": "sim"}).status_code == 400
    assert admin.post("/api/admin/reset", json={"confirm": "APAGAR TUDO"}).status_code == 200
    data = admin.get("/api/landscape").json()
    assert data["groups"] == [] and data["tools"] == [] and data["settings"]["projectName"] == "Nova arquitetura"
    assert admin.get("/api/auth/me").status_code == 200  # usuários continuam


EXACT = (
    "Group,Category,Tool Name,Component ID,Map ID,Map Parent,Map Kind,Map Name,Map X,Map Y,Map Width,Map Height,"
    "Map Columns,Map Span,Map Rows,Map Components\n"
    "PROVISIONING,FIXED CONTROLLER,NCE,c_fc,,,,,,,,,,,,\n"
    "PROVISIONING,ORDER,OMS,c_or,,,,,,,,,,,,\n"
    "RESOURCE,EMS DOMAIN FIXED,U2020,c_ems,,,,,,,,,,,,\n"
    "RESOURCE,EMS DOMAIN RAN,,c_ems2,,,,,,,,,,,,\n"
    ",,,,ext,,zona,External Domains,560,16,560,72,7,,,\n"
    ",,,,bss,ext,ator,BSS,,,,,,,,\n"
    ",,,,res,,layer,Automated Resource,24,796,1036,296,5,,,\n"
    ",,,,dom-fixed,res,block,Autonomous Domain Fixed,,,,,,,,\n"
    ",,,,fixed-ctl,dom-fixed,box,Fixed Controller,,,,,,,2,FIXED CONTROLLER | resource / ems domain fixed\n"
    ",,,,gap,res,spacer,,,,,,,2,,\n"
    ",,,,ghost,nao-existe,box,Sem pai,,,,,,,,FANTASMA\n"
)


def test_exact_map_rows_keep_drawing_and_link_components_across_layers():
    data, report = sheet.parse(EXACT)
    assert [g["title"] for g in data["groups"]] == ["PROVISIONING", "RESOURCE"]  # linhas do mapa não criam camadas
    assert len(data["categories"]) == 4
    els = {e["id"]: e for e in data["mapElements"]}
    assert list(els) == ["ext", "bss", "res", "dom-fixed", "fixed-ctl", "gap", "ghost"]
    assert els["ext"] == {"id": "ext", "kind": "zone", "name": "External Domains", "at": [560, 16, 560, 72], "cols": 7}
    assert els["bss"]["kind"] == "actor" and els["bss"]["parentId"] == "ext"
    # caixa no desenho de Resource mostrando uma categoria de Provisioning (como no desenho original)
    assert els["fixed-ctl"]["categoryIds"] == ["c_fc", "c_ems"] and els["fixed-ctl"]["rows"] == 2
    assert els["gap"]["kind"] == "spacer" and els["gap"]["span"] == 2
    w = " ".join(report["warnings"])
    assert "FANTASMA" in w and "nao-existe" in w and "sem caixa" in w


def test_exact_map_roundtrip_and_persistence(editor):
    r = editor.post("/api/import/csv", content=EXACT.encode(), headers=HDR)
    assert r.status_code == 200, r.text
    data = editor.get("/api/landscape").json()
    els = {e["id"]: e for e in data["mapElements"]}
    assert els["fixed-ctl"]["categoryIds"] == ["c_fc", "c_ems"]
    assert "parentId" not in els["ghost"]  # pai inexistente vai para a raiz
    exported = editor.get("/api/export/csv").content.decode("utf-8-sig")
    assert "FIXED CONTROLLER | EMS DOMAIN FIXED" in exported
    again, _ = sheet.parse(exported)
    assert [(e["id"], e.get("categoryIds")) for e in again["mapElements"]] == \
           [(e["id"], e.get("categoryIds")) for e in data["mapElements"]]
    # PUT sem a chave mantém o desenho; excluir a categoria tira da caixa
    data.pop("mapElements")
    data["tools"] = [t for t in data["tools"] if t["categoryId"] != "c_ems"]
    data["categories"] = [c for c in data["categories"] if c["id"] != "c_ems"]
    assert editor.put(f"/api/landscape?baseRevision={data['revision']}", json=data).status_code == 200
    after = {e["id"]: e for e in editor.get("/api/landscape").json()["mapElements"]}
    assert len(after) == 7 and after["fixed-ctl"]["categoryIds"] == ["c_fc"]


DESIGN = (EXACT + (
    ",,,,lbl,,texto,Nota livre,40,40,120,20,,,,,,,,color=#334155; size=12; bold=1\n"
    ",,,,seta,,forma,,40,70,200,10,,,,,,,,\"shape=arrow; points=40,75,240,75; stroke=#6366f1\"\n"
    ",,,,lk1,,conexao,consulta,,,,,,,,,,res,ext,dashed=1; arrow=both\n"
    ",,,,lk2,,conexao,,,,,,,,,,,res,sumiu,\n"
)).replace("Map Components\n", "Map Components,Map Layer,Map From,Map To,Map Style\n", 1)


def test_design_rows_text_shape_links_and_style(admin):
    data, report = sheet.parse(DESIGN)
    els = {e["id"]: e for e in data["mapElements"]}
    assert els["lbl"]["kind"] == "text" and els["lbl"]["style"] == {"color": "#334155", "size": 12, "bold": True}
    assert els["seta"]["style"]["points"] == [40, 75, 240, 75]
    assert els["lk1"] == {"id": "lk1", "kind": "link", "name": "consulta", "sourceId": "res", "targetId": "ext",
                          "style": {"dashed": True, "arrow": "both"}}
    assert "lk2" not in els and any("sumiu" in w for w in report["warnings"])
    assert admin.post("/api/import/csv", content=DESIGN.encode(), headers=HDR).status_code == 200
    out = admin.get("/api/export/csv").content.decode("utf-8-sig")
    assert "dashed=1" in out and "points=40,75,240,75" in out
    again, _ = sheet.parse(out)
    assert {e["id"]: e for e in again["mapElements"]}["lk1"] == els["lk1"]


def test_only_admin_changes_drawing_and_versions_restore(client):
    from tests.conftest import login
    admin = login(client, "admin")
    assert admin.post("/api/import/csv", content=EXACT.encode(), headers=HDR).status_code == 200
    v1 = admin.post("/api/map/versions", json={"comment": "antes"}).json()
    assert admin.post("/api/map/versions", json={"comment": "igual"}).json()["duplicate"] is True
    data = admin.get("/api/landscape").json()
    data["mapElements"] = [e for e in data["mapElements"] if e["id"] != "ext" and e.get("parentId") != "ext"]
    data["mapElements"].append({"id": "nota", "kind": "text", "name": "Oi", "at": [1, 2, 30, 10],
                                "style": {"color": "#111", "evil": "x", "size": 14, "sysSize": 6}, "groupId": "g_resource"})
    assert admin.put(f"/api/landscape?baseRevision={data['revision']}", json=data).status_code == 200
    els = {e["id"]: e for e in admin.get("/api/landscape").json()["mapElements"]}
    assert "ext" not in els and els["nota"]["style"] == {"color": "#111", "size": 14, "sysSize": 6}
    ed = login(client, "editor")
    cur = ed.get("/api/landscape").json()
    cur["mapElements"] = []
    assert ed.put(f"/api/landscape?baseRevision={cur['revision']}", json=cur).status_code == 200
    assert len(ed.get("/api/landscape").json()["mapElements"]) == len(els)  # editor não apaga o desenho
    assert ed.get("/api/map/versions").status_code == 403
    admin = login(client, "admin")
    assert [v["comment"] for v in admin.get("/api/map/versions").json()] == ["antes"]
    assert admin.post(f"/api/map/versions/{v1['id']}/restore").status_code == 200
    els = {e["id"] for e in admin.get("/api/landscape").json()["mapElements"]}
    assert "ext" in els and "nota" not in els


def test_level_styles_round_trip():
    """RF-158: cores e fonte por nível (0 = camadas; 2 = etiquetas de sistema) vão e voltam na planilha."""
    from app.landscape import clean_style
    raw = "ovFill=#0b2a5b; ovColor=#ffffff; ovSize=22; sysFill=#fef3c7; sysColor=#7c2d12; fill=#eef"
    st = sheet.parse_style(raw)
    assert st == {"ovFill": "#0b2a5b", "ovColor": "#ffffff", "ovSize": 22, "sysFill": "#fef3c7",
                  "sysColor": "#7c2d12", "fill": "#eef"}
    assert sheet.parse_style(sheet.format_style(st)) == st
    assert clean_style({**st, "ovStroke": "#123456", "bogus": "x"}) == {**st, "ovStroke": "#123456"}
    lk = sheet.parse_style("route=orth; locked=1; arrow=both")
    assert lk == {"route": "orth", "locked": True, "arrow": "both"} and clean_style(lk) == lk
