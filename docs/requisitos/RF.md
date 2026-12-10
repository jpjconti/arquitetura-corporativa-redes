# Requisitos funcionais

Legenda: **P** prioridade (M/S/C/W) · **St** status · **Or** origem (legado, v1, pedido).

## Acesso e usuários — FT-01, FT-02

| Id | Requisito | P | St | Or | Teste |
|----|-----------|---|----|----|-------|
| RF-001 | Todo o portal exige login: sem sessão válida, só a tela de acesso é exibida e nenhuma rota de dados responde. | M | implementado | pedido | `test_everything_requires_login` |
| RF-002 | Login por usuário e senha, sem diferenciar maiúsculas no usuário; sessão por cookie HttpOnly com validade configurável (padrão 12 h). | M | implementado | v1 | `test_login_logout_and_me` |
| RF-003 | Sair encerra a sessão no servidor e volta à tela de login. | M | implementado | v1 | `test_login_logout_and_me` |
| RF-004 | Perfis: **leitura** (consulta e exporta), **editor** (altera cadastro e modelo E2E), **admin** (editor + usuários). | M | implementado | v1 | `test_viewer_cannot_write`, `test_users_list_forbidden_for_editor` |
| RF-005 | Bloquear login após 5 tentativas erradas por usuário e IP durante 15 minutos (configurável). | M | implementado | v1 | `test_login_throttle` |
| RF-006 | Usuário de leitura pode entrar com outra conta (perfil de edição) sem sair do portal. | S | implementado | legado | manual |
| RF-007 | Admin cria usuários, altera perfil, redefine senha e desativa/reativa contas; desativar ou trocar senha encerra as sessões da conta. | M | implementado | v1 | `test_user_admin` |
| RF-008 | Admin não pode remover o próprio perfil de administrador nem se desativar. | M | implementado | v1 | `test_user_admin` |
| RF-009 | Senhas com no mínimo 10 caracteres, guardadas com Argon2. | M | implementado | v1 | `test_user_admin` |
| RF-010 | Primeiro administrador criado a partir de `ADMIN_USERNAME`/`ADMIN_PASSWORD` quando o banco não tem usuários; alternativa por CLI. | M | implementado | v1 | manual |
| RF-011 | Usuário troca a própria senha informando a atual. | S | parcial (API pronta, falta tela) | v1 | — |

## Mapa navegável — FT-03, FT-04, FT-05 (FT-05 descontinuada)

