# ADR-005 · Carga completa pela planilha CSV do portal

**Status:** aceita, ampliada pelo [ADR-007](./ADR-007-desenho-pela-planilha.md) (a planilha virou o formato de cadastro; o pacote YAML saiu) · **Data:** 03/12/2026

## Contexto
O cadastro de produção nasceu vazio e o time mantém a arquitetura numa planilha (a exportação CSV do
portal antigo, editada à mão). A importação de CSV do editor só **acrescenta** itens, e a planilha
trazia acentos perdidos (`�`) e sistemas repetidos. O caminho completo existente (`import-firestore`)
exige terminal e acesso ao Firestore.

## Decisão
O importador de código (`POST /api/import/code`, menu **Código**) passa a aceitar também o CSV de 10
colunas e o converte num pacote `acd/v1` (`app/csvload.py`) antes de substituir o cadastro:

- acentos restaurados palavra a palavra (vocabulário da própria planilha, depois dicionário de
  português do `pyspellchecker`, depois tabela manual);
- sistema repetido na mesma categoria fica uma vez (a primeira linha);
- sem a seção `project`, os dados do projeto atuais são mantidos (vale também para YAML);
- a prévia mostra um relatório: acentos restaurados, repetidos descartados, caixas do mapa sem
  categoria e categorias fora do mapa.

A CLI ganhou `csv-to-code` (conversão revisável, com `--e2e` para juntar o modelo do mapa) e
`import-code` aceita CSV.

## Consequências
- A planilha vira uma forma oficial de carga completa; o pacote `acd/v1` continua sendo o formato
  de troca (com projeto, casos de uso, imagens e mapa).
- Nova dependência pequena e só de Python (`pyspellchecker`, dicionário pt embutido).
- Tags marcadas em excesso na planilha (ex.: as 10 tags ao mesmo tempo) não são corrigidas: a
  planilha é a fonte da verdade.
