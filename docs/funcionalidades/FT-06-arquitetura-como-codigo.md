# FT-06 · Planilha: exportar, importar e modelo vazio

**Status:** implementado (v2) · **Requisitos:** RF-043, RF-045, RF-046, RF-049, RF-110 a RF-115, RNF-042 · **Perfis:** leitura (exporta), editor/admin (importa)

## Objetivo
Uma planilha CSV é o formato de cadastro: camadas, componentes, sistemas com a ficha, tags e o layout
do mapa. Quem prefere planilha mantém tudo nela; quem edita pelo portal vê a mudança na planilha
exportada. O formato completo está em [`05-arquitetura-como-codigo.md`](../05-arquitetura-como-codigo.md).

## Comportamento
- Cabeçalho → **Planilha**:
  - **Exportar planilha** (todos): `arquitetura.csv` com todas as colunas e os ids.
  - **Baixar modelo vazio** (todos): todas as colunas, com uma linha de exemplo.
  - **Importar planilha** (editor/admin): lê o CSV, mostra contagens e relatório e só substitui depois
    de **Substituir e importar**.
- A área **Edit** tem os mesmos botões (Exportar planilha, Importar planilha).
- Regras da importação:
  - colunas reconhecidas pelo **nome do cabeçalho**, em inglês ou com os sinônimos em português, em
    qualquer ordem; colunas desconhecidas são ignoradas e listadas;
  - substitui camadas, componentes, sistemas e tags numa transação; **mantém** dados do projeto,
    casos de uso e as cores das tags de mesmo nome;
  - componente = camada + bloco + nome; sistema repetido no mesmo componente fica uma vez;
  - ids nas colunas Layer/Component/System ID são reaproveitados (reimportar não duplica);
  - acentos quebrados (`�`) restaurados; valores de Group Style e Lifecycle Status fora da lista e
    camadas sobrepostas geram avisos.
- CLI: `import-csv`, `export-csv`, `template`.

## Onde está no código
| Camada | Arquivos |
|--------|----------|
| Backend | `app/sheet.py` (leitura, acentos, exportação, modelo), `app/routers/code.py`, `app/cli.py` |
| Frontend | `src/components/SheetMenu.tsx`, `src/services/api.ts` |
| API | `GET /api/export/csv`, `GET /api/export/csv/template`, `POST /api/import/csv/preview`, `POST /api/import/csv` |

## Critérios de aceite
- [x] Exportar e reimportar produz exatamente o mesmo cadastro, com os mesmos ids.
- [x] A planilha antiga de 10 colunas continua importável.
- [x] Cabeçalhos em português e em ordem livre funcionam.
- [x] Importar mantém nome do projeto e cores das tags.

## Testes
`backend/tests/test_sheet.py`.

## Pendências e ideias
- Importação incremental (só acrescentar/atualizar, sem apagar o que não veio).
- Leitura direta de `.xlsx`.