| Id | Requisito | P | St | Or | Teste |
|----|-----------|---|----|----|-------|
| RF-020 | O mapa é desenhado a partir do cadastro (ver RF-113). *Até a v1.1: a partir de um modelo YAML.* | M | implementado | pedido | `test_repository_e2e_model_is_valid` |
| RF-021 | Zoom contínuo (roda do mouse, pinça, botões +/−, ajustar à tela) e arrastar para mover. | M | implementado | pedido | manual |
| RF-022 | Zoom semântico: longe mostra macro camadas sólidas; perto mostra componentes; mais perto mostra os sistemas dentro de cada componente. | M | implementado | pedido | manual |
| RF-023 | Seletor de nível independente do zoom: **Auto**, **0 Camadas**, **1 Componentes**, **2 Sistemas**. | M | implementado | pedido | manual |
| RF-024 | Clicar numa caixa leva a câmera até ela e esmaece o resto (modo foco). | M | implementado | pedido | manual |
| RF-025 | Trilha de navegação (E2E › camada › bloco › componente) com retorno a qualquer nível; Esc e "↑ Nível" sobem um nível. | M | implementado | v1 | manual |
| RF-026 | O mapa ocupa toda a largura da página inicial (sem painel lateral). A lista navegável fica em **Macro camadas**, na barra lateral: macro camada → blocos → componentes, com cobertura (cobertos/total) e número de sistemas; clicar leva o mapa até o elemento e a seleção no mapa abre o caminho na lista. | M | implementado | pedido | manual |
| RF-027 | Cada caixa tem link direto pela URL (`#id`) que abre o mapa já focado nela. | S | implementado | v1 | manual |
| RF-028 | *v1: componentes ligados aos sistemas pela chave `portal:`.* Substituído por RF-113: cada componente do cadastro é uma caixa e mostra os próprios sistemas. | M | descontinuado | v1 | — |
| RF-029 | *v1: sinalizar chave `portal:` sem categoria.* Sem objeto na v2 (não há chave `portal:`). | S | descontinuado | pedido | — |
| RF-030 | Camadas de leitura (Cobertura, Obsolescência, Domínio) sobre o desenho. **Retiradas da interface a pedido em 03/12/2026** (a barra poluía o mapa); o motor mantém o suporte para uso futuro. | C | descontinuado | pedido | — |
| RF-031 | *v1 (modelo YAML):* Editor do modelo no portal (Editar → Mapa E2E) com validação contra o cadastro antes de salvar. Descontinuado com o modelo YAML (ADR-007). | M | descontinuado | v1 | — |
| RF-032 | *v1 (modelo YAML):* Cada gravação do modelo cria uma versão com autor, data e comentário; histórico consultável. Descontinuado com o modelo YAML (ADR-007). | M | descontinuado | v1 | — |
| RF-033 | *v1 (modelo YAML):* Gravação do modelo detecta edição concorrente (versão base diferente → conflito). Descontinuado com o modelo YAML (ADR-007). | M | descontinuado | v1 | — |
| RF-034 | *v1 (modelo YAML):* Leitura pode validar mudanças no modelo (Editar → Mapa E2E), mas não salvar. Descontinuado com o modelo YAML (ADR-007). | M | descontinuado | v1 | — |
| RF-035 | Casos de uso desenhados como caminhos sobre o mapa. | C | planejado | v1 | — |
| RF-036 | A página inicial mostra o card do projeto no topo e, logo abaixo, o mapa em modo **Auto**, em toda a largura. | M | implementado | pedido | manual |

## Planilha (formato de cadastro) — FT-06

| Id | Requisito | P | St | Or | Teste |
|----|-----------|---|----|----|-------|
| RF-040 | *v1:* Exportar a arquitetura inteira como código: pacote YAML `acd/v1` com projeto, tags, camadas → componentes → sistemas, casos de uso e o modelo E2E. Descontinuado: pacote YAML removido (D3); a planilha cobre (RF-110 a RF-115). | M | descontinuado | pedido | — |
| RF-041 | *v1:* Opção de exportar o pacote com as imagens embutidas. Descontinuado: pacote YAML removido (D3); a planilha cobre (RF-110 a RF-115). | S | descontinuado | v1 | — |
| RF-042 | *v1:* Importar um pacote YAML para montar qualquer arquitetura do zero; ids e tags podem ser omitidos ou referenciados por nome. Descontinuado: pacote YAML removido (D3); a planilha cobre (RF-110 a RF-115). | M | descontinuado | pedido | — |
| RF-043 | Pré-visualizar a importação da planilha (contagens e relatório) antes de confirmar; a importação substitui o cadastro numa única transação. | M | implementado | v1 | `test_import_preview_and_full_replacement_keep_project_and_tag_colors` |
| RF-044 | *v1:* Exportação seguida de importação reproduz exatamente o mesmo cadastro. Descontinuado: pacote YAML removido (D3); a planilha cobre (RF-110 a RF-115). | M | descontinuado | v1 | — |
| RF-045 | Exportar a planilha completa: uma linha por sistema, incluindo camadas e componentes vazios, com ids, layout e ficha. | M | implementado | pedido | `test_import_preview_and_full_replacement_keep_project_and_tag_colors` |
| RF-046 | A planilha antiga de 10 colunas continua importável (colunas reconhecidas pelo cabeçalho). | M | implementado | v1 | `test_legacy_ten_column_sheet_still_imports` |
| RF-047 | *v1:* Exportar CSV do mapa E2E (todas as caixas com caminho, tipo, posição e chaves, mais as relações). Descontinuado: pacote YAML removido (D3); a planilha cobre (RF-110 a RF-115). | S | descontinuado | v1 | — |
| RF-048 | *v1:* Importação e exportação também pela linha de comando (`import-code`, `export-code`, `export-csv`). Descontinuado: pacote YAML removido (D3); a planilha cobre (RF-110 a RF-115). | S | descontinuado | v1 | — |
| RF-049 | Carga completa pela planilha: substitui o cadastro, restaura acentos quebrados, descarta sistemas repetidos no mesmo componente, mantém dados do projeto, casos de uso e cores das tags e mostra relatório antes de confirmar. | M | implementado | pedido | `test_sheet.py` |

