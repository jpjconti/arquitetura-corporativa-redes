# Planilha: formato de cadastro e do desenho (v2)

A planilha CSV é a fonte única da arquitetura ([ADR-007](./adr/ADR-007-desenho-pela-planilha.md)):
camadas, blocos, componentes, sistemas com a ficha, tags e o **layout do mapa**. O portal desenha o
mapa a partir dela. Exportar → editar → importar é o caminho para mudanças grandes; o portal serve
para ajustes do dia a dia, que saem na próxima exportação.

> Até a v1.1 havia o pacote YAML `acd/v1` e um modelo YAML do mapa com coordenadas. Os dois foram
> removidos na v2 (decisões D3 e ADR-007). Planilhas antigas de 10 colunas continuam importáveis.

## 1. Estrutura

- **Uma linha por sistema.** Linhas sem `Tool Name` criam componentes vazios (aparecem no mapa).
- Valores de camada e de componente se repetem nas linhas; **vale o primeiro preenchido** (as demais
  linhas podem deixar em branco).
- **Ordem** das camadas, componentes e sistemas = ordem em que aparecem nas linhas.
- **Identidade**: camada pelo nome (ou `Layer ID`); componente por **camada + bloco + nome** (ou
  `Component ID`) — o mesmo nome pode existir em blocos diferentes; sistema por nome dentro do
  componente (ou `System ID`). Na exportação os ids vêm preenchidos, e reimportar não duplica.
- Arquivo UTF-8 (com ou sem BOM). Na exportação, todos os campos vêm entre aspas.

## 2. Colunas

Reconhecidas pelo **nome do cabeçalho**, em qualquer ordem, sem diferenciar maiúsculas e acentos.
Os sinônimos em português também valem. Colunas desconhecidas são ignoradas (e listadas na prévia).

| Coluna | Sinônimos | Nível | Conteúdo | Se vazio |
|--------|-----------|-------|----------|----------|
| Group | Camada, Macro camada | camada | nome (obrigatório) | linha ignorada |
| Group Description | Descrição da camada | camada | descrição | — |
| Group Zone | Zona | camada | moldura que agrupa camadas (mesmo texto = mesma moldura) | sem moldura |
| Group Style | Estilo, Estilo da camada | camada | `camada`, `externo` ou `barra` | `camada` |
| Group Row, Group Column | Linha, Coluna | camada | posição na grade da página | automático |
| Group Width, Group Height | Largura, Altura | camada | tamanho em colunas (1–24) e em linhas | 24 × automático |
| Group Columns | Colunas da camada | camada | colunas da grade interna | automático |
| Block | Bloco | componente | agrupador dentro da camada (ex.: SOM, ROM) | sem bloco |
| Block Columns | Colunas do bloco | componente | colunas da grade do bloco (basta numa linha do bloco) | até 3 |
| Category | Componente, Categoria | componente | nome (obrigatório) | linha ignorada |
| Category Description | Descrição do componente | componente | descrição | — |
| Category Width, Category Height | Largura/Altura do componente | componente | células que a caixa ocupa | 1 × 1 |
| Tool Name | Sistema, Nome do sistema | sistema | nome | componente vazio |
| Description | Descrição, O que é | sistema | o que é | — |
| Purpose | Para que serve, Finalidade | sistema | para que serve | — |
| Usage | Como é usado, Uso | sistema | quem usa, quando, volume | — |
| Access URL | Link de acesso, URL de acesso | sistema | endereço do sistema | — |
| Access Instructions | Como acessar, Instruções de acesso | sistema | como pedir acesso, perfis, VPN, SSO | — |
| Owner | Responsável, Time responsável | sistema | time dono | — |
| Contact | Contato | sistema | e-mail ou canal | — |
| Lifecycle Status | Ciclo de vida, Status | sistema | `Em uso`, `Em implantação`, `Previsto`, `A descontinuar`, `Descontinuado` | não informado |
| Documentation Links | Documentação, Links de documentação | sistema | links separados por ` \| ` | — |
| Vendor | Fornecedor, Produto | sistema | fornecedor ou produto | — |
| Website | Site | sistema | site do produto | — |
| Tags | Tag, Classificações | sistema | nomes separados por vírgula | sem tags |
| Group Size, Category Size | — | — | largura nos cards das visões por camada (1–3) | — |
| Layer ID, Component ID, System ID | — | — | ids (vêm na exportação) | gerados |

Valores fora da lista em `Group Style` e `Lifecycle Status` são ignorados com aviso na prévia.

## 3. Como o desenho é calculado

```
página: 24 colunas (1600 px) · linha = 40 px
┌──────────── Group Zone "Cross Domain" (moldura) ─────────────────────────┐
│ ┌ camada (Row 3, Col 1, Width 18, Height 4, Columns 3) ┐ ┌ barra ┐       │
│ │ ┌ Block "SOM" (Block Columns 2) ┐ ┌ componente ┐    │ │       │       │
│ │ │ comp │ comp (Width 1, Height 2)│ │            │    │ │ comp  │       │
│ │ └──────────────────────────────┘ └────────────┘    │ │ comp  │       │
│ └──────────────────────────────────────────────────────┘ └───────┘       │
└──────────────────────────────────────────────────────────────────────────┘
```

