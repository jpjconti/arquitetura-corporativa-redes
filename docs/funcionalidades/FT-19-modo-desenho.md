# FT-19 · Modo desenho (editor visual do mapa)

**Status:** implementado (v2.2; níveis na v2.8; editor estilo draw.io na v2.9) · **Requisitos:** RF-150 a RF-158, RF-170 a RF-176, RF-179, RF-180 · **Perfis:** admin

## Objetivo
Permitir que o administrador desenhe e mantenha o mapa sem planilha: camadas, depois módulos, depois
sistemas, além de textos, molduras, formas, cores e conexões, com o resultado gravado no cadastro.

## Comportamento
- Botão **Modo desenho** no cabeçalho do mapa (só admin). O mapa vira um canvas editável com o mesmo
  desenho; sem a lista de camadas no menu desde a v2.3.
- Ferramentas: Selecionar, Camada, Módulo, Bloco, Moldura, Texto, Retângulo, Elipse, Linha, Seta,
  Conexão. Desenhar = arrastar (ou clicar, para o tamanho padrão).
- **Camada** cria a camada no cadastro. **Módulo** precisa ser desenhado dentro de uma camada e cria
  o componente nela (a camada do cadastro vem da ligação "Camada do cadastro", do nome igual ou dos
  módulos que já estão nela). **Sistemas**: painel do módulo → Adicionar sistema (ficha FT-17).
- Selecionar: arrastar move (com os filhos), as alças redimensionam, soltar sobre outra camada muda o
  lugar no desenho (o cadastro não muda). Caixas que fluíam na grade ganham posição fixa, junto com as
  irmãs, na primeira edição — nada mais sai do lugar.
- Painel de propriedades: nome (opção de renomear também no cadastro), descrição, camada do cadastro,
  componentes mostrados na caixa e seus sistemas, cores (fundo, borda, texto), tracejado, pontas da
  conexão, fonte do texto, posição e tamanho numéricos, frente/trás, excluir do desenho ou também do
  cadastro.
- **Fonte** (v2.4): tamanho do título/nome de cada camada, bloco, moldura e módulo, e dos sistemas dentro
  do módulo. "Padrão" volta ao tamanho automático, igual para todas as caixas do mesmo tipo. Desde a 2.9.1 o
  tamanho escolhido é exato: no nível 2 o título do módulo aberto usa o tamanho do título e as etiquetas usam
  o tamanho dos sistemas; o que não cabe vira "+N sistemas" e o painel avisa. No nível 2, sem nada
  selecionado, **Padrão para todos os módulos** aplica os dois tamanhos a todos os módulos de uma vez.
- **Seleção múltipla** (v2.4): Shift/Ctrl/Cmd + clique soma; Shift + arrastar no fundo seleciona por
  área; Ctrl+A tudo; botões "Todas as camadas", "Todos os módulos"… Com vários selecionados: fonte,
  cores, mover juntos (arrastar ou setas) e remover do desenho. **Tamanho de todos** (v2.9.2, RF-180):
  largura/altura no painel ou puxando a alça de um deles; vale para os do mesmo tipo, menos os travados.
  Shift + arrastar funciona também sobre uma camada.
- **Níveis** (v2.8, RF-158): seletor **0 · Camadas / 1 · Componentes / 2 · Sistemas** na barra. O canvas
  mostra o nível escolhido e o painel edita a aparência **daquele nível**: no 0, fundo, borda, cor e
  tamanho do título das camadas, molduras e barramento (só aparecem no nível 0); no 1, camadas, blocos e
  módulos (também valem no 2); no 2, os módulos abertos com as etiquetas, com fundo, texto e fonte dos
  sistemas. Textos, formas e conexões são iguais em todos os níveis. No nível 0 só camadas, molduras e
  barramento podem ser selecionados.
- **Editor no estilo draw.io / Excalidraw** (v2.9, RF-170 a RF-176), com o diferencial do zoom semântico:
  - **Auto** no seletor de nível: o zoom troca o nível (camadas → componentes → sistemas); **Entrar**
    (painel, menu ou Shift+2) aproxima até o elemento; Shift+1 enquadra tudo.
  - Copiar / recortar / colar / duplicar (Ctrl C/X/V/D), com filhos e conexões internas; a cópia de uma
    camada não leva a ligação com a camada do cadastro.
  - Alinhar (esquerda, centro, direita, topo, meio, base), distribuir, mesma largura/altura; guias
    inteligentes rosa ao arrastar (ímã na barra; Alt desliga na hora).
  - Duplo clique edita o nome no próprio desenho (no fundo, cria um texto); F2/Enter renomeia.
  - Menu do botão direito; atalhos de ferramenta V, 1–4, T, R, O, L, A, C; espaço + arrastar ou botão do
    meio navegam.
  - Travar (Ctrl+Shift+L): não move nem redimensiona. Painel **Estrutura**: árvore com busca; clicar
    seleciona e aproxima.
  - Conexões **retas ou em cotovelo**.
  - **Exportar**: draw.io (.drawio — camadas como contêineres, módulos, sistemas dentro dos módulos e
    conexões; atributos `acd*` fazem a volta sem perdas), SVG e PNG do nível na tela, JSON do desenho.
    **Importar**: arquivos do draw.io (também compactados) e JSON; adicionar ao desenho ou substituir. Não
    cria camadas nem componentes no cadastro: caixas sem ligação ficam só no desenho.
- Desfazer/refazer, atalhos (Delete, setas, Esc), zoom pela roda, arrastar o fundo para navegar.
- **Tela** (v2.9.2, RF-179): abre com o desenho centralizado e inteiro à vista; o botão no canto superior
  direito recolhe o painel (a escolha fica no navegador). Durante o arraste, fontes e nível ficam parados.
- **Versões**: uma automática ao abrir; **Salvar versão** com descrição; **Versões** restaura só o
  desenho.
- Tudo grava sozinho (salvamento automático do cadastro, ~1 s). Conexões aparecem no mapa para todos.

## Onde está no código
- `frontend/src/components/MapDesigner.tsx` (tela, ferramentas, painel), `frontend/src/e2emap/design.ts`
  (operações puras), `engine.ts` (`drawFree`, `renderStatic`, estilos), `backend/app/routers/mapdesign.py`
  (versões), `landscape.py` (`_sync_map`, `clean_style`, `STYLE_KEYS`), `DesignerParts.tsx` (menu, alinhar, estrutura), `e2emap/interop.ts` (draw.io, SVG, PNG), `design.ts` (copiar/colar, alinhar, guias), `sheet.py` (colunas Map Layer/From/To/Style).

## Critérios de aceite
- Admin desenha camada → módulo → sistema e o resultado aparece no mapa, no cadastro e na planilha.
- Editor e leitor não veem o botão; o servidor ignora `mapElements` vindo de editor.
- Restaurar uma versão devolve o desenho exatamente como estava.

## Testes
`test_level_styles_round_trip`, `test_design_rows_text_shape_links_and_style`, `test_only_admin_changes_drawing_and_versions_restore`;
fluxo de tela em Playwright (camada, módulos, texto, seta, conexão, mover/desfazer, cor, versão).

## Pendências e ideias
- Grupos (agrupar/desagrupar), camadas do draw.io e páginas múltiplas na importação.
- Conexões com cotovelos (hoje são retas entre as bordas).
