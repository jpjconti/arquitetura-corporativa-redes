# API

Base `/api`. JSON, salvo indicação. Documentação interativa em `/api/docs` (exige login no navegador
para as chamadas). Perfis: **L** leitura, **E** editor, **A** admin; "—" = público.

| Método e rota | Perfil | Descrição |
|---------------|--------|-----------|
| `GET /health` | — | `{"status":"ok"}` se o banco responde |
| `POST /auth/login` | — | `{username, password}` → usuário; grava cookie `acd_session`. 401 inválido, 429 bloqueado |
| `POST /auth/logout` | — | encerra a sessão |
| `GET /auth/me` | L | usuário atual |
| `POST /auth/password` | L | `{current_password, new_password}` |
| `GET /users` | A | lista usuários |
| `POST /users` | A | `{username, name, password, role}` → 201 |
| `PATCH /users/{id}` | A | `{name?, role?, is_active?, password?}` |
| `GET /landscape` | L | `LandscapeData` + `revision` |
| `PUT /landscape?baseRevision=N` | E | grava o cadastro inteiro; 409 se a revisão mudou; `clientId` e `seq` (opcionais) identificam a aba e a ordem do envio, para repetir sem conflito; resposta `{revision, counts, dropped}` |
| `GET /assets/{id}` | L | `{id, content}` |
| `PUT /assets/{id}` | E | `{content}` (até 8 MB; 4 MB na Vercel) → 204 |
| `GET /audit?limit=50` | E | últimos eventos |
| `GET /export/csv` | L | planilha v2 completa (CSV UTF-8 com BOM) |
| `GET /export/csv/template` | L | modelo vazio da planilha |
| `GET /export/backup` | L | backup JSON completo (cadastro, casos de uso, configurações, imagens embutidas) |
| `POST /import/csv/preview` | E | corpo `text/plain` com a planilha → `{layers, components, systems, tags, report}`; `report`: `rows`, `accentsFixed`, `accentsUnresolved`, `duplicates[{line, layer, component, system}]`, `unknownColumns`, `warnings`, `removed{groups, categories, tools, tags}`; 422 se não for a planilha |
| `POST /import/csv` | E | mesmo corpo; substitui camadas, componentes, sistemas e tags numa transação (mantém projeto, casos de uso e cores das tags) → `{revision, counts, dropped}` |
| `GET /map/versions` | A | versões salvas do desenho (até 50, mais recente primeiro) |
| `POST /map/versions` | A | `{comment, elements?}` → guarda o desenho (o da tela, se vier `elements`); igual à última → `duplicate: true` |
| `POST /map/versions/{id}/restore` | A | volta o desenho para a versão; o cadastro não muda |
| `POST /admin/reset` | A | `{"confirm": "APAGAR TUDO"}` → apaga cadastro, casos de uso, imagens e configurações (usuários ficam); 400 sem a frase |
| `GET /ai/status` | L | `{gemini, openai}` configurados |
| `POST /rag/chat` | L | `{message, history[]}` → `{response, strategy}` |
| `POST /ai/tool-details` | E | `{name}` → `{description, website}`; 503 sem chave |
| `POST /ai/tool-icon` | E | `{name}` → `{dataUrl}`; 503 sem chave |

Removidas na v2: `/architecture/e2e*`, `/export/code`, `/import/code*`, `/export/csv?scope=e2e`.

Campos novos do `LandscapeData` na v2: `groups[]` — `zone`, `style` (`layer`/`external`/`bar`),
`gridRow`, `gridCol`, `gridW`, `gridH`, `innerCols`; `categories[]` — `block`, `blockCols`, `spanW`, `spanH`;
`tools[]` — `purpose`, `usage`, `accessUrl`, `accessInstructions`, `owner`, `contact`, `lifecycle`
(`in_use`/`deploying`/`planned`/`retiring`/`retired`), `docsLinks[]`, `vendor`; `settings` — `environmentLabel`,
`teamName`, `guidelines`, `contactInfo`. Na v2.1: `mapElements[]` — `id`, `parentId`, `kind`, `name`,
`description`, `at` (`[x,y,w,h]`), `cols`, `span`, `rows`, `categoryIds[]`. Um `PUT` sem a chave
`mapElements` mantém o desenho (só tira dele categorias excluídas). Na v2.2: `mapElements[]` ganha
`kind` `text`/`shape`/`link`, `groupId`, `sourceId`, `targetId` e `style` (`fill`, `stroke`, `color`,
`shape`, `dashed`, `arrow`, `size`, `bold`, `align`, `points`). **Só o admin altera o desenho:** num
`PUT` de editor, `mapElements` é ignorado.

Erros seguem `{"detail": "mensagem"}` ou `{"detail": {"message": "...", "revision": N}}` (409).
