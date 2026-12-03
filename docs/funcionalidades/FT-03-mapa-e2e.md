# FT-03 · Mapa E2E navegável e níveis 0/1/2

**Status:** implementado · **Requisitos:** RF-020 a RF-030, RF-036, RNF-020, RNF-031 · **Perfis:** todos

## Objetivo
Substituir a imagem estática do E2E por um mapa gerado a partir de código, que se explora com zoom,
do panorama das camadas até os sistemas de cada componente, sem trocar de tela.

## Comportamento
- Fica na página inicial ("Arquitetura E2E"), logo abaixo do card do projeto, em modo **Auto** e
  ocupando toda a largura. Só há o seletor de nível (sem barra de camadas de leitura); o diagrama antigo (imagem,
  Mermaid, construtor C4) continua em "Diagrama legado", recolhido.
- **Níveis de detalhe** (botões no topo do card):
  - **Auto**: o nível acompanha o zoom.
  - **0 · Camadas**: macro camadas como blocos índigo sólidos, com nome e contagem.
  - **1 · Componentes**: camadas abertas (fundo tingido, borda tracejada) com os componentes em azul.
  - **2 · Sistemas**: componentes abertos mostrando os sistemas (chip com inicial colorida e nome).
- **Zoom**: roda do mouse (ao redor do cursor), pinça, duplo clique, botões − / % / + / ajustar.
- **Foco**: clique numa caixa → câmera voa até ela, relações ficam índigo forte, o resto esmaece.
  Em nível 0, o clique seleciona a camada inteira.
- **Trilha** no canto superior esquerdo; **Esc** ou "↑ Nível" sobem um nível; teclas + − 0.
- **Sem painel lateral sobre o mapa.** A navegação por lista fica na barra lateral, seção
  **Macro camadas**: macro camada → blocos → componentes, com cobertura (`cobertos/total`) e número de
  sistemas (0 em rosa = lacuna). Clicar num item leva o mapa até ele e expande o item; clicar no mapa
  abre o caminho correspondente na lista. Fora da página inicial, a seção volta a listar os grupos do
  cadastro.
- O código do modelo não fica aqui: ver FT-05 (Editar → Mapa E2E).
- **Link direto**: a URL ganha `#id-da-caixa`; abrir esse endereço foca a caixa.
- **Ligação com o cadastro**: cada componente com `portal: TÍTULO DA CATEGORIA` mostra os sistemas
  dessa categoria. Sem correspondência → aviso "A categoria X não existe no cadastro".
- Atualizações no cadastro (novo sistema) aparecem no mapa sem recarregar.

## Onde está no código
| Camada | Arquivos |
|--------|----------|
| Frontend | `src/components/E2EMap.tsx` (casca, níveis), `src/components/E2ELayerTree.tsx` (lista em Macro camadas), `src/e2emap/bridge.ts` (mapa ↔ barra lateral), `src/e2emap/engine.ts` (modelo, layout, SVG, câmera), `src/e2emap/e2emap.css`, `E2EArchitectureView.tsx` |
| Backend | `app/architecture.py` (validação, versões, semente), `app/routers/architecture.py` |
| API | `GET /api/architecture/e2e` |
| Modelo | `architecture/e2e.arch.yaml` (semente no primeiro boot) |

## Critérios de aceite
- [x] Em nível 0, só camadas sólidas; em 1, componentes; em 2, sistemas — independentemente do zoom.
- [x] Clicar em "Order Management" em Macro camadas leva o mapa até a caixa, que mostra o sistema "HPSD - SOM".
- [x] A página inicial mostra o card do projeto e, abaixo, o mapa em modo Auto, sem painel à direita.
- [x] Paleta e escala tipográfica do design system (seção 5): sem blocos saturados; títulos do mesmo tipo com o mesmo tamanho.
- [x] `#order-management` na URL abre o mapa focado nessa caixa.
- [x] Funciona com pinça e controles de 44 px em 390 px de largura.

## Testes
`test_repository_e2e_model_is_valid`; telas conferidas em 390 px e 1440 px.

## Pendências e ideias
- Minimap no canto para orientação em zoom alto.
- Buscar dentro do mapa (hoje a busca é global no cabeçalho).
