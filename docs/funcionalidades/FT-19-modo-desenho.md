# FT-19 · Modo desenho (editor visual do mapa)

**Status:** implementado (v2.2; níveis na v2.8) · **Requisitos:** RF-150 a RF-158 · **Perfis:** admin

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
  do módulo. "Padrão" volta ao tamanho automático, igual para todas as caixas do mesmo tipo.
- **Seleção múltipla** (v2.4): Shift/Ctrl/Cmd + clique soma; Shift + arrastar no fundo seleciona por
  área; Ctrl+A tudo; botões "Todas as camadas", "Todos os módulos"… Com vários selecionados: fonte,
  cores, mover juntos (arrastar ou setas) e remover do desenho.
- **Níveis** (v2.8, RF-158): seletor **0 · Camadas / 1 · Componentes / 2 · Sistemas** na barra. O canvas
  mostra o nível escolhido e o painel edita a aparência **daquele nível**: no 0, fundo, borda, cor e
  tamanho do título das camadas, molduras e barramento (só aparecem no nível 0); no 1, camadas, blocos e
  módulos (também valem no 2); no 2, os módulos abertos com as etiquetas, com fundo, texto e fonte dos
  sistemas. Textos, formas e conexões são iguais em todos os níveis. No nível 0 só camadas, molduras e
  barramento podem ser selecionados.
- Desfazer/refazer, atalhos (Delete, setas, Esc), zoom pela roda, arrastar o fundo para navegar.
- **Versões**: uma automática ao abrir; **Salvar versão** com descrição; **Versões** restaura só o
  desenho.
- Tudo grava sozinho (salvamento automático do cadastro, ~1 s). Conexões aparecem no mapa para todos.

## Onde está no código
- `frontend/src/components/MapDesigner.tsx` (tela, ferramentas, painel), `frontend/src/e2emap/design.ts`
  (operações puras), `engine.ts` (`drawFree`, `renderStatic`, estilos), `backend/app/routers/mapdesign.py`
  (versões), `landscape.py` (`_sync_map`, `clean_style`, `STYLE_KEYS`), `sheet.py` (colunas Map Layer/From/To/Style).

## Critérios de aceite
- Admin desenha camada → módulo → sistema e o resultado aparece no mapa, no cadastro e na planilha.
- Editor e leitor não veem o botão; o servidor ignora `mapElements` vindo de editor.
- Restaurar uma versão devolve o desenho exatamente como estava.

## Testes
`test_level_styles_round_trip`, `test_design_rows_text_shape_links_and_style`, `test_only_admin_changes_drawing_and_versions_restore`;
fluxo de tela em Playwright (camada, módulos, texto, seta, conexão, mover/desfazer, cor, versão).

## Pendências e ideias
- Seleção múltipla, copiar/colar, alinhamento automático e guias.
- Conexões com cotovelos (hoje são retas entre as bordas).
