# FT-07 · Visão por camadas

**Status:** implementado (legado) · **Requisitos:** RF-060, RF-062, RF-063 · **Perfis:** todos

## Objetivo
Consultar cada macro camada com seus componentes e sistemas em formato de lista ou cards.

## Comportamento
- Menu lateral "Macro camadas" lista as 12 camadas; clicar filtra a visão; "Todas" limpa o filtro.
- Card da camada com título, descrição e abas **Componentes · Heatmap · Flow Map · C4 Model**.
- Em Componentes: alternância **Lista / Cards**; cada componente mostra seus sistemas com o
  quadrado da inicial colorida e a matriz de tags (pontos índigo nas colunas Fixa, Móvel, Transp.,
  Core, Infra, Plataf., Obsoleto, Inception, Previsto, PJ em execução).
- "Expandir todas" abre todas as camadas. "Exportar" gera PNG/SVG/PDF do card.

## Onde está no código
`App.tsx` (`viewMode === "landscape"`, `groupViewModes`, `componentSubViewMode`), `components/GroupComponents.tsx`.