## Cadastro e visões por camada — FT-07 a FT-14

| Id | Requisito | P | St | Or | Teste |
|----|-----------|---|----|----|-------|
| RF-060 | Cadastro hierárquico de macro camadas, componentes e sistemas, com descrição, tamanho e ordem. | M | implementado | legado | `test_landscape_roundtrip` |
| RF-061 | Editor (perfil editor/admin) cria, edita, reordena e remove camadas, componentes, sistemas e tags; remover uma camada remove seus componentes e sistemas. | M | implementado | legado | `test_landscape_roundtrip` |
| RF-062 | Visão por camadas com componentes em lista ou cards, expandir/recolher todas e filtro por macro camada. | M | implementado | legado | manual |
| RF-063 | Matriz de sistemas × tags por componente (pontos indicando cada tag). | M | implementado | legado | manual |
| RF-064 | Heatmap de tags por camada com painel de sobreposição. | S | implementado | legado | manual |
| RF-065 | Flow Map (Sankey) subcamadas → sistemas → tags, por camada e global. | S | implementado | legado | manual |
| RF-066 | C4 Model por camada: imagem ou Mermaid cadastrados. | S | implementado | legado | manual |
| RF-067 | Construtor C4 (blocos, conexões, hierarquia sistema → container → componente) para o diagrama E2E legado. | C | implementado | legado | manual |
| RF-068 | Casos de uso com descrição, diagrama Mermaid ou imagem, reordenáveis. | M | implementado | legado | `test_landscape_roundtrip` |
| RF-069 | Classificações (tags) com cor e relatório por tag listando os sistemas classificados. | M | implementado | legado | manual |
| RF-070 | Busca global por sistema ou funcionalidade. | M | implementado | legado | manual |
| RF-071 | Importar/exportar CSV e JSON do cadastro pelo editor. | S | implementado | legado | manual |
| RF-072 | Exportar telas e diagramas como PNG, SVG ou PDF. | S | implementado | legado | manual |
| RF-073 | Configurações do projeto: nome, descrição, versão, data, status interno, cor do tema, imagem/Mermaid do E2E legado e endpoint RAG externo. | M | implementado | legado | `test_landscape_roundtrip` |
| RF-074 | Documentação embutida (conceito cross-arquitetura, visão macro, manual dos visualizadores). | S | implementado | legado | manual |

## Persistência e integridade — FT-15

| Id | Requisito | P | St | Or | Teste |
|----|-----------|---|----|----|-------|
| RF-080 | Alterações gravadas automaticamente 1 s após a última edição, só para editor/admin. | M | implementado | legado | manual |
| RF-081 | Gravação com controle de revisão: se outra pessoa salvou antes, a gravação é recusada e o usuário é avisado. | M | implementado | v1 | `test_conflict_detection` |
| RF-082 | Se o servidor estiver indisponível, as alterações ficam guardadas no navegador e são reenviadas depois. | S | implementado | legado | manual |
| RF-083 | Imagens e o JSON do construtor C4 são guardados à parte e carregados sob demanda (`ref:<id>`). | M | implementado | legado | `test_landscape_roundtrip` |
| RF-084 | Itens órfãos (componente sem camada, sistema sem componente, tag inexistente) são descartados na gravação e informados na resposta. | M | implementado | v1 | `test_landscape_roundtrip` |
| RF-085 | Registro de auditoria de login, gravações, importações, mudanças de usuário e do modelo. | S | implementado | v1 | manual |
| RF-086 | Migração do Firestore antigo direto para o Postgres (`import-firestore`) e a partir de JSON exportado (`import-json`). | M | implementado | v1 | `test_firestore_value_decoder` |
| RF-087 | Listar textos com acentos corrompidos herdados da importação antiga (`check-encoding`). | S | implementado | v1 | manual |

