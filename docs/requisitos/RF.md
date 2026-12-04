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

## Mapa E2E navegável — FT-03, FT-04, FT-05

| Id | Requisito | P | St | Or | Teste |
|----|-----------|---|----|----|-------|
| RF-020 | A visão E2E é desenhada a partir de um modelo YAML (não de imagem), reproduzindo o layout do desenho de referência. | M | implementado | pedido | `test_repository_e2e_model_is_valid` |
| RF-021 | Zoom contínuo (roda do mouse, pinça, botões +/−, ajustar à tela) e arrastar para mover. | M | implementado | pedido | manual |
| RF-022 | Zoom semântico: longe mostra macro camadas sólidas; perto mostra componentes; mais perto mostra os sistemas dentro de cada componente. | M | implementado | pedido | manual |
| RF-023 | Seletor de nível independente do zoom: **Auto**, **0 Camadas**, **1 Componentes**, **2 Sistemas**. | M | implementado | pedido | manual |
| RF-024 | Clicar numa caixa leva a câmera até ela, destaca suas relações e esmaece o resto (modo foco). | M | implementado | pedido | manual |
| RF-025 | Trilha de navegação (E2E › camada › bloco › componente) com retorno a qualquer nível; Esc e "↑ Nível" sobem um nível. | M | implementado | v1 | manual |
| RF-026 | O mapa ocupa toda a largura da página inicial (sem painel lateral). A lista navegável fica em **Macro camadas**, na barra lateral: macro camada → blocos → componentes, com cobertura (cobertos/total) e número de sistemas; clicar leva o mapa até o elemento e a seleção no mapa abre o caminho na lista. | M | implementado | pedido | manual |
| RF-027 | Cada caixa tem link direto pela URL (`#id`) que abre o mapa já focado nela. | S | implementado | v1 | manual |
| RF-028 | Componentes ligam-se aos sistemas do cadastro pela chave `portal:` (título da categoria, sem diferenciar caixa, acentos e espaços). | M | implementado | v1 | `test_csv_exports` |
| RF-029 | Componente cuja chave `portal:` não existe no cadastro é sinalizado na validação do modelo (Editar → Mapa E2E) e aparece como lacuna (rosa) no mapa e na lista. | S | implementado | pedido | manual |
| RF-030 | Camadas de leitura (Cobertura, Obsolescência, Domínio) sobre o desenho. **Retiradas da interface a pedido em 03/12/2026** (a barra poluía o mapa); o motor mantém o suporte para uso futuro. | C | descontinuado | pedido | — |
| RF-031 | Editor do modelo no portal (Editar → Mapa E2E) com validação contra o cadastro antes de salvar. | M | implementado | v1 | `test_architecture_model_versions` |
| RF-032 | Cada gravação do modelo cria uma versão com autor, data e comentário; histórico consultável. | M | implementado | v1 | `test_architecture_model_versions` |
| RF-033 | Gravação do modelo detecta edição concorrente (versão base diferente → conflito). | M | implementado | v1 | `test_architecture_model_versions` |
| RF-034 | Leitura pode validar mudanças no modelo (Editar → Mapa E2E), mas não salvar. | M | implementado | v1 | `test_viewer_cannot_write` |
| RF-035 | Casos de uso desenhados como caminhos sobre o mapa. | C | planejado | v1 | — |
| RF-036 | A página inicial mostra o card do projeto no topo e, logo abaixo, o mapa E2E em modo **Auto**, em toda a largura. O código do modelo é editado em **Editar → Mapa E2E · código do modelo**, não sobre o mapa. | M | implementado | pedido | manual |

## Arquitetura como código e CSV — FT-06

