# ADR-002 · Modelo E2E em YAML próprio

**Status:** substituída por [ADR-007](./ADR-007-desenho-pela-planilha.md) em 04/12/2026 · **Data:** 03/12/2026

## Contexto
O E2E era uma imagem. O pedido é navegar com zoom das camadas aos sistemas e manter a arquitetura
como código. Avaliamos LikeC4, Structurizr e IcePanel.

## Decisão
YAML próprio (`architecture/e2e.arch.yaml`) com layout declarado em grid (`at`, `grid.cols`, `span`,
`rows`), relações com protocolo e ligação aos sistemas por `portal:`. Renderização SVG própria com
zoom semântico. Versões no banco.

## Motivos
- Reproduz fielmente o desenho existente (ferramentas com layout automático reorganizariam tudo).
- Liga ao cadastro do banco em tempo real (LikeC4 compila o modelo no build).
- Zoom contínuo entre níveis numa única tela, não troca de vistas.

## Consequências
- Mantemos o motor (`engine.ts`) e a validação em dois lugares (navegador e servidor).
- Os conceitos (elementos, relações, vistas) permitem gerar `.c4` (LikeC4) ou Structurizr no futuro.
