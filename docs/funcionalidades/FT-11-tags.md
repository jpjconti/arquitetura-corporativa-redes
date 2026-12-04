# FT-11 · Classificações (tags) e relatório por tag

**Status:** implementado (legado) · **Requisitos:** RF-069 · **Perfis:** todos veem; editor edita

## Comportamento
- Tags com nome e cor. Na arquitetura atual: **Fixo, Móvel, Core e Transporte** (RF-100; as demais foram excluídas em 04/12/2026).
- Menu "Classificações (tags)" abre o relatório da tag com os sistemas classificados; exportável em PNG/PDF.
- Remover uma tag a retira de todos os sistemas.
- Nenhuma tag tem tratamento especial no código (o antigo destaque de OBSOLETO saiu na v2). Situação
  do sistema (em uso, previsto, a descontinuar…) fica no campo Ciclo de vida da ficha (FT-17).

## Onde está no código
`App.tsx` (`viewMode === "tag"`), `useLandscape.ts` (`addTag`, `deleteTag`), tabela `tags`/`tool_tags`.
