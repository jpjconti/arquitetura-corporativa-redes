# FT-03 · Mapa navegável desenhado pela planilha

**Status:** implementado (v2) · **Requisitos:** RF-020 a RF-027, RF-036, RF-101, RF-111 a RF-113, RF-164 a RF-169, RNF-020, RNF-031, RNF-061 · **Perfis:** todos

## Objetivo
Explorar a arquitetura com zoom, do panorama das camadas até os sistemas de cada componente, num
desenho que nasce do cadastro (a planilha) e serve para qualquer arquitetura.

## Comportamento
- Fica na página inicial, logo abaixo do card do projeto, em modo **Auto** e em toda a largura.
- **O desenho vem do cadastro** (ADR-007): cada camada (Group) é um retângulo numa grade de **24
  colunas** com linhas de **40 px**, na posição das colunas Group Row/Column/Width/Height; sem
  posição, as camadas se empilham automaticamente. Camadas com a mesma **Group Zone** ganham uma
  moldura tracejada com o nome. Dentro da camada, **blocos** (coluna Block) e componentes ocupam
  uma grade interna (Group Columns, Block Columns, Category Width/Height). **Cada componente é uma
  caixa** e mostra os próprios sistemas.
- **Estilos de camada** (Group Style): `camada` (padrão), `externo` (cartão escuro no nível 0, caixas
  cinza no detalhe — domínios externos, parceiros) e `barra` (faixa estreita com o título girado,
  componentes empilhados — barramentos, camadas transversais).
- **Níveis**: Auto (segue o zoom), 0 Camadas, 1 Componentes, 2 Sistemas. No nível 2, todo componente
  tem título no canto; sem sistemas → "Nenhum sistema cadastrado"; muitos para o zoom → "N sistemas ·
  aproxime para ver".
- **Sem relações** (setas) entre camadas e blocos (RF-101); voltam, se necessário, como planilha
  separada.
- **Entrada** (v2.8, RF-164): o mapa ocupa a altura que sobra na tela, com o desenho inteiro
  enquadrado e no nível 0; nome, ambiente, versão, data e status do projeto ficam no cabeçalho do mapa.
  Botão de **tela cheia**. Com o desenho inteiro na tela, o modo Auto sempre mostra o nível 0.
- **Nível 0** (v2.9, RF-167/RF-168): todas as caixas no mesmo tom (barramento e domínios externos
  inclusive); cada camada mostra a **descrição**; a contagem de componentes e sistemas fica na dica.
- **Visão geral** (v2.8, RF-165): botão (ícone de casa) que centraliza o desenho, limpa a seleção e volta
  ao nível 0; tecla **0** faz o mesmo. No celular, é o botão destacado no canto inferior direito.
- **Zoom**: roda do mouse, pinça, duplo clique, botões − / % / + / ajustar. **Foco**: clique numa caixa
  leva a câmera até ela e esmaece o resto. **Trilha**, Esc e "↑ Nível" sobem um nível.
- **Clique num sistema** (nível 2) abre a ficha do sistema (FT-17). Com um componente selecionado,
  editor/admin veem **Adicionar sistema em …** no canto do mapa.
- ~~Macro camadas (grupo do menu à esquerda)~~ retirado na v2.3 a pedido do time;
  clicar leva o mapa até o item.
- **Link direto**: `#id` na URL (id da camada ou do componente) abre o mapa focado.
- **Portal vazio**: o mapa explica como fazer a primeira carga (FT-18).

### Desenho exato (v2.1, RF-140)

Se a planilha traz linhas de mapa, o mapa usa exatamente esse desenho: posições no canvas, grades,
blocos, espaços vazios e caixas que mostram um ou vários componentes de qualquer camada. É o modo da
arquitetura Cross Domain, que reproduz o mapa original sem nenhuma mudança de distribuição. Sem
linhas de mapa, vale o desenho automático descrito acima. Detalhes em `docs/05-arquitetura-como-codigo.md` (3a).

### Toque (v2.3)
Celular e tablet: pinça e toque duplo dão zoom; toque simples destaca a caixa sem mover a vista; toque
num sistema (nível 2) abre a ficha. No Auto, a troca de nível depende do tamanho do texto na tela, não
do zoom relativo — por isso no celular é preciso aproximar mais antes de ver os módulos.

## Onde está no código
| Camada | Arquivos |
|--------|----------|
| Frontend | `src/e2emap/engine.ts` (`buildModel`: cadastro → caixas; layout; SVG; câmera), `src/e2emap/e2emap.css`, `src/components/E2EMap.tsx`, `src/components/E2ELayerTree.tsx`, `src/e2emap/bridge.ts`, `E2EArchitectureView.tsx` |
| Dados | colunas de layout em `groups` e `categories` (migração `0002`) |

## Critérios de aceite
- [x] A planilha v2 de produção reproduz o desenho antigo (External Domains, Cross Domain, barramento, domínios autônomos).
- [x] O exemplo de varejo (`examples/arquitetura-exemplo.csv`) desenha zonas, camada externa, barra e blocos sem ajuste manual.
- [x] Mesmo nome de componente em blocos diferentes vira caixas diferentes (ex.: EMS em cada domínio).
- [x] Nenhuma seta é desenhada.
- [x] Funciona com pinça e controles de 44 px em 390 px.

## Testes
`test_same_component_name_in_different_blocks_is_two_boxes`, `test_overlapping_layers_warn`; telas em 390 e 1440 px.

## Pendências e ideias
- Editar o layout (posição e tamanho das camadas) arrastando no próprio mapa.
- Planilha opcional de relações (De, Para, Protocolo).
