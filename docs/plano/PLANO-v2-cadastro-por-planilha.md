# Plano v2 · Cadastro por planilha que desenha o mapa

**Status:** executado em 04/12/2026 (fases F1–F7) · **Data:** 04/12/2026 · **Decisão relacionada:** [ADR-007](../adr/ADR-007-desenho-pela-planilha.md)
**Requisitos:** RF-100 a RF-131, RNF-060 a RNF-062 (implementados; RNF-062 parcial)

## Objetivo

Uma única fonte de verdade: **a planilha (CSV)**. Ela cadastra camadas, componentes e sistemas,
define **onde** cada coisa aparece no mapa e traz a **ficha** de cada sistema. O portal desenha o
mapa a partir do cadastro, sem YAML. Quem edita pelo portal grava no banco, e a planilha exportada
reflete a mudança. Apagar tudo e importar outra planilha produz outro desenho, de qualquer domínio.

## Pedidos e como cada um é atendido

| # | Pedido | Como |
|---|--------|------|
| 1 | Manter só as tags FIXO, MÓVEL, CORE e TRANSPORTE | Excluir Plataf., Infra, OBSOLETO, Inception, Previsto, PJ em Execução; renomear Fixa → **Fixo**, Transp. → **Transporte** (Móvel e Core ficam). Remover do código o destaque especial de OBSOLETO. Sugestão: o significado de OBSOLETO/Previsto/PJ em Execução/Inception passa para o novo campo **Status do ciclo de vida** (decisão D1). |
| 2 | Remover as interconexões | O mapa deixa de desenhar relações (setas e rótulos). O motor perde o código de relações; fica registrado como trabalho futuro uma "planilha de relações" opcional (De, Para, Protocolo). |
| 3 | Adicionar sistemas nos blocos sem código, refletindo no banco e no "código" | Para editor/admin, cada componente do mapa ganha **+ Adicionar sistema**; a ficha do sistema tem **Editar**, **Mover** e **Excluir**. Grava no banco na hora; a planilha exportada (o novo "código") sai com a mudança. |
| 4 | Ficha do sistema ao clicar | Painel que abre sobre o mapa ao clicar no sistema (fecha com Esc ou clique fora): o que é, para que serve, como é usado, como acessar (link e instruções), responsável e contato, status do ciclo de vida, links de documentação, fornecedor/produto, tags e onde aparece no mapa. |
| 5 | Ferramenta genérica | O desenho vem das colunas de layout da planilha (com valores padrão automáticos); nenhum texto, dado ou semente do domínio de redes no código; ação **Nova arquitetura** (exporta backup e limpa); modelo de planilha para baixar; página vazia orienta a primeira importação. |

## Formato da planilha v2

Uma linha por sistema (como hoje). Linhas sem sistema criam componentes vazios. Valores de camada,
bloco e componente se repetem nas linhas; vale o primeiro preenchido. **As colunas são
identificadas pelo nome do cabeçalho** (ordem livre), então planilhas antigas de 10 colunas
continuam importáveis. Cabeçalhos em inglês, com sinônimos em português aceitos (decisão D4).

