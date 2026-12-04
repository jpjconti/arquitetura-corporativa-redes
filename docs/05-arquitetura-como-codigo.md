# Arquitetura como código

Duas peças de código descrevem a arquitetura:

1. **Pacote `acd/v1`** (`*.acd.yaml`): a arquitetura inteira, para importar e exportar.
2. **Modelo do mapa E2E** (`architecture/e2e.arch.yaml`): o desenho navegável. Também vai dentro do
   pacote, na chave `e2e`.

Mais o **CSV completo** das camadas e do mapa, para planilhas.

## 1. Pacote acd/v1

```yaml
apiVersion: acd/v1
kind: ArchitectureBundle
project:
  name: Arquitetura Cross Domain        # projectName
  description: Macro blocos e divisão de componentes.
  version: 2.0.3
  status: Em avaliação                  # internalStatus
  lastUpdated: 19/06/2026
  themeColor: bg-indigo-600
  settings: { ragEnabled: true, ragEndpoint: ..., e2eMermaid: ..., e2eImage: ... }   # opcionais
tags:
  - { id: tag_fixa, name: Fixa, color: "#4f46e5" }      # id opcional
layers:                                  # nível 0
  - id: g_exposed                        # opcional; gerado do título se faltar (g_<slug>)
    title: EXPOSED & ABSTRACTION
    description: ...
    size: 3
    mermaid: |                           # diagrama C4 da camada (opcional)
      graph TD; A-->B
    image: ref:group_g_exposed           # ou data URL quando exportado com imagens
    components:                          # nível 1
      - id: c_api_gateway
        title: API GATEWAY
        description: ...
        systems:                         # nível 2
          - id: t_3scale
            name: 3SCALE
            description: ...
            website: https://...
            tags: [Fixa, Móvel]          # por nome ou por id
          - Kong                         # forma curta: só o nome
useCases:
  - { id: uc_1, title: Caso de Uso SDN, description: ..., mermaid: ..., image: ... }
e2e:                                      # modelo do mapa (seção 2)
  title: ...
  elements: [...]
  relations: [...]
```

Regras de importação:
- Substitui o cadastro inteiro numa transação; com `e2e`, cria uma nova versão do mapa.
- Ids ausentes são gerados (`g_`, `c_`, `t_`, `tag_`, `uc_` + slug); ids repetidos ganham sufixo `-2`.
- Toda tag usada em `systems[].tags` precisa estar declarada em `tags`.
- Erros apontam a camada, o componente ou o sistema com problema.

## 2. Modelo do mapa E2E

```yaml
title: Arquitetura Cross Domain
canvas: { width: 1600, height: 1120 }   # sistema de coordenadas do desenho
elements:
  - id: service-provisioning            # único; letras, números e hífen; vira o link #service-provisioning
    kind: layer                         # zone | layer | block | capability | actor
    name: Automated Service Provisioning & Activation
    desc: Descrição da caixa (exibida no mapa e nas exportações).
    at: [240, 432, 640, 150]            # x, y, largura, altura (obrigatório no primeiro nível)
    grid: { cols: 4 }                   # filhos sem "at" são distribuídos neste grid
    children:
      - id: som
        kind: block                     # agrupador visual (tracejado)
        name: SOM
        span: 3                         # ocupa 3 colunas do grid do pai
        rows: 3                         # e 3 linhas
        grid: { cols: 3 }
        children:
          - { id: order-management, name: Order Management, portal: SERVICE ORDER, rows: 2 }
      - { spacer: true }                # célula vazia
      - id: sp-edge
        kind: block
        at: [900, 262, 160, 104]        # filho com posição absoluta (fora do contêiner do pai)
relations:
  - { from: planning, to: service-provisioning, label: "TMF 641 / REST API" }
  - { from: bus, to: inventory, label: "TMF 638 / ETL", both: true }          # seta nos dois lados
  - { from: exposed, to: deployment, via: [[124, 184]] }                       # pontos de passagem
  - { from: api-gateway, to: ai-gateway, label: "SSE", labelAt: [1024, 216] }  # posição do rótulo
```

| Campo | Onde | Significado |
|-------|------|-------------|
| `kind` | elemento | `layer` (nível 0), `capability` (nível 1, padrão de folha), `block` (agrupador, padrão com filhos), `zone` (fronteira), `actor` (domínio externo) |
| `portal` | capability | título(s) de categoria do cadastro; liga os sistemas (texto ou lista) |
| `at` | qualquer | posição absoluta no canvas |
| `grid.cols`, `span`, `rows` | contêiner / filho | layout em grid; preenchimento linha a linha |
| `via`, `labelAt`, `both` | relação | roteamento manual, posição do rótulo, bidirecional |

