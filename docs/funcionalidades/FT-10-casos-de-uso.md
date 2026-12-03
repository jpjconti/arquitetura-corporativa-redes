# FT-10 · Casos de uso

**Status:** implementado (legado) · **Requisitos:** RF-068, RF-035 (planejado) · **Perfis:** todos veem; editor edita

## Comportamento
- Menu lateral "Casos de uso" lista os casos; cada um tem título, descrição e diagrama Mermaid ou imagem.
- Editor cria, edita, reordena e remove.
- Exportados e importados no pacote de código (`useCases`).

## Onde está no código
`components/UseCaseViewer.tsx`, `App.tsx` (`viewMode === "usecases"`), `useLandscape.ts` (`addUseCase`, `moveUseCase`).
