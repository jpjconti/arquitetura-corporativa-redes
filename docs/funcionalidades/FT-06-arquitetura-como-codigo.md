# FT-06 · Importação e exportação como código e CSV

**Status:** implementado · **Requisitos:** RF-040 a RF-048, RNF-042 · **Perfis:** todos exportam; editor/admin importam

## Objetivo
Qualquer arquitetura pode ser montada a partir de um arquivo de código e devolvida como código
ou planilha, sem depender do portal para criar o conteúdo.

## Comportamento
- Botão **Código** no cabeçalho abre o menu:
  - **Arquitetura como código** → `arquitetura.acd.yaml` (pacote `acd/v1`: projeto, tags, camadas →
    componentes → sistemas, casos de uso e o modelo E2E).
  - **Código com imagens** → o mesmo pacote com diagramas embutidos (data URL).
  - **CSV completo das camadas** → uma linha por sistema; camadas e componentes vazios também
    aparecem; colunas extras com ids e caixas do E2E ligadas.
  - **CSV do mapa E2E** → todas as caixas (id, tipo, nome, pai, caminho, nível, categorias, posição)
    e as relações.
  - **Importar código (.yaml)** (editor/admin) → valida, mostra contagens (camadas, componentes,
    sistemas, tags, casos de uso, mapa) e só substitui após confirmação.
- Importação: ids opcionais (gerados do título, ex. `g_camada-de-dados`); tags por nome ou id;
  sistema pode ser só uma string; tag não declarada → erro com o nome do sistema.
- Tudo numa transação: erro em qualquer ponto não altera nada.
- CLI: `export-code [--images]`, `import-code`, `export-csv [--scope e2e]`.
- Formato completo em [`docs/05-arquitetura-como-codigo.md`](../05-arquitetura-como-codigo.md).

## Onde está no código
| Camada | Arquivos |
|--------|----------|
| Frontend | `src/components/CodeTransferMenu.tsx`, `src/services/api.ts`, `src/services/http.ts` (`downloadFrom`) |
| Backend | `app/bundle.py`, `app/routers/code.py`, `app/cli.py` |
| API | `GET /api/export/code[?images=true]`, `GET /api/export/csv[?scope=e2e]`, `POST /api/import/code/preview`, `POST /api/import/code` |
| Exemplo | `examples/arquitetura-exemplo.acd.yaml` |

## Critérios de aceite
- [x] Exportar e importar de volta reproduz o mesmo cadastro.
- [x] Um YAML escrito à mão, sem ids, monta camadas, componentes e sistemas.
- [x] O CSV abre no Excel com acentos corretos (UTF-8 com BOM) e reimporta pelo editor.

## Testes
`test_code_export_import_roundtrip`, `test_import_code_from_scratch`, `test_csv_exports`, `test_example_bundle_imports`.

## Pendências e ideias
- Importação por mesclagem (hoje é substituição completa).
- Importar o CSV completo pelo servidor (hoje o editor importa o formato de 10 colunas no navegador).
