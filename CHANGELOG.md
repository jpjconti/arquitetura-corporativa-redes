# Changelog

Mudanças relevantes do portal. Ids de requisito em `docs/requisitos/`, decisões em `docs/adr/`.
Estado atual do projeto em [`docs/STATUS.md`](docs/STATUS.md).

## 2.9.2 — 10/12/2026

### Corrigido
- Avisos falsos de **Edição concorrente** e de falha ao salvar durante os ajustes no Modo desenho (RF-178): as
  gravações da mesma aba se sobrepunham e conflitavam entre si. Agora sai uma por vez; falhas passageiras são
  repetidas sozinhas e só avisam na terceira; repetir uma gravação cuja resposta se perdeu não é conflito.
- Num conflito real, o aviso oferece **Usar a versão do servidor** ou **Manter a minha versão**, e o salvamento
  para até a escolha. Os avisos flutuam no rodapé, sem empurrar a tela.
- Tela piscando no Modo desenho (RF-179): durante um arraste, as fontes e o nível não mudam sozinhos, e há no
  máximo um redesenho por quadro.

### Adicionado
- Modo desenho: **tamanho de vários de uma vez** (RF-180) — largura e altura no painel ou puxando a alça de
  qualquer selecionado. Shift + arrastar seleciona por área também dentro de uma camada.

### Alterado
- O Modo desenho abre com o desenho no centro e a área ajustada à altura da tela; o painel da direita pode ser
  **recolhido** (a escolha fica guardada no navegador) (RF-179).

### Removido
- Minimapa do Modo desenho (RF-174), a pedido do time.

## 2.9.1 — 07/12/2026

### Corrigido
- Modo desenho, nível 2: o **tamanho dos sistemas** e o **tamanho do título** escolhidos não mudavam nada na
  tela. O tamanho dos sistemas era tratado como limite e encolhia para caber; o título do módulo aberto
  ignorava o tamanho escolhido. Agora os dois são respeitados; quando os sistemas não cabem na caixa, a
  última etiqueta vira "+N sistemas" e o painel avisa quantos ficaram de fora (RF-157).
- Módulos com sistemas demais para a caixa mostram o que cabe e "+N sistemas", em vez de só "aproxime para ver".
- Barramento (Data Source & Consumers Adapters) e camadas em barra nos níveis 1 e 2 com a mesma cor das
  demais camadas (cartão branco), não mais o azul claro do nível 0 (RF-167).

### Adicionado
- Modo desenho, nível 2, sem seleção: bloco **Padrão para todos os módulos** — tamanho dos sistemas e do
  título aplicados aos módulos de uma vez, com aviso de quantos não comportam as etiquetas.

## 2.9 — 07/12/2026

### Alterado
- Barramento (Integration Layer) e External Domains no **mesmo tom das demais camadas**; nenhum elemento
  em cor sólida (RF-167). External Domains volta a ser um cartão no nível 0 mesmo depois de editado no Modo
  desenho.
- Nível 0: a **descrição** da camada aparece na caixa; quantidade de componentes e sistemas vai para a dica
  ao passar o mouse (RF-168).
- Títulos de camada, bloco e moldura limitados ao espaço acima das caixas: tamanhos grandes escolhidos no
  Modo desenho não passam mais por cima dos módulos (RF-169). Título dos módulos abertos com tamanho único.

### Adicionado
- **Modo desenho no estilo draw.io / Excalidraw** (RF-170 a RF-176): nível Auto pelo zoom e "Entrar";
  copiar/colar/duplicar; alinhar, distribuir, mesma largura/altura; guias inteligentes; duplo clique edita o
  nome no lugar; menu do botão direito; atalhos de ferramenta; espaço para navegar; travar; painel Estrutura
  com busca; minimapa; conexões em cotovelo.
- **Exportar** draw.io (.drawio), SVG, PNG e JSON; **importar** draw.io (também compactado) e JSON.
- `Map Style`: `route=orth`, `locked=1`.

## 2.8 — 07/12/2026