## IA — FT-16

| Id | Requisito | P | St | Or | Teste |
|----|-----------|---|----|----|-------|
| RF-090 | Assistente RAG responde sobre a arquitetura usando o cadastro do banco como contexto. | S | implementado | legado | `test_rag_local_mode` |
| RF-091 | Sem chave de IA configurada, o assistente responde em modo local mostrando o contexto encontrado. | S | implementado | legado | `test_rag_local_mode` |
| RF-092 | Geração de descrição, site e ícone de um sistema por IA (editor/admin). | C | implementado | legado | manual |

## v2 · Cadastro por planilha que desenha o mapa — FT-03, FT-06, FT-17, FT-18 (ver docs/plano/PLANO-v2-cadastro-por-planilha.md)

| Id | Requisito | P | St | Or | Teste |
|----|-----------|---|----|----|-------|
| RF-100 | Manter apenas as tags Fixo, Móvel, Core e Transporte (renomeando Fixa e Transp.); excluir as demais e o tratamento especial de OBSOLETO. Aplicado na planilha v2 de produção. | M | implementado | pedido | revisão da planilha v2 de produção |
| RF-101 | O mapa não desenha relações entre camadas e blocos (setas e rótulos removidos). *Desde a v2.2, conexões são desenhadas pelo admin no Modo desenho (RF-152); o mapa não gera relações sozinho.* | M | implementado | pedido | manual |
| RF-110 | A planilha CSV é o formato de cadastro: colunas identificadas pelo cabeçalho (inglês, com sinônimos em português), compatível com a planilha de 10 colunas. | M | implementado | pedido | `test_portuguese_headers_any_order_layout_and_details` |
| RF-111 | Colunas de layout de camada: Group Zone, Group Style (`camada`, `externo`, `barra`), Group Row/Column/Width/Height (grade de **24 colunas**, linhas de 40 px), Group Columns; todas opcionais, com padrão automático. | M | implementado | pedido | `test_portuguese_headers_any_order_layout_and_details` |
| RF-112 | Blocos dentro da camada (Block, Block Columns) e tamanho do componente (Category Width/Height). Identidade do componente: camada + bloco + nome. | M | implementado | pedido | `test_same_component_name_in_different_blocks_is_two_boxes` |
| RF-113 | O mapa E2E é desenhado a partir do cadastro (sem YAML): zonas, camadas, blocos, componentes e sistemas, com níveis 0/1/2 e Auto. | M | implementado | pedido | manual (capturas 390/1440 px) |
| RF-114 | Exportação da planilha v2 com todas as colunas e ids; reimportar a exportação reproduz o mesmo cadastro e o mesmo desenho. | M | implementado | pedido | `test_example_export_roundtrip_is_identical` |
| RF-115 | A prévia da importação avisa sobreposição de camadas e colunas desconhecidas. | S | implementado | pedido | `test_overlapping_layers_warn` |
| RF-120 | Ficha do sistema: Purpose, Usage, Access URL, Access Instructions, Owner, Contact, Lifecycle Status (lista fixa), Documentation Links, Vendor, além de descrição e tags. | M | implementado | pedido | `test_landscape_put_normalizes_style_and_lifecycle` |
| RF-121 | Clicar num sistema (no mapa ou na busca) abre a ficha num painel sobre o mapa, que fecha com Esc ou clique fora. | M | implementado | pedido | manual |
| RF-122 | Editor/admin adiciona sistema a um componente pelo mapa; edita, move de componente e exclui pela ficha; a mudança grava no banco e aparece na planilha exportada. | M | implementado | pedido | manual (criar pelo mapa → planilha exportada) |
| RF-130 | Ação "Nova arquitetura" (admin): baixa o backup e limpa cadastro e configurações, com confirmação explícita. | M | implementado | pedido | `test_backup_and_reset_new_architecture` |
| RF-140 | Desenho exato: a planilha pode trazer linhas de mapa com posição, grade e componentes de cada caixa; o mapa reproduz o desenho sem recalcular, mover, dividir ou agrupar caixas. Uma caixa pode mostrar vários componentes, de qualquer camada. | M | implementado | pedido (04/12) | `test_exact_map_rows_keep_drawing_and_link_components_across_layers`, `test_exact_map_roundtrip_and_persistence` |
| RF-150 | Modo desenho no próprio mapa, só administrador: ferramentas para desenhar camadas, módulos, blocos, molduras, textos, formas e conexões; mover e redimensionar; editar nomes, descrições e cores. | M | implementado | pedido (04/12) | `test_only_admin_changes_drawing_and_versions_restore` + manual (Playwright) |
| RF-151 | Camada desenhada cria a camada no cadastro; módulo desenhado dentro de uma camada cria o componente nela; sistemas são adicionados pelo painel do módulo (ficha do sistema). | M | implementado | pedido (04/12) | manual (Playwright: camada + módulos gravados) |
| RF-152 | Conexões entre caixas com rótulo, cor, tracejado e pontas; sempre visíveis no mapa. | M | implementado | pedido (04/12) | `test_design_rows_text_shape_links_and_style` |
| RF-153 | Textos livres, formas (retângulo, elipse, linha, seta) e cores por caixa (fundo, borda, texto). | S | implementado | pedido (04/12) | `test_design_rows_text_shape_links_and_style` |
| RF-154 | Desfazer/refazer (Ctrl+Z / Ctrl+Shift+Z), excluir só do desenho ou também do cadastro (com confirmação), atalhos de teclado. | M | implementado | pedido (04/12) | manual (Playwright: mover e desfazer) |
| RF-155 | Versões do desenho: automática ao abrir o Modo desenho, manual com descrição, restauração sem alterar o cadastro. | M | implementado | pedido (04/12) | `test_only_admin_changes_drawing_and_versions_restore` |
| RF-157 | Modo desenho: tamanho da fonte por elemento (título/nome; sistemas do módulo) e seleção múltipla (Shift/Ctrl + clique, Shift + arrastar, Ctrl+A, "todas as camadas/módulos…") para mudar fonte e cores de vários de uma vez, mover juntos e remover. | M | implementado | pedido (04/12) | `test_only_admin_changes_drawing_and_versions_restore` + manual (Playwright) |
| RF-158 | Modo desenho edita os três níveis do mapa: seletor 0 · Camadas, 1 · Componentes, 2 · Sistemas; no nível 0, fundo, borda, cor e tamanho do título próprios (`ovFill`, `ovStroke`, `ovColor`, `ovSize`); no nível 2, fundo, texto e fonte das etiquetas de sistema (`sysFill`, `sysColor`, `sysSize`). | M | implementado | pedido (07/12) | `test_level_styles_round_trip` + manual (navegador) |
| RF-156 | Tudo que o Modo desenho faz é exportado e importado pela planilha (colunas Map Layer, Map From, Map To, Map Style). | M | implementado | pedido (04/12) | `test_design_rows_text_shape_links_and_style` |
| RF-160 | O portal abre em qualquer navegador moderno (Chrome, Safari, Edge, Firefox) logo após um novo deploy, sem limpar cache. | M | implementado | incidente (04/12) | `test_index_html_etag_follows_content` |
| RF-161 | Tamanho de fonte único por tipo de texto no mapa (títulos de camada, nomes de módulo, nomes de sistema). | M | implementado | pedido (04/12) | manual (capturas níveis 0/1/2) |
| RF-162 | Menu à esquerda sem o grupo das camadas (Macro camadas); ficam Arquitetura, Documentação, Casos de uso e Tags. | M | implementado | pedido (04/12) | manual (390/768/1280/2560 px) |
| RF-164 | Ao entrar no portal, o mapa abre maximizado (ocupa a altura que sobra na tela, desenho inteiro enquadrado) e no nível 0; dados do projeto no cabeçalho do mapa; botão de tela cheia. | M | implementado | pedido (07/12) | manual (1440, 768 e 390 px) |
| RF-165 | Botão **Visão geral** no mapa: centraliza o desenho, limpa a seleção e volta ao nível 0 (tecla 0). | M | implementado | pedido (07/12) | manual (navegador) |
| RF-166 | Mapa com hierarquia visual nítida e legível (v2.8): títulos do nível 0 grandes, módulos e sistemas no maior tamanho que cabe, nada sobreposto, alto contraste. | M | implementado | pedido (07/12) | manual (capturas níveis 0/1/2) |
| RF-167 | Barramento e domínios externos no mesmo tom das demais camadas (sem cor sólida de destaque) em todos os níveis. | M | implementado | pedido (07/12) | manual (capturas) |
| RF-168 | Nível 0: a descrição da camada aparece na caixa (até 3 linhas); quantidade de componentes e sistemas vai para a dica ao passar o mouse. Sem descrição, a caixa mostra a contagem. | M | implementado | pedido (07/12) | manual (capturas) |
| RF-169 | Títulos de camada, bloco e moldura nunca passam por cima das caixas: o tamanho (inclusive o escolhido no Modo desenho) é limitado ao espaço livre acima do primeiro filho. | M | implementado | pedido (07/12) | manual (capturas) |
| RF-170 | Modo desenho: copiar, recortar, colar (também entre sessões) e duplicar, com filhos e conexões internas. | M | implementado | pedido (07/12) | manual (navegador) |
| RF-171 | Modo desenho: alinhar (6 modos), distribuir, mesma largura/altura e guias inteligentes ao arrastar (desliga com Alt ou no ímã). | M | implementado | pedido (07/12) | manual (navegador) |
| RF-172 | Conexões retas ou em cotovelo (ortogonais), no mapa e no editor (`route=orth`). | S | implementado | pedido (07/12) | `test_level_styles_round_trip` |
| RF-173 | Modo desenho: atalhos de ferramenta (V, 1–4, T, R, O, L, A, C), espaço/botão do meio para navegar, duplo clique edita o nome no lugar, F2, menu do botão direito. | M | implementado | pedido (07/12) | manual (navegador) |
| RF-174 | Modo desenho: travar elementos (`locked`), painel Estrutura (árvore com busca). *Minimapa removido na v2.9.2, a pedido do time.* | S | implementado | pedido (07/12) | manual (navegador) |
| RF-175 | Modo desenho: exportar draw.io (.drawio, com camadas, módulos e sistemas e volta sem perdas), SVG e PNG do nível na tela e JSON do desenho; importar arquivos do draw.io (inclusive compactados) e JSON, adicionando ou substituindo o desenho, sem criar cadastro. | M | implementado | pedido (07/12) | manual (ida e volta: 159 elementos, 0 diferenças) |
| RF-176 | Modo desenho com nível Auto: o zoom troca o nível (camadas → componentes → sistemas), como no mapa; "Entrar"/Shift+2 aproxima até o elemento. | M | implementado | pedido (07/12) | manual (navegador) |
| RF-178 | Salvamento automático sem conflito consigo mesmo: uma gravação por vez por aba, repetição automática de falhas passageiras; conflito real pausa o salvamento e oferece usar a versão do servidor ou manter a própria. | M | implementado | incidente (10/12) | `test_retry_after_lost_response_is_not_a_conflict` + manual (Playwright) |
| RF-179 | Modo desenho: abre com o desenho centralizado e inteiro na tela, painel da direita recolhível e tela estável (fonte e nível parados) durante os ajustes. | M | implementado | pedido (10/12) | manual (Playwright) |
| RF-180 | Modo desenho: com vários selecionados, definir a mesma largura e/ou altura para todos os do mesmo tipo, pelo painel ou puxando a alça de um deles; travados não mudam. Shift + arrastar seleciona por área também sobre uma camada. | M | implementado | pedido (10/12) | manual (Playwright) |
| RF-163 | Portal utilizável de 360 px a 2560 px: sem rolagem lateral, mapa ocupando a tela, cabeçalho do projeto compacto. | M | implementado | pedido (04/12) | manual (Playwright, 4 tamanhos) |
| RF-131 | Portal vazio orienta a primeira carga e oferece o modelo de planilha para baixar. | S | implementado | pedido | `test_import_rejects_non_sheet_and_template_is_valid` + manual |
