# FT-13 · Editor do cadastro, CSV/JSON e configurações

**Status:** implementado · **Requisitos:** RF-061, RF-071, RF-073 · **Perfis:** editor, admin

## Comportamento
- Botão **Edit** alterna para o modo editor (só editor/admin): adicionar camada, componente, sistema;
  editar nome, descrição, tamanho, site, logo, tags; mover camadas e casos de uso; remover.
- **Export CSV / Import CSV** do cadastro (formato de 10 colunas; o CSV completo do servidor é compatível).
- **Configurações do projeto** (engrenagem): nome, descrição, versão, data, status interno, cor do tema,
  imagem e Mermaid do E2E legado, endpoint RAG externo e cabeçalhos.
- Ao criar sistema, a IA pode sugerir descrição, site e ícone (FT-16).

## Onde está no código
`App.tsx` (`viewMode === "editor"`, modais), `useLandscape.ts` (CRUD, `exportToCSV`, `importFromCSV`, `importData`).