### Alterado
- **Mapa redesenhado** (RF-166), porque a 2.7 ficou apagada. Estilo "blueprint": fundo branco com grade de
  pontos, contornos nítidos, azul de engenharia claro no nível 0, módulos azul claro com nome escuro, o
  barramento como único elemento sólido e laranja só na seleção. Só a fonte Inter.
- Tipografia: títulos do nível 0 bem maiores (um tamanho para as camadas; só a camada estreita reduz o
  próprio título); título de camada encolhe em vez de ser cortado; módulos e sistemas no maior tamanho que
  cabe na maioria das caixas; avatares coloridos de volta nas etiquetas; títulos sobrepostos removidos
  (barramento aberto no nível 2, etiquetas estreitas demais).
- **Entrada maximizada** (RF-164): o mapa ocupa a altura que sobra na tela, abre com o desenho inteiro
  enquadrado e no nível 0; nome, ambiente, versão, data e status do projeto passam para o cabeçalho do mapa
  (a faixa separada saiu). Botão de tela cheia.

### Adicionado
- Botão **Visão geral** (RF-165): centraliza o desenho e volta ao nível 0 (tecla 0; no celular, botão
  destacado na barra inferior).
- **Modo desenho em todos os níveis** (RF-158): seletor 0 · Camadas, 1 · Componentes, 2 · Sistemas. No
  nível 0, cores e fonte próprias (`ovFill`, `ovStroke`, `ovColor`, `ovSize` no `Map Style`); no nível 2,
  fundo, texto e fonte das etiquetas de sistema (`sysFill`, `sysColor`, `sysSize`).

### Corrigido
- O mapa abria em 100% e cortado em vez de enquadrado quando o componente era montado duas vezes.

### Atenção
- Cores escolhidas no Modo desenho antes da 2.8 passam a valer só nos níveis 1 e 2; o nível 0 usa a
  paleta nova até receber cores próprias.

## 2.7 — 06/12/2026

### Alterado
- Paleta do mapa em **azul técnico** aprovada pelo time: nível 0 com camadas em azul aço sólido e títulos
  brancos; nível 1 com o mesmo azul transparente e bem mais claro; bordas mais escuras. (Variante verde
  musgo testada na branch `teste-verde-musgo`.)

## 2.6 — 06/12/2026

### Alterado
- Mapa mais suave e com **tons técnicos** (aço/azul-acinzentado) nos fundos de camadas, módulos e blocos;
  contornos mais claros; o barramento deixou de ser destacado em azul e segue o padrão das camadas.

## 2.5 — 06/12/2026

### Alterado
- Mapa no estilo **"diagrama impresso"** (referência do time): fundo branco, contornos finos em tinta com
  espessura constante, cantos mais arredondados, blocos em névoa sem contorno, títulos em Space Grotesk,
  textos de apoio em cinza, domínios externos tracejados e uma única cor de destaque (índigo) no
  barramento e na seleção. Layout, camadas e caixas inalterados.

## 2.4 — 04/12/2026

### Adicionado
- Modo desenho: **tamanho da fonte** por elemento (título/nome de camada, bloco, moldura e módulo;
  sistemas do módulo) e **seleção múltipla** para alterar fonte e cores de várias camadas ou módulos de
  uma vez (RF-157). Estilo `sysSize` na planilha (`Map Style`).

## 2.3 — 04/12/2026

### Corrigido
- **Portal em branco no Chrome** depois de um deploy (Safari abria): na Vercel todos os arquivos têm a
  mesma data, então o ETag do `index.html` se repetia e o Chrome ficava com o HTML antigo, que apontava
  para um JS que não existe mais. O ETag agora é o hash do conteúdo (RF-160).
- CI: validação do YAML removido trocada pela da planilha de exemplo.

### Alterado
- Mapa: um tamanho de fonte para todos os títulos de camada, um para todos os módulos e um para todos os
  sistemas (RF-161); paleta mais suave e pesos de fonte menores; domínios externos em tom claro.
- Menu à esquerda **sem o grupo das camadas** (Macro camadas) (RF-162); o resto do menu fica.
- Responsividade (RF-163): cabeçalho do projeto em uma faixa compacta, mapa ocupando a altura da tela,
  reenquadramento ao girar o celular, desenho alinhado ao topo no celular, rodapé fino, cabeçalho com
  menos itens em telas médias, Modo desenho só a partir de tablet.
