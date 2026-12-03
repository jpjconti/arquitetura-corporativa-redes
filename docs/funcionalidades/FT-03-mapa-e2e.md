# FT-03 · Mapa E2E navegável e níveis 0/1/2

**Status:** implementado · **Requisitos:** RF-020 a RF-029, RNF-020, RNF-031 · **Perfis:** todos

## Objetivo
Substituir a imagem estática do E2E por um mapa gerado a partir de código, que se explora com zoom,
do panorama das camadas até os sistemas de cada componente, sem trocar de tela.

## Comportamento
- Fica na visão "Arquitetura E2E", logo abaixo do cabeçalho do projeto. O diagrama antigo (imagem,
  Mermaid, construtor C4) continua disponível em "Diagrama legado", recolhido.
- **Níveis de detalhe** (botões no topo do card):
  - **Auto**: o nível acompanha o zoom.
  - **0 · Camadas**: macro camadas como blocos índigo sólidos, com nome e contagem.
  - **1 · Componentes**: camadas abertas (fundo tingido, borda tracejada) com os componentes em azul.
  - **2 · Sistemas**: componentes abertos mostrando os sistemas (chip com inicial colorida e nome).
- **Zoom**: roda do mouse (ao redor do cursor), pinça, duplo clique, botões − / % / + / ajustar.
- **Foco**: clique numa caixa → câmera voa até ela, relações ficam índigo forte, o resto esmaece.
  Em nível 0, o clique seleciona a camada inteira.
- **Trilha** no canto superior esquerdo; **Esc** ou "↑ Nível" sobem um nível; teclas + − 0.
- **Inspetor** (aba à direita): tipo, nome, descrição, contagens (componentes, sistemas, lacunas),
  filhos com barra de cobertura, sistemas com tags (OBSOLETO em rosa), relações com protocolo,
  trecho YAML da caixa.
- **Link direto**: a URL ganha `#id-da-caixa`; abrir esse endereço foca a caixa.
- **Ligação com o cadastro**: cada componente com `portal: TÍTULO DA CATEGORIA` mostra os sistemas
  dessa categoria. Sem correspondência → aviso "A categoria X não existe no cadastro".
- Atualizações no cadastro (novo sistema) aparecem no mapa sem recarregar.

## Onde está no código
| Camada | Arquivos |
|--------|----------|
| Frontend | `src/components/E2EMap.tsx` (casca, inspetor, níveis), `src/e2emap/engine.ts` (modelo, layout, SVG, câmera), `src/e2emap/e2emap.css`, `E2EArchitectureView.tsx` |
| Backend | `app/architecture.py` (validação, versões, semente), `app/routers/architecture.py` |
| API | `GET /api/architecture/e2e` |
| Modelo | `architecture/e2e.arch.yaml` (semente no primeiro boot) |

## Critérios de aceite
- [x] Em nível 0, só camadas sólidas; em 1, componentes; em 2, sistemas — independentemente do zoom.
- [x] Clicar em "Order Management" mostra o sistema "HPSD - SOM" no inspetor e no mapa.
- [x] `#order-management` na URL abre o mapa focado nessa caixa.
- [x] Funciona com pinça e controles de 44 px em 390 px de largura.

## Testes
`test_repository_e2e_model_is_valid`; telas conferidas em 390 px e 1440 px.

## Pendências e ideias
- Minimap no canto para orientação em zoom alto.
- Buscar dentro do mapa (hoje a busca é global no cabeçalho).
