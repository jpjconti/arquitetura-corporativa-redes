# FT-11 · Classificações (tags) e relatório por tag

**Status:** implementado (legado) · **Requisitos:** RF-069 · **Perfis:** todos veem; editor edita

## Comportamento
- Tags com nome e cor (ex.: Fixa, Móvel, Transp., Core, Infra, Plataf., OBSOLETO, Inception, Previsto, PJ em execução).
- Menu "Classificações (tags)" abre o relatório da tag com os sistemas classificados; exportável em PNG/PDF.
- Remover uma tag a retira de todos os sistemas.
- A tag OBSOLETO alimenta a camada de leitura Obsolescência do mapa (FT-04).

## Onde está no código
`App.tsx` (`viewMode === "tag"`), `useLandscape.ts` (`addTag`, `deleteTag`), tabela `tags`/`tool_tags`.
