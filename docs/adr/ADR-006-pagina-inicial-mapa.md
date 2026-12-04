# ADR-006 · Página inicial com o mapa E2E sem painéis sobrepostos

**Status:** aceita · **Data:** 03/12/2026

## Contexto
Na primeira versão, o mapa dividia espaço com um painel à direita (Inspetor e Código do modelo) e
com uma barra de camadas de leitura (Estrutura, Cobertura, Obsolescência, Domínio). O time apontou
que o painel e a barra atrapalhavam, que o azul sólido era forte demais e que os tamanhos de texto
eram desproporcionais (cada título era dimensionado para encher a própria caixa).

## Decisão
- Página inicial: card do projeto no topo e, logo abaixo, o mapa em modo **Auto** em toda a largura.
- Sem painel lateral sobre o mapa. A navegação por lista fica na barra lateral, em **Macro
  camadas** (camada → bloco → componente, com cobertura); `e2emap/bridge.ts` liga lista e mapa.
- O código do modelo vai para **Editar → Mapa E2E** (validar, salvar versão, histórico).
- Camadas de leitura retiradas da interface (RF-030 descontinuado); o motor mantém o suporte.
- Paleta sóbria (fundos claros, bordas finas, índigo só em seleção e foco) e escala tipográfica
  única (mesmo tamanho para títulos do mesmo tipo; componentes com um tamanho por grupo de irmãos).
- No nível 2, todos os componentes seguem o mesmo padrão: título no canto e sistemas abaixo, ou
  "Nenhum sistema cadastrado" / "N sistemas · aproxime para ver".

## Consequências
- Descrições e situação no cadastro aparecem como dica ao passar o mouse (antes, no Inspetor).
- Perguntas de governança (cobertura, obsolescência) passam a ser respondidas pela lista em Macro
  camadas, pelo relatório de importação e pelas visões de camada (heatmap), não por cores no mapa.
- Detalhes visuais documentados em `docs/06-design-system.md` (seção 5).