- Mapa no toque (celular/tablet): **toque duplo dá zoom** no ponto; toque simples só destaca (não leva
  mais para outra camada); o dedo que sobra depois da pinça não conta como toque. No modo Auto o nível
  só muda quando o texto do nível seguinte fica legível na tela (≈7,5 px), em qualquer tamanho de tela.

## 2.2 — 04/12/2026

### Adicionado
- **Modo desenho** (FT-19, RF-150 a RF-156), só administrador, no próprio mapa: ferramentas para
  camada, módulo, bloco, moldura, texto, retângulo, elipse, linha, seta e conexão; mover, redimensionar,
  aninhar; nomes, descrições e cores (fundo, borda, texto); desfazer/refazer e atalhos.
  Camada desenhada entra no cadastro; módulo desenhado vira componente; sistemas pelo painel do módulo.
- **Conexões** entre caixas, com rótulo, cor, tracejado e pontas, visíveis no mapa para todos.
- **Versões do desenho** (`/api/map/versions`): automática ao abrir, manual com descrição, restaurar.
- Planilha: colunas `Map Layer`, `Map From`, `Map To`, `Map Style`; `Map Kind` `text`, `shape`, `link`.
- Migração `0004`.

### Alterado
- `PUT /api/landscape` de editor não altera o desenho (só admin).

## 2.1 — 04/12/2026

Correção pedida pelo time: o desenho da arquitetura Cross Domain **não pode mudar**.

### Adicionado
- **Desenho exato** (RF-140): linhas de mapa na planilha (`Map ID`, `Map Parent`, `Map Kind`,
  `Map X/Y/Width/Height`, `Map Columns/Span/Rows`, `Map Components`); tabela `map_elements`
  (migração `0003`). O mapa reproduz posições, grades, blocos e caixas do desenho original; uma caixa
  mostra vários componentes, de qualquer camada.

### Alterado
- `planilha-v2.csv` refeita: cadastro igual ao de 03/12 (12 camadas, 122 componentes, 175 sistemas),
  só as tags mudam (D1); desenho idêntico ao original, com uma única adição pedida (caixa SECURITY
  TESTING em Automated Testing). Na 2.0 a conversão tinha movido 7 controladores de camada, dividido
  caixas, criado 2 camadas e 25 componentes e arredondado posições — tudo desfeito.
- Barramento Data Source & Consumers volta a aparecer no nível 0.

## 2.0 — 04/12/2026

Cadastro por planilha que desenha o mapa (ADR-007, plano em `docs/plano/`). **Incompatível** com a
1.x: o modelo YAML e o pacote `acd/v1` saíram.

### Adicionado
- **Planilha v2** como formato de cadastro (RF-110 a RF-117, `app/sheet.py`): colunas por nome do
  cabeçalho, em inglês com sinônimos em português e em qualquer ordem; colunas de layout (zona,
  estilo `layer`/`external`/`bar`, posição numa grade de 24 colunas, colunas internas, bloco,
  tamanho do componente) e da ficha do sistema. Menu **Planilha**: exportar, baixar modelo vazio,
  importar com prévia (avisos de sobreposição, acentos corrigidos, repetidos). CLI `import-csv`,
  `export-csv`, `template`.
- **Mapa desenhado pelo cadastro** (RF-100, RF-102, RF-111 a RF-114): zonas, camadas externas e em
  barra, blocos, uma caixa por componente; camadas sem posição empilhadas; estado vazio.
- **Ficha do sistema** (RF-120 a RF-126, FT-17): o que é, para que serve, como é usado, como acessar,
  responsável/contato, ciclo de vida (lista fixa), documentação, fornecedor/produto. Editor/admin
  adicionam (botão **Adicionar sistema em …**), editam, movem e excluem pelo mapa.
- **Nova arquitetura** (RF-130, RF-131, FT-18): backup JSON e recomeço do zero (admin, com frase
  de confirmação). Textos do projeto (ambiente, equipe, diretrizes, contato) nas configurações.