| Id | Requisito | P | St | Or | Teste |
|----|-----------|---|----|----|-------|
| RF-040 | Exportar a arquitetura inteira como código: pacote YAML `acd/v1` com projeto, tags, camadas → componentes → sistemas, casos de uso e o modelo E2E. | M | implementado | pedido | `test_code_export_import_roundtrip` |
| RF-041 | Opção de exportar o pacote com as imagens embutidas. | S | implementado | v1 | manual |
| RF-042 | Importar um pacote YAML para montar qualquer arquitetura do zero; ids e tags podem ser omitidos ou referenciados por nome. | M | implementado | pedido | `test_import_code_from_scratch` |
| RF-043 | Pré-visualizar a importação (contagens) antes de confirmar; a importação substitui o cadastro numa única transação. | M | implementado | v1 | `test_import_code_from_scratch` |
| RF-044 | Exportação seguida de importação reproduz exatamente o mesmo cadastro. | M | implementado | v1 | `test_code_export_import_roundtrip` |
| RF-045 | Exportar CSV completo de todas as camadas: uma linha por sistema, incluindo camadas e componentes vazios, com ids e caixas do mapa ligadas. | M | implementado | pedido | `test_csv_exports` |
| RF-046 | As 10 primeiras colunas do CSV seguem o formato aceito por "Importar CSV" do editor. | M | implementado | v1 | `test_csv_exports` |
| RF-047 | Exportar CSV do mapa E2E (todas as caixas com caminho, tipo, posição e chaves, mais as relações). | S | implementado | v1 | `test_csv_exports` |
| RF-048 | Importação e exportação também pela linha de comando (`import-code`, `export-code`, `export-csv`). | S | implementado | v1 | `test_example_bundle_imports` |
| RF-049 | Carga completa pela planilha CSV do portal (10 colunas): substitui o cadastro, restaura acentos quebrados, descarta sistemas repetidos na mesma categoria, mantém os dados do projeto e mostra relatório (inclusive cobertura do mapa E2E) antes de confirmar. | M | implementado | pedido | `test_csvload.py` |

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

## v2 · Cadastro por planilha que desenha o mapa (planejado — ver docs/plano/PLANO-v2-cadastro-por-planilha.md)

| Id | Requisito | P | St | Or | Teste |
|----|-----------|---|----|----|-------|
| RF-100 | Manter apenas as tags Fixo, Móvel, Core e Transporte (renomeando Fixa e Transp.); excluir as demais e o tratamento especial de OBSOLETO. | M | planejado | pedido | — |
| RF-101 | O mapa não desenha relações entre camadas e blocos (setas e rótulos removidos). | M | planejado | pedido | — |
| RF-110 | A planilha CSV é o formato de cadastro: colunas identificadas pelo cabeçalho (inglês, com sinônimos em português), compatível com a planilha de 10 colunas. | M | planejado | pedido | — |
| RF-111 | Colunas de layout de camada: Group Zone, Group Style (`camada`, `externo`, `barra`), Group Row/Column/Width/Height (grade de 12 colunas), Group Columns; todas opcionais, com padrão automático. | M | planejado | pedido | — |
| RF-112 | Blocos dentro da camada (Block, Block Columns) e tamanho do componente (Category Width/Height). Identidade do componente: camada + bloco + nome. | M | planejado | pedido | — |
| RF-113 | O mapa E2E é desenhado a partir do cadastro (sem YAML): zonas, camadas, blocos, componentes e sistemas, com níveis 0/1/2 e Auto. | M | planejado | pedido | — |
| RF-114 | Exportação da planilha v2 com todas as colunas e ids; reimportar a exportação reproduz o mesmo cadastro e o mesmo desenho. | M | planejado | pedido | — |
| RF-115 | A prévia da importação avisa sobreposição de camadas e colunas desconhecidas. | S | planejado | pedido | — |
| RF-120 | Ficha do sistema: Purpose, Usage, Access URL, Access Instructions, Owner, Contact, Lifecycle Status (lista fixa), Documentation Links, Vendor, além de descrição e tags. | M | planejado | pedido | — |
| RF-121 | Clicar num sistema (no mapa ou na busca) abre a ficha num painel sobre o mapa, que fecha com Esc ou clique fora. | M | planejado | pedido | — |
| RF-122 | Editor/admin adiciona sistema a um componente pelo mapa; edita, move de componente e exclui pela ficha; a mudança grava no banco e aparece na planilha exportada. | M | planejado | pedido | — |
| RF-130 | Ação "Nova arquitetura" (admin): baixa o backup e limpa cadastro e configurações, com confirmação explícita. | M | planejado | pedido | — |
| RF-131 | Portal vazio orienta a primeira carga e oferece o modelo de planilha para baixar. | S | planejado | pedido | — |
