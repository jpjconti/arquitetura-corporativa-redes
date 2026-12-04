# SPDX-License-Identifier: Apache-2.0
"""RF-049: carga completa pela planilha CSV do portal (conversão, acentos, repetidos, projeto preservado)."""

from app.csvload import from_csv, is_csv

HEAD = "Group,Group Description,Group Size,Category,Category Description,Category Size,Tool Name,Website,Description,Tags\n"
CSV = HEAD + (
    '"DADOS","Camada de dados.","3","INGESTION","Coleta e ingest�o cont�nua.","3","Kafka","","Streaming de eventos","Core, Legado"\n'
    '"DADOS","Camada de dados.","3","INGESTION","Coleta e ingest�o cont�nua.","3","kafka ","","duplicado","Core, OBSOLETO"\n'
    '"DADOS","Camada de dados.","3","STORAGE","Armazenamento.","3","Iceberg","","Formato de tabelas\nsegunda linha","Core"\n'
    '"DADOS","Camada de dados.","3","VAZIO","Sem sistemas: ingestão futura.","3","","","",""\n'
    '"REDE","Fun��es de rede.","3","NEF","Un��o do 3GPP; redes �pticas.","3","","","",""\n'
)


def test_from_csv_structure_accents_and_duplicates():
    assert is_csv(CSV) and not is_csv("apiVersion: acd/v1\n")
    doc, rep = from_csv(CSV)
    assert [lay["title"] for lay in doc["layers"]] == ["DADOS", "REDE"]
    dados = doc["layers"][0]
    assert [c["title"] for c in dados["components"]] == ["INGESTION", "STORAGE", "VAZIO"]
    ing = dados["components"][0]
    assert ing["description"] == "Coleta e ingestão contínua."  # pelo vocabulário da própria planilha / dicionário
    assert [s["name"] for s in ing["systems"]] == ["Kafka"]  # repetido (maiúsculas/espaços) descartado
    assert rep["duplicates"][0]["line"] == 3 and rep["duplicates"][0]["droppedTags"] == ["OBSOLETO"]
    assert dados["components"][1]["systems"][0]["description"] == "Formato de tabelas\nsegunda linha"
    assert "systems" not in dados["components"][2]
    rede = doc["layers"][1]
    assert rede["description"] == "Funções de rede."
    assert rede["components"][0]["description"] == "Função do 3GPP; redes ópticas."
    assert [t["name"] for t in doc["tags"]] == ["Core", "Legado"]
    assert not rep["accentsUnresolved"]


def test_import_csv_keeps_project_settings(editor):
    editor.put("/api/landscape", json={"settings": {"projectName": "Meu Projeto", "version": "2.0"},
                                       "groups": [], "categories": [], "tools": [], "tags": []})
    hdr = {"content-type": "text/plain"}
    prev = editor.post("/api/import/code/preview", content=CSV.encode(), headers=hdr).json()
    assert (prev["layers"], prev["components"], prev["systems"], prev["tags"]) == (2, 4, 2, 2)
    assert prev["report"]["format"] == "csv" and len(prev["report"]["duplicates"]) == 1
    assert "nef" in [k.lower() for k in prev["report"]["categoriesWithoutBox"]] or prev["report"]["categoriesWithoutBox"]
    r = editor.post("/api/import/code", content=CSV.encode(), headers=hdr)
    assert r.status_code == 200, r.text
    data = editor.get("/api/landscape").json()
    assert data["settings"]["projectName"] == "Meu Projeto" and data["settings"]["version"] == "2.0"
    assert {t["name"] for t in data["tools"]} == {"Kafka", "Iceberg"}


def test_import_csv_rejects_wrong_header(editor):
    r = editor.post("/api/import/code/preview", content=b"Group,Group Description\nx,y\n", headers={"content-type": "text/plain"})
    assert r.status_code == 422