- Migração `0002` (colunas de layout em `groups`/`categories` e da ficha em `tools`).
- Planilha de exemplo `examples/arquitetura-exemplo.csv` (varejo).

### Removido
- Relações (setas) do mapa (RF-101) e camadas de leitura/overlays.
- Modelo YAML do mapa, editor **Editar → Mapa E2E**, `/api/architecture/*`, semente
  `architecture/e2e.arch.yaml` (ADR-002 substituída).
- Pacote `acd/v1` (`/api/export/code`, `/api/import/code`, `app/bundle.py`, `app/csvload.py`) e o
  menu **Código** (decisão D3). Backup completo passa a ser `GET /api/export/backup` (JSON).
- Tags Plataf., Infra, OBSOLETO, Inception, Previsto e PJ em Execução da carga de produção (D1);
  ficam Fixo, Móvel, Core e Transporte.
- Textos fixos do domínio de redes no código (diretrizes, contatos, rodapé) (RNF-060).

## 1.1 — 03/12/2026

### Adicionado
- **Deploy na Vercel** com Neon Postgres (RNF-005, RNF-006, ADR-004): `index.py`, `vercel.json`,
  `.python-version`, migração na inicialização com trava no banco, URL `postgres://` aceita,
  prepared statements desligados para o pooler.
- **Carga completa pela planilha CSV** (RF-049, ADR-005): **Código → Importar código ou planilha**
  aceita `.yaml` ou `.csv`; acentos quebrados restaurados; sistemas repetidos descartados; prévia
  com relatório (inclui cobertura do mapa). CLI `csv-to-code` e `import-code` com CSV.
- Lista **Macro camadas** na barra lateral ligada ao mapa (camada → bloco → componente, com
  cobertura) (RF-026).
- Editor do código do modelo em **Editar → Mapa E2E** (validar, salvar versão, descartar,
  download, histórico) (RF-031, RF-036).
- Dica ao passar o mouse nas caixas do mapa (descrição e sistemas ou lacuna).
- Categorias por domínio em Automated Resource no modelo do mapa.
- Documentos `docs/STATUS.md`, `CHANGELOG.md` e ADR-004 a ADR-006.

### Alterado
- Página inicial: card do projeto no topo e mapa E2E em modo Auto em toda a largura (ADR-006).
- Visual do mapa: paleta clara, índigo só em seleção e foco; escala tipográfica única; nível 2
  uniforme ("Nenhum sistema cadastrado", "N sistemas · aproxime para ver").
- Importação sem seção `project` mantém os dados atuais do projeto.
- `requirements.txt` na raiz passa a ser a lista única de dependências de produção.
- Cabeçalho SPDX em todos os arquivos de código.

### Removido
- Painel Inspetor/Código à direita do mapa.
- Barra de camadas de leitura (Estrutura, Cobertura, Obsolescência, Domínio) — RF-030 descontinuado.

### Corrigido
- Caixa `resource-adapters`: título com vírgulas na lista `portal:` era quebrado; agora entre aspas.
- Caixa *Service › Fault* ligada a `SERVICE FAULT`; *NFV Orchestration* também a `NFV ORCHESTRATION`.
- Texto duplicado na barra vertical "Data Source & Consumers" e setas internas na visão geral.
- Tags de linhas repetidas descartadas não são mais criadas na carga.
- CI: lint deixou de verificar migrações geradas (`alembic/versions`).

## 1.0 — 03/12/2026

- Monolito FastAPI + PostgreSQL em um container, substituindo o Firebase (ADR-001).
- Login com usuários no banco, Argon2, sessão por cookie HttpOnly, perfis admin/editor/leitura
  (ADR-003).
- Mapa E2E gerado de YAML (`architecture/e2e.arch.yaml`) com zoom, níveis 0/1/2 e versões (ADR-002).
- Arquitetura como código (`acd/v1`) e CSV completo das camadas e do mapa.
- Migração dos dados do Firestore pela CLI (`import-firestore`).
- Documentação para desenvolvimento com agentes (`AGENTS.md`, requisitos, fichas, design system).
