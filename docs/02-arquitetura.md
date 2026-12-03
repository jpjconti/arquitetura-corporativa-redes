# Arquitetura técnica

## Visão de containers

```
Navegador (React 19, Vite, Tailwind 4)
   │  HTTPS, cookie de sessão HttpOnly, mesma origem
   ▼
Container "app" (python:3.12-slim)
   ├─ FastAPI / Uvicorn
   │    ├─ /api/auth, /api/users ............ autenticação e usuários
   │    ├─ /api/landscape, /api/assets ...... cadastro (camadas, componentes, sistemas, tags, casos de uso, imagens)
   │    ├─ /api/architecture/e2e ............ modelo YAML do mapa e versões
   │    ├─ /api/export/*, /api/import/* ..... arquitetura como código e CSV
   │    ├─ /api/rag/chat, /api/ai/* ......... RAG e IA (Gemini/OpenAI opcionais)
   │    └─ /  ............................... SPA estática (build do frontend)
   └─ Alembic (migrações na subida)
   │
   ▼
Container "db" (postgres:16-alpine, volume pgdata)
```

## Decisões principais

- **Monolito em um container** ([ADR-001](./adr/ADR-001-monolito-fastapi-postgres.md)): uma imagem,
  um deploy, sem CORS. O build do React fica em `backend/static`.
- **Contrato preservado**: `frontend/src/services/api.ts` expõe as mesmas funções do antigo
  `firebase.ts` (`fetchLandscapeData`, `saveLandscapeData`, `fetchImageByRef`, `fetchC4DiagramJson`).
  `useLandscape` e os componentes não precisaram mudar de modelo de dados.
- **Gravação do documento inteiro com sincronização relacional**: o frontend continua enviando o
  `LandscapeData` completo; `app/landscape.py::sync` faz upsert/remoção por id numa transação,
  com controle de revisão (`project_settings.revision`).
- **Modelo E2E próprio em YAML** ([ADR-002](./adr/ADR-002-modelo-yaml-proprio.md)): layout declarado
  em grid para reproduzir o desenho; validação no navegador e no servidor; versões no banco.
- **Sessão por cookie** ([ADR-003](./adr/ADR-003-sessao-cookie.md)) em vez de JWT no navegador.

## Fluxo de gravação do cadastro

1. Usuário edita → `useLandscape` atualiza o estado e salva cópia no `localStorage`.
2. 1 s depois, `saveLandscapeData` envia imagens novas (`PUT /api/assets/{id}`) e o JSON
   (`PUT /api/landscape?baseRevision=N`).
3. `sync` grava; revisão mudou → 409 → banner "Edição concorrente".
4. Resposta traz a nova revisão e o que foi descartado (órfãos).

## Fluxo do mapa E2E

1. `E2EMap` busca o YAML (`GET /api/architecture/e2e`).
2. `engine.ts::buildModel` valida, calcula o layout (posições absolutas `at` + grid `cols/span/rows`)
   e liga componentes aos sistemas do `LandscapeData` pela chave `portal:`.
3. `MapEngine` desenha o SVG uma vez; zoom altera só o `transform`; o nível de detalhe troca por
   classes CSS (`data-lod`, `.open`), o que mantém a navegação fluida.

## Segurança

| Controle | Implementação |
|----------|---------------|
| Autenticação | `POST /api/auth/login`, Argon2, throttle 5/15 min por usuário+IP |
| Sessão | token aleatório de 256 bits no cookie HttpOnly; banco guarda SHA-256; expiração e revogação |
| Autorização | dependências `current_user`, `require_editor`, `require_admin` em todas as rotas |
| CSRF | SameSite=Lax + middleware que recusa escrita com `Origin` de outro host |
| Cabeçalhos | `nosniff`, `Referrer-Policy: same-origin`, `X-Frame-Options: SAMEORIGIN` |
| Segredos | só variáveis de ambiente; nada no bundle do frontend |
| Auditoria | `audit_log` para login, gravações, importações, usuários e modelo |
