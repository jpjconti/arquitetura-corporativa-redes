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
| `PUT /landscape?baseRevision=N` | E | grava o cadastro inteiro; 409 se a revisão mudou; resposta `{revision, counts, dropped}` |
| `GET /assets/{id}` | L | `{id, content}` |
| `PUT /assets/{id}` | E | `{content}` (até 8 MB; 4 MB na Vercel) → 204 |
| `GET /audit?limit=50` | E | últimos eventos |
| `GET /architecture/e2e` | L | versão atual `{version, yaml, author, createdAt, comment}` |
| `PUT /architecture/e2e` | E | `{yaml, baseVersion?, comment?}` → nova versão; 422 inválido; 409 conflito |
| `POST /architecture/e2e/validate` | L | valida sem gravar → contagens |
| `GET /architecture/e2e/versions` | L | histórico (sem YAML) |
| `GET /architecture/e2e/versions/{n}` | L | versão específica |
| `GET /architecture/e2e/export` | L | YAML para download |
| `GET /export/code[?images=true]` | L | pacote `acd/v1` (YAML) |
| `GET /export/csv[?scope=landscape\|e2e]` | L | CSV UTF-8 com BOM |
| `POST /import/code/preview` | E | corpo `text/plain` com o YAML `acd/v1` **ou** a planilha CSV do portal → `{layers, components, systems, tags, useCases, e2e, report}`; 422 inválido. `report`: `format` (`yaml`/`csv`); no CSV também `rows`, `accentsFixed`, `accentsUnresolved`, `duplicates[{line, layer, component, system, droppedTags}]`; sem `e2e` no arquivo, `e2eKeysWithoutCategory` e `categoriesWithoutBox` (cobertura do mapa atual) |
| `POST /import/code` | E | mesmo corpo; substitui o cadastro numa transação (e cria versão do E2E se houver `e2e`); sem a seção `project` (sempre o caso do CSV) mantém os dados atuais do projeto |
| `GET /ai/status` | L | `{gemini, openai}` configurados |
| `POST /rag/chat` | L | `{message, history[]}` → `{response, strategy}` |
| `POST /ai/tool-details` | E | `{name}` → `{description, website}`; 503 sem chave |
| `POST /ai/tool-icon` | E | `{name}` → `{dataUrl}`; 503 sem chave |

Erros seguem `{"detail": "mensagem"}` ou `{"detail": {"message": "...", "revision": N}}` (409).