1. **Camadas**: retângulo de `Row/Column/Width/Height`. Camada sem `Row`/`Column` é colocada depois
   de tudo que tem posição, lado a lado enquanto couber nas 24 colunas; sem `Height`, a altura é
   calculada pelo conteúdo.
2. **Zonas**: moldura tracejada em volta das camadas com a mesma `Group Zone`; o portal abre espaço
   acima e abaixo para o título.
3. **Grade interna**: blocos e componentes soltos ocupam células de `Group Columns` colunas
   (automático: o que couber, ~130 px por célula). Um bloco ocupa tantas colunas quanto suas
   `Block Columns` e tantas linhas quanto precisar; dentro dele, cada componente ocupa
   `Category Width × Height` células.
4. **Estilos**: `externo` desenha os componentes como caixas cinza e, no nível 0, a camada como
   cartão escuro; `barra` coloca o título girado à esquerda e empilha os componentes (use largura 1–2).
5. Camadas com posição explícita que se sobrepõem geram aviso na prévia; o desenho sai mesmo assim.

Dicas: comece sem colunas de layout (o portal empilha as camadas); depois ajuste `Row/Column/Width/
Height` só das camadas que quer lado a lado. O exemplo [`examples/arquitetura-exemplo.csv`](../examples/arquitetura-exemplo.csv)
usa todos os recursos.

## 3a. Desenho exato (linhas de mapa)

Quando o desenho precisa ficar **idêntico** a um desenho existente (caso da arquitetura Cross Domain),
a planilha traz **linhas de mapa**: linhas com `Map ID` preenchido e sem Group/Category. Basta uma
linha de mapa para o portal usar o desenho exato no lugar do automático (seção 3); as colunas de layout
de camada passam a ser ignoradas. As linhas de mapa não criam camadas nem componentes.

| Coluna | Conteúdo |
|--------|----------|
| Map ID | id único do elemento (usado no link direto `#id`) |
| Map Parent | Map ID do elemento que o contém (vazio = raiz) |
| Map Kind | `zone` (moldura), `layer` (camada), `block` (bloco), `box` (caixa), `actor` (caixa externa), `spacer` (espaço vazio); aceita zona, camada, bloco, caixa, ator, espaco |
| Map Name, Map Description | texto da caixa e dica |
| Map X, Map Y, Map Width, Map Height | posição exata no canvas (px); obrigatória nos elementos da raiz |
| Map Columns | colunas da grade em que os filhos sem posição fluem |
| Map Span, Map Rows | colunas e linhas que a caixa ocupa na grade do pai |
| Map Components | componentes cujos sistemas a caixa mostra, separados por ` \| `: nome, `Camada / Componente` ou Component ID |
| Map Layer | camada do cadastro que o elemento `layer` desenha (Layer ID ou nome); módulos novos desenhados nela entram nessa camada |
| Map From, Map To | conexão (`Map Kind` = `link`, aceita conexao/seta): Map ID de origem e de destino |
| Map Style | `chave=valor; …`: `fill`, `stroke`, `color` (cores), `shape` (`rect`, `ellipse`, `line`, `arrow`), `dashed=1`, `arrow` (`end`, `both`, `none`), `size` (fonte do título/nome ou do texto livre), `sysSize` (fonte dos sistemas no módulo), `ovFill`, `ovStroke`, `ovColor`, `ovSize` (cores e fonte só no nível 0), `sysFill`, `sysColor` (etiquetas de sistema, nível 2), `route=orth` (conexão em cotovelo), `locked=1` (travado no Modo desenho), `bold=1`, `align=center`, `points=x1,y1,x2,y2` |

Também há `Map Kind` = `text` (texto livre; o texto vai em Map Name) e `shape` (forma livre). Tudo
isso normalmente é feito no **Modo desenho** (FT-19); a planilha só registra.

Uma caixa pode mostrar componentes de **qualquer camada** e de **vários componentes** (ex.: a caixa
"Fixed Controller MCP Domain", desenhada em Automated Resource, mostra FIXED CONTROLLER, cadastrado em
Automated Network Provisioning, e CONTROLLER/MCP DOMAIN FIXED). Componentes sem caixa ficam fora do
mapa (aviso na prévia) e continuam nas visões por camada. Adicionar um sistema pelo mapa grava no
primeiro componente da caixa (dá para escolher outro na ficha).

## 4. Importação

**Planilha → Importar planilha** (editor/admin) ou `python -m app.cli import-csv arquivo.csv`:

- substitui camadas, componentes, sistemas e tags numa transação;
- mantém nome e dados do projeto, casos de uso e as cores das tags com o mesmo nome;
- acentos quebrados (`�`, de exportações antigas) são restaurados palavra a palavra (vocabulário da
  própria planilha → dicionário de português → tabela manual);
- sistema repetido no mesmo componente fica uma vez (a primeira linha);
- as linhas de mapa substituem o desenho exato (sem linhas de mapa, o desenho volta a ser automático);
- a prévia mostra contagens, o que será substituído, acentos restaurados, repetidos, colunas
  ignoradas e avisos.

## 5. Exportação e modelo

- **Planilha → Exportar planilha** / `export-csv`: todas as colunas, na ordem da tabela acima.
- **Planilha → Baixar modelo vazio** / `template`: o cabeçalho completo com uma linha de exemplo.
- Backup completo (inclui casos de uso, imagens e configurações): `GET /api/export/backup` ou
  `python -m app.cli export-json`.