| Coluna | Nível | Conteúdo | Padrão se vazio |
|--------|-------|----------|-----------------|
| Group, Group Description | camada | nome e descrição | — (obrigatório) |
| Group Zone | camada | moldura que agrupa camadas (ex.: "Cross Domain", "External Domains") | sem moldura |
| Group Style | camada | `camada` · `externo` (caixas escuras, ex.: domínios externos) · `barra` (faixa estreita com título girado, ex.: barramento) | `camada` |
| Group Row, Group Column | camada | posição na grade da página (**24** colunas; linha = 40 px) | logo após a camada anterior |
| Group Width, Group Height | camada | tamanho em colunas e em linhas | 24 × automático |
| Group Columns | camada | colunas da grade interna da camada | automático |
| Block, Block Columns | bloco | agrupador dentro da camada (ex.: SOM, ROM, Autonomous Domain RAN) e suas colunas | sem bloco |
| Category, Category Description | componente | nome e descrição | — (obrigatório) |
| Category Width, Category Height | componente | quantas colunas e linhas ocupa no seu contêiner | 1 × 1 |
| Tool Name, Description, Tags | sistema | nome, o que é, tags separadas por vírgula | — |
| Purpose | sistema | para que serve | — |
| Usage | sistema | como é usado | — |
| Access URL, Access Instructions | sistema | como acessar | — |
| Owner, Contact | sistema | time responsável e contato | — |
| Lifecycle Status | sistema | Em uso · Em implantação · Previsto · A descontinuar · Descontinuado (D5) | Em uso |
| Documentation Links | sistema | links separados por ` \| ` | — |
| Vendor | sistema | fornecedor / produto | — |
| Website, Group Size, Category Size | — | mantidas por compatibilidade (visões antigas) | — |
| Layer ID, Component ID, System ID | — | ids; preenchidos na exportação, usados para atualizar sem duplicar | gerados |

Identidade de componente: **camada + bloco + nome** (o desenho atual repete "EMS" em 5 blocos da
mesma camada). Ordem de componentes e sistemas: a ordem das linhas.

## Como o desenho é calculado

1. Página com grade de 24 colunas. Cada camada ocupa o retângulo de `Row/Column/Width/Height`;
   sem valores, as camadas fluem de cima para baixo em largura total.
2. Zonas: moldura tracejada em volta das camadas com o mesmo `Group Zone`, com o nome no canto.
3. Dentro da camada: blocos e componentes soltos numa grade de `Group Columns`; componentes ocupam
   `Category Width × Height`; dentro do bloco, grade de `Block Columns`.
4. Estilos: `externo` desenha componentes como caixas escuras; `barra` desenha um único rótulo
   girado e os componentes empilhados.
5. Níveis 0/1/2, Auto, zoom, lista Macro camadas, paleta e escala tipográfica continuam como hoje.

## Modelo de dados (uma migração)

| Tabela | Novos campos |
|--------|--------------|
| `groups` | `zone`, `style`, `grid_row`, `grid_col`, `grid_w`, `grid_h`, `inner_cols` |
| `categories` | `block`, `block_cols` (bloco como coluna do componente, sem tabela própria), `span_w`, `span_h` |
| `tools` | `purpose`, `usage`, `access_url`, `access_instructions`, `owner`, `contact`, `lifecycle`, `docs_links` (lista), `vendor` |

`LandscapeData` (`types.ts`), `assemble`/`sync`, CSV e o pacote `acd/v1` (campos novos opcionais,
compatível) mudam juntos. `architecture_model_versions` deixa de ser usada (mantida para histórico).

## O que sai

- Modelo E2E em YAML (`architecture/e2e.arch.yaml`), a semente no primeiro boot, o editor
  "Editar → Mapa E2E", as rotas `/api/architecture/e2e*`, a chave `portal:` e o CSV `scope=e2e`.
- Relações do mapa.
- Destaque de OBSOLETO; textos fixos "Arquitetura de Redes", "Cross Domain" (passam a vir das
  configurações do projeto).
- O pacote `acd/v1` fica só como **backup completo** (inclui imagens e casos de uso, que não cabem
  no CSV), fora do menu principal (D3).

## Conversão do desenho atual para a planilha v2

Um script (`csv-from-model`, uso único) lê `planilha-atualizada.csv` + `e2e.arch.yaml` e gera a
planilha v2 que reproduz o desenho de hoje:

- posições `at` (canvas 1600 × 1120) → `Row/Column/Width/Height` na grade de 24 colunas;
- blocos do YAML → coluna `Block`; `span/rows` → `Category Width/Height`;
- External Domains → camada `externo`; barramento → camada `barra`; Cross Domain → `Group Zone`;
- **25 caixas sem categoria** (7 domínios externos, Agents Domain, Domain Copilots, Near-RT RIC,
  Tools Integ…) viram componentes vazios;
