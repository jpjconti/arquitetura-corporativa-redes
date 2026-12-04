# FT-04 · Camadas de leitura do mapa

**Status:** descontinuado — retirada da interface a pedido em 03/12/2026 (o motor `engine.ts` ainda suporta `setOverlay`) · **Requisitos:** RF-030 · **Perfis:** todos

## Objetivo
Responder perguntas de governança olhando o próprio desenho: onde faltam sistemas, onde há legado,
quais componentes atendem cada domínio.

## Comportamento
| Camada | Cor do componente | Legenda |
|--------|-------------------|---------|
| Estrutura | azul (sky-600) | — |
| Cobertura | escala índigo por nº de sistemas (1, 2–3, 4–6, 7+); sem sistema = branco com borda rosa tracejada | "Densidade de sistemas" |
| Obsolescência | verde (nenhum OBSOLETO), âmbar (parte), rosa (todos), cinza (sem sistema); chips obsoletos em rosa | "Obsoletos" |
| Domínio | grafite se algum sistema tem a tag escolhida, cinza claro se não; chips sem a tag esmaecidos | "Domínio <tag>" |

- Domínio lista todas as tags do cadastro como botões.
- A tag obsoleta é reconhecida pelo nome começando por "obsolet" (sem diferenciar caixa/acentos).

## Onde está no código
`src/e2emap/engine.ts` (`MapEngine.paint`), `src/e2emap/e2emap.css` (classes `k1..k4`, `gap`, `o0..o2`, `dy`, `dn`), `E2EMap.tsx` (`Legend`).

## Critérios de aceite
- [x] Em Cobertura, componentes sem sistema ficam com borda rosa tracejada.
- [x] Em Domínio, trocar a tag repinta o mapa sem recarregar.
