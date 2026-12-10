# FT-15 · Persistência, concorrência, auditoria e migração

**Status:** implementado · **Requisitos:** RF-080 a RF-087, RF-178, RNF-004, RNF-021 · **Perfis:** editor/admin gravam

## Comportamento
- `useLandscape` grava o cadastro inteiro 1 s após a última edição (`PUT /api/landscape?baseRevision=N`).
- O servidor sincroniza as tabelas numa transação: cria, atualiza e remove para refletir o JSON;
  descarta órfãos e informa na resposta (`dropped`).
- Uma gravação por vez em cada aba (RF-178); edições feitas durante uma gravação vão na seguinte. O `PUT` leva
  `clientId` e `seq`: repetir uma gravação da própria aba cuja resposta se perdeu não é conflito.
- Revisão diferente → 409; o portal mostra "Edição concorrente", para de salvar e oferece usar a versão do
  servidor ou manter a própria.
- Servidor fora do ar → "Servidor indisponível"; mudanças ficam no `localStorage` e são reenviadas sozinhas
  (o aviso só aparece na terceira falha seguida).
- Imagens (`e2e_main`, `group_<id>`, `usecase_<id>`) e o JSON do construtor C4 (`e2e_c4_json`) ficam
  na tabela `assets` e são carregados sob demanda.
- Auditoria (`audit_log`): login, gravações, importações, usuários, modelo; `GET /api/audit` (editor).
- Migração: `import-firestore` lê o Firestore antigo pela API REST (regras de leitura pública atuais)
  e grava no Postgres; `import-json` aceita o JSON exportado; `check-encoding` lista acentos quebrados.

## Onde está no código
`src/hooks/useLandscape.ts`, `src/services/api.ts`, `app/landscape.py`, `app/routers/landscape.py`, `app/cli.py`.

## Testes
`test_landscape_roundtrip`, `test_conflict_detection`, `test_retry_after_lost_response_is_not_a_conflict`, `test_firestore_value_decoder`.
