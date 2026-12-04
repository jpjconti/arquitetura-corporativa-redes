# ADR-007 · O desenho do mapa vem da planilha, não de YAML

**Status:** aceita (decisões D1–D5 do time em 04/12/2026) · **Data:** 04/12/2026 · **Substitui:** [ADR-002](./ADR-002-modelo-yaml-proprio.md)

## Contexto
O mapa E2E era um YAML com coordenadas escritas à mão, separado do cadastro e ligado a ele pela
chave `portal:`. Na prática: difícil de manter, sem padrão de mercado, e duas fontes de verdade que
divergem (25 caixas sem categoria, 12 caixas com várias categorias, títulos repetidos). O time pediu
uma ferramenta genérica, em que a planilha coordene o desenho.

## Decisão
A planilha CSV passa a ser a única fonte: além de camadas, componentes, sistemas e tags, traz
colunas opcionais de layout (zona, estilo, posição numa grade de 24 colunas, blocos, tamanho do
componente) e a ficha do sistema. O portal calcula o desenho a partir do cadastro. O YAML do mapa,
a chave `portal:`, as versões do modelo e as relações deixam a interface. Detalhes em
[`docs/plano/PLANO-v2-cadastro-por-planilha.md`](../plano/PLANO-v2-cadastro-por-planilha.md).

## Consequências
- Uma linha de componente = uma caixa; editar pelo portal e pela planilha mexe na mesma coisa.
- O desenho fica em grade (menos liberdade que coordenadas livres), em troca de ser previsível e
  editável por qualquer pessoa numa planilha.
- Migração de esquema (layout em `groups`, nova tabela `blocks`, ficha em `tools`) e conversão
  única do desenho atual para a planilha v2.
- Relações voltam no futuro, se necessário, como planilha separada opcional.

## Decisões do time (04/12/2026)
- D1: tags removidas (Plataf., Infra, OBSOLETO, Inception, Previsto, PJ em Execução) sem migrar o
  significado para o ciclo de vida.
- D2: caixa com várias categorias vira uma caixa por categoria.
- D3: o pacote YAML `acd/v1` foi removido (backup completo segue em JSON).
- D4: cabeçalhos em inglês com sinônimos em português.
- D5: ciclo de vida com lista fixa.
- Ajuste na execução: grade de **24** colunas (12 não reproduzia as camadas estreitas do desenho
  atual); bloco guardado como coluna do componente (`block`, `block_cols`), sem tabela própria.

## Correção (04/12/2026, v2.1)

A primeira execução aproximou o desenho original pela grade de 24 colunas e, para isso, dividiu caixas,
moveu 7 categorias de camada e criou camadas e componentes. O time esclareceu que **camadas,
componentes e sua distribuição no desenho não podem mudar nem ser agrupados**. Decisão: a planilha
ganha **linhas de mapa** (desenho exato, RF-140), com a posição de cada caixa do desenho original e os
componentes que ela mostra; o desenho automático continua para arquiteturas novas. D2 passa a valer
assim: caixa com várias categorias continua uma caixa só, como no original.

