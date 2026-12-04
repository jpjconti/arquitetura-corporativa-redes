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
      │    ├─ /api/export/*, /api/import/csv ... planilha (exportar, modelo, carga) e backup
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
- **O desenho vem da planilha** ([ADR-007](./adr/ADR-007-desenho-pela-planilha.md), substitui o
  ADR-002): o cadastro traz o layout (zona, estilo, grade de 24 colunas, blocos, tamanho das caixas);
  o navegador calcula o desenho. Não há modelo YAML.
- **Sessão por cookie** ([ADR-003](./adr/ADR-003-sessao-cookie.md)) em vez de JWT no navegador.
- **Dois modos de implantação, um código** ([ADR-004](./adr/ADR-004-deploy-vercel-neon.md)): container
  com Docker Compose ou Vercel Function + Neon.
- **A planilha é o formato de cadastro** ([ADR-005](./adr/ADR-005-carga-por-planilha.md) e ADR-007):
  `app/sheet.py` lê (por cabeçalho) e escreve a planilha v2; a carga substitui o cadastro com prévia
  e relatório. O pacote YAML `acd/v1` foi removido.
- **Página inicial = mapa sem painéis sobrepostos** ([ADR-006](./adr/ADR-006-pagina-inicial-mapa.md)):
  navegação por lista na barra lateral (Macro camadas), paleta sóbria e escala tipográfica única; a
  ficha do sistema abre sobre a tela só quando pedida.

## Fluxo de gravação do cadastro

1. Usuário edita → `useLandscape` atualiza o estado e salva cópia no `localStorage`.
2. 1 s depois, `saveLandscapeData` envia imagens novas (`PUT /api/assets/{id}`) e o JSON
   (`PUT /api/landscape?baseRevision=N`).
3. `sync` grava; revisão mudou → 409 → banner "Edição concorrente".
4. Resposta traz a nova revisão e o que foi descartado (órfãos).

## Fluxo do mapa

1. `E2EMap` recebe o `LandscapeData` (o mesmo de `useLandscape`) e chama `engine.ts::buildModel`.
2. `buildModel` transforma camadas em retângulos na grade da página (24 colunas × linhas de 40 px;
   sem posição → empilhadas), cria as molduras de zona, monta a grade interna de cada camada (blocos e
   componentes) e liga cada componente aos próprios sistemas (`tools.categoryId`).
3. `MapEngine` desenha o SVG uma vez; zoom altera só o `transform`; o nível de detalhe troca por
   classes CSS (`data-lod`, `data-level`, `.open`), o que mantém a navegação fluida. Mudou o cadastro
   (ex.: sistema novo) → o desenho é refeito mantendo a câmera.
4. `e2emap/bridge.ts` publica o modelo e a seleção: a árvore **Macro camadas** (`E2ELayerTree`) navega
   pelo mapa; o clique numa etiqueta de sistema chama `onSystem` e abre a ficha (`SystemDrawer`).

## Fluxo de edição de sistema pelo mapa

1. Editor seleciona um componente → **Adicionar sistema em …** (ou abre a ficha de um sistema →
   **Editar**).
2. `SystemDrawer` valida (nome obrigatório, sem repetido no componente) e chama `addTool`/`updateTool`/
   `deleteTool` de `useLandscape`.
3. O salvamento automático grava no banco (fluxo de gravação acima); a próxima exportação da
   planilha já traz a mudança.

## Fluxo de importação da planilha

1. **Planilha → Importar planilha** (ou **Edit → Importar planilha**) → arquivo `.csv`.
2. `POST /api/import/csv/preview`: `sheet.parse` lê as colunas pelo cabeçalho, restaura acentos,
   descarta repetidos e responde contagens, o que será substituído e avisos.
3. Confirmação → `POST /api/import/csv`: `sync` substitui camadas, componentes, sistemas e tags numa
   transação, mantendo projeto, casos de uso e cores das tags.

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