- **12 caixas com mais de uma categoria** (controladores com 3 a 5, barramento, Fault de Service,
  Model Mgmt/Develop, Data & Catalog Gov, Resource Adapters, NFV) → uma caixa por categoria (D2);
- tags removidas e renomeadas; status do ciclo de vida preenchido a partir das tags antigas (D1).

Validação: capturas lado a lado (atual × v2) nos níveis 0, 1 e 2 antes de publicar.

## Fases

| Fase | Entrega | Depende de |
|------|---------|------------|
| F1 | Requisitos, ficha FT-17/FT-18, ADR-007 aceito; migração do banco; importador por cabeçalho; exportação v2; testes | decisões D1–D5 |
| F2 | Motor de layout a partir do cadastro; retirada de YAML, `portal:` e relações; Macro camadas pelo cadastro | F1 |
| F3 | Script de conversão; planilha v2 com o desenho atual; tags (item 1); comparação visual | F1, F2 |
| F4 | Ficha do sistema (painel) — também aberta pela busca | F1 |
| F5 | Adicionar, editar, mover e excluir sistema pelo mapa | F4 |
| F6 | Genérico: textos do projeto, **Nova arquitetura**, modelo de planilha, página vazia, exemplo "Loja Digital" em CSV, teste ponta a ponta com arquitetura nova | F2 |
| F7 | Documentação (05, 06, 07, AGENTS, STATUS, CHANGELOG), conferência em 390/768/1440 px, carga em produção da planilha v2 | todas |

## Decisões (respondidas em 04/12/2026: D1 remover sem migrar · D2 uma caixa por categoria · D3 remover · D4 inglês + sinônimos · D5 lista fixa)

| Id | Pergunta | Recomendação |
|----|----------|--------------|
| D1 | Passar o sentido das tags removidas para o Status do ciclo de vida? (OBSOLETO → A descontinuar; Previsto e Inception → Previsto; PJ em Execução → Em implantação) | Sim |
| D2 | Caixa com várias categorias: uma caixa por categoria, ou unir as categorias numa só? | Uma caixa por categoria (regra simples: 1 linha de componente = 1 caixa) |
| D3 | Pacote YAML `acd/v1`: manter só como backup ou remover? | Manter como backup |
| D4 | Cabeçalhos da planilha em inglês (com sinônimos em português) ou só português? | Inglês + sinônimos |
| D5 | Status do ciclo de vida: lista fixa ou texto livre? | Lista fixa (filtra e colore) |

## Riscos

- O desenho em grade de 24 colunas aproxima, mas não copia pixel a pixel, o YAML atual; a
  comparação visual da F3 define os ajustes.
- Planilha com layout errado (sobreposição de camadas) → o importador avisa na prévia e o portal
  desenha mesmo assim, empilhando o que colidir.
- Edição pelo portal e pela planilha ao mesmo tempo: a importação substitui o cadastro; a prévia
  mostra o que será perdido e a exportação continua sendo o backup.

## Resultado da execução

**Correção v2.1 (04/12/2026):** a primeira conversão aproximou o desenho por uma grade de 24 colunas e
alterou camadas e caixas (dividiu caixas, moveu 7 controladores, criou 2 camadas e 25 componentes). O
time esclareceu que o desenho **não pode mudar**. A conversão foi refeita com **linhas de mapa**
(desenho exato, RF-140):

- cadastro igual ao de 03/12: 12 camadas, 122 componentes, 175 sistemas; tags Fixo, Móvel, Core e
  Transporte;
- 160 elementos de desenho: as 158 caixas e molduras do mapa original com as mesmas posições, grades
  e ligações, 1 espaço vazio e a caixa nova SECURITY TESTING (pedido do time);
- caixas com várias categorias continuam juntas; controladores continuam cadastrados em Network
  Provisioning e desenhados em Automated Resource;
- conferido por captura nos níveis 0, 1 e 2 contra o mapa da v1.1.
