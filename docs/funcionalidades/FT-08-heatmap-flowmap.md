# FT-08 · Heatmap e Flow Map

**Status:** implementado (legado) · **Requisitos:** RF-064, RF-065 · **Perfis:** todos

## Comportamento
- **Heatmap de tags**: subcamadas (eixo Y) × tags (eixo X); células índigo com nº de sistemas;
  escala "Densidade de sistemas"; painel "Inspetor de sobreposição" ao passar o mouse ou fixar.
- **Flow Map**: Sankey subcamadas → sistemas → tags; passar o mouse destaca o fluxo.
  Existe por camada e na visão global.

## Onde está no código
`components/GroupHeatmap.tsx`, `components/GroupSankeyChart.tsx`, `components/SankeyChart.tsx`.