Validação (navegador e servidor): `elements` obrigatório; ids únicos e válidos; `kind` conhecido;
`at` com 4 números; todo elemento posicionado; relações entre ids existentes.

A ligação `portal:` ignora maiúsculas, acentos e espaços repetidos. Uma caixa vertical alta
(altura > 3 × largura, como o barramento) recebe rótulo girado automaticamente.

> **Atenção às vírgulas.** Numa lista em linha (`portal: [A, B]`), a vírgula separa itens. Título de
> categoria com vírgula precisa de aspas: `portal: ["GENERIC CONNECTOR (RESTCONF, NETCONF, CLI)", LEGACY CONNECTOR (EMS)]`.
> Sem aspas, o título é quebrado e a caixa fica sem sistemas (foi o caso até 03/12/2026).

**Convenção de categorias por domínio (Automated Resource).** Cada domínio autônomo tem categorias
próprias, com o nome do domínio no fim: `CONTROLLER DOMAIN <D>` e `MCP DOMAIN <D>` (caixa do
controlador, junto com a categoria histórica do controlador), `EMS DOMAIN <D>`, `DATA LAYER DOMAIN <D>`
e `DIGITAL TWIN DOMAIN <D>`, com `<D>` = `FIXED`, `RAN`, `CORE & PLATAFORMAS`, `TRANSPORT`, `CLOUD`.
Assim um sistema cadastrado num domínio não aparece nos outros.

## 3. CSV

**Camadas** (`GET /api/export/csv`, `export-csv`): uma linha por sistema; componentes e camadas sem
sistema também aparecem. As 10 primeiras colunas são as aceitas por "Importar CSV" no editor.

| Coluna | Conteúdo |
|--------|----------|
| Group, Group Description, Group Size | macro camada |
| Category, Category Description, Category Size | componente |
| Tool Name, Website, Description, Tags | sistema (tags separadas por vírgula) |
| Layer ID, Component ID, System ID | ids |
| E2E Boxes | ids das caixas do mapa ligadas ao componente (`portal:`), separados por ` \| ` |

**Mapa E2E** (`?scope=e2e`, `--scope e2e`): Box ID, Kind, Name, Parent ID, Path, Level, Portal
Categories, At; depois uma linha em branco e a lista de relações (From, To, Label, Bidirectional).

Ambos em UTF-8 com BOM (abre com acentos no Excel), todos os campos entre aspas.

**Carga completa pela planilha (RF-049).** O mesmo CSV de camadas (só as 10 primeiras colunas são
lidas) pode ser importado em **Código → Importar código ou planilha**: vira um pacote `acd/v1` e
substitui o cadastro. Regras da conversão (`app/csvload.py`):

| Situação na planilha | Resultado |
|----------------------|-----------|
| Linha com `Tool Name` vazio | componente sem sistemas (lacuna) |
| Mesmo sistema duas vezes na mesma categoria (ignora maiúsculas e espaços) | fica a primeira linha; as outras vão para o relatório, com as tags que seriam perdidas |
| Texto com `�` (acento perdido numa exportação antiga) | restaurado palavra a palavra: vocabulário da própria planilha → dicionário de português (`pyspellchecker`) → tabela manual; o que não resolver aparece no relatório |
| Tags | lista separada por vírgula; tags só de linhas descartadas não são criadas |
| Group Size / Category Size | viram `size` |
| Dados do projeto | não existem no CSV: os atuais são mantidos |

O relatório da prévia também mostra as caixas do mapa sem categoria e as categorias que não
aparecem no mapa. Para revisar a conversão antes, use `csv-to-code` (abaixo), que grava o pacote
com o relatório em comentários.

## 4. Linha de comando

```bash
python -m app.cli export-code arquitetura.acd.yaml [--images]
python -m app.cli import-code arquitetura.acd.yaml        # também aceita planilha.csv
python -m app.cli csv-to-code planilha.csv -o carga.acd.yaml [--e2e ../architecture/e2e.arch.yaml]
python -m app.cli export-csv camadas.csv
python -m app.cli export-csv mapa.csv --scope e2e
```

Dentro do container: `docker compose exec app python -m app.cli ...`.
