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

### Implantação na Vercel (produção atual)

```
Navegador ──HTTPS──▶ Vercel
                      ├─ build: frontend (vite build) copiado para backend/static
                      └─ Vercel Function (Python 3.12, Fluid compute) ← index.py → backend/app/main.py
                           ├─ na inicialização: alembic upgrade head com pg_advisory_lock
                           └─ SQLAlchemy/psycopg 3 (sem prepared statements) ──▶ Neon Postgres (pooler)
                                                         migrações ──▶ Neon (conexão direta, DATABASE_URL_UNPOOLED)
```

Mesmo código nos dois modos; as diferenças ficam em `app/config.py` (`VERCEL=1`: cookie Secure,
migração na inicialização, limite de imagem de 4 MB, pool pequeno). Ver [ADR-004](./adr/ADR-004-deploy-vercel-neon.md)
e [07-operacao.md](./07-operacao.md#vercel-alternativa-serverless--rnf-005).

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
- **Dois modos de implantação, um código** ([ADR-004](./adr/ADR-004-deploy-vercel-neon.md)): container
  com Docker Compose ou Vercel Function + Neon.
- **Carga completa pela planilha** ([ADR-005](./adr/ADR-005-carga-por-planilha.md)): o importador
  aceita o pacote `acd/v1` ou o CSV do portal (`app/csvload.py`), com prévia e relatório.
- **Página inicial = mapa sem painéis sobrepostos** ([ADR-006](./adr/ADR-006-pagina-inicial-mapa.md)):
  navegação por lista na barra lateral (Macro camadas), edição do modelo em Editar, paleta sóbria e
  escala tipográfica única.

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
   classes CSS (`data-lod`, `data-level`, `.open`), o que mantém a navegação fluida.
4. `e2emap/bridge.ts` publica o modelo e a seleção para fora do mapa: a árvore **Macro camadas**
   (`E2ELayerTree`) lista camada → bloco → componente e chama `go(id)` para levar o mapa até o item.
5. O código do modelo é editado em **Editar → Mapa E2E** (`E2EModelEditor`): validar contra o
   cadastro, salvar versão, histórico. O mapa da página inicial é só leitura.

## Fluxo de importação (código ou planilha)

1. Cabeçalho → **Código** → **Importar código ou planilha** → arquivo `.yaml` ou `.csv`.
2. `POST /api/import/code/preview`: `csvload.is_csv` decide o formato; CSV vira pacote `acd/v1`
   (acentos restaurados, repetidos descartados); responde contagens e relatório (inclui caixas do
   mapa sem categoria e categorias fora do mapa).
3. Confirmação → `POST /api/import/code`: `sync` substitui o cadastro numa transação; sem a seção
   `project`, os dados do projeto atuais são mantidos; com `e2e`, salva nova versão do mapa.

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
