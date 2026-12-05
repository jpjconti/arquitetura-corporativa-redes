# AGENTS.md

Guia para agentes de IA (Claude Code, Codex, Copilot e similares) e para pessoas que trabalham
neste repositório. Leia este arquivo inteiro antes de mudar qualquer coisa.

## O que é o projeto

**Arquitetura Corporativa de Redes** (portal "Arquitetura Cross Domain") é um portal web que
mapeia a arquitetura de sistemas de redes/telecom em três níveis:

| Nível | Nome no portal | Entidade no código | Tabela |
|------:|----------------|--------------------|--------|
| 0 | Macro camada | `Group` | `groups` |
| 1 | Componente (subcamada, categoria) | `Category` | `categories` |
| 2 | Sistema | `Tool` | `tools` |

Sobre esse cadastro o portal oferece: um **mapa navegável desenhado pelo próprio cadastro**, a
**ficha de cada sistema** (com edição pelo mapa), visões por camada (lista, cards, heatmap, flow map,
C4), casos de uso, classificações por tag, assistente RAG e a **planilha CSV** como formato de cadastro
(exporta, importa e define o layout do mapa). É **genérico**: apagar tudo e importar outra planilha
desenha outra arquitetura (ADR-007).

É um **monolito**: FastAPI serve a API em `/api` e o build estático do React em `/`. Os dados ficam
em **PostgreSQL**. Não há Firebase. Roda em container (Docker Compose) ou na **Vercel** com Neon
Postgres, que é a produção atual (ver `docs/adr/ADR-004-deploy-vercel-neon.md`).

**Estado atual, pendências e decisões abertas:** [`docs/STATUS.md`](docs/STATUS.md). Histórico:
[`CHANGELOG.md`](CHANGELOG.md). Leia os dois antes de começar.

## Mapa do repositório

```
AGENTS.md                  este guia (fonte de verdade para agentes)
README.md                  início rápido para pessoas
CHANGELOG.md               histórico de versões
docs/STATUS.md             estado atual do projeto, ambientes e próximos passos
examples/arquitetura-exemplo.csv  planilha de exemplo (varejo) com todos os recursos
backend/                   FastAPI + SQLAlchemy 2 + Alembic
  app/main.py              app, middleware de origem, SPA, bootstrap
  app/models.py            tabelas
  app/landscape.py         JSON do frontend <-> tabelas (assemble/sync)
  app/sheet.py             planilha v2: colunas, leitura por cabeçalho, acentos, exportação, modelo
  app/routers/mapdesign.py versões do desenho (salvar, listar, restaurar; admin)
  app/migrate.py           migrações chamadas pela aplicação (Vercel), com trava no banco
  app/config.py            variáveis de ambiente; ajustes automáticos quando VERCEL=1
  app/security.py          senhas Argon2, sessões, perfis, throttle de login
  app/rag.py               RAG e IA (Gemini/OpenAI, chaves só no servidor)
  app/routers/*.py         rotas HTTP
  app/cli.py               administração (usuários, importação, exportação)
  alembic/versions/        migrações (uma por mudança de esquema)
  tests/                   pytest contra Postgres real
frontend/                  React 19 + TypeScript + Vite + Tailwind 4
  src/App.tsx              SPA principal (grande; mude com cuidado)
  src/components/          um componente por arquivo
  src/components/E2EMap.tsx     mapa (casca React; estado vazio; botão Adicionar sistema)
  src/components/E2ELayerTree.tsx  lista de camadas (fora de uso desde a v2.3: o grupo Macro camadas saiu do menu)
  src/components/SystemDrawer.tsx  ficha do sistema: ver, criar, editar, mover, excluir
  src/components/MapDesigner.tsx   Modo desenho (admin): ferramentas, painel, versões
  src/e2emap/design.ts          operações puras do editor (mover, redimensionar, aninhar, excluir)
  src/components/SheetMenu.tsx  menu Planilha: exportar, modelo vazio, importar (carga completa)
  src/components/NewArchitecturePanel.tsx  Nova arquitetura (admin)
  src/e2emap/engine.ts          motor do mapa (cadastro → caixas, layout em grade, SVG, zoom, tipografia)
  src/e2emap/e2emap.css         paleta do mapa
  src/e2emap/bridge.ts          ponte mapa ↔ barra lateral (modelo, seleção, go)
  src/services/api.ts      persistência via API (mesmo contrato do antigo firebase.ts)
  src/services/auth.ts     sessão do usuário e perfis
  src/hooks/useLandscape.ts estado central do cadastro
docs/                      documentação (ver docs/README.md)
Dockerfile, docker-compose.yml, .env.example
requirements.txt           dependências Python de produção (fonte única; a Vercel lê daqui)
index.py, vercel.json, .python-version, .vercelignore   deploy na Vercel (docs/07-operacao.md)
```

## Como funciona (fluxos principais)

1. **Login**: `AuthGate` chama `GET /api/auth/me`. Sem sessão, mostra a tela de login.
   `POST /api/auth/login` grava um cookie HttpOnly (`acd_session`); o banco guarda só o
   SHA-256 do token. Tudo em `/api` exige sessão, exceto `login` e `health`.
2. **Cadastro**: `useLandscape` carrega `GET /api/landscape` (JSON `LandscapeData`) e grava o
   documento inteiro com `PUT /api/landscape?baseRevision=N` depois de 1 s sem edições.
   O backend sincroniza as tabelas numa transação. Revisão diferente → `409` (edição
   concorrente). Imagens vão para `PUT /api/assets/{id}` e viram `ref:<id>`.
3. **Mapa**: `E2EMap` recebe o `LandscapeData` e `engine.ts::buildModel` desenha: camadas na
   grade da página (24 colunas × linhas de 40 px, campos `gridRow/gridCol/gridW/gridH`; sem
   posição → empilhadas), molduras por `zone`, estilos `layer/external/bar`, blocos
   (`category.block`) e uma caixa por componente com os próprios sistemas. Sem relações.
   **Desenho exato** (RF-140): se `mapElements` vier preenchido (linhas de mapa da planilha,
   tabela `map_elements`), `exactTree` usa essa árvore com posições fixas; a Cross Domain usa este
   modo e **o desenho dela não pode mudar** sem pedido explícito do time.
   **Modo desenho** (FT-19): o admin edita esse desenho na tela (`MapDesigner` + `design.ts`); só o
   admin grava `mapElements` (o `PUT` de editor ignora a chave). Conexões, textos e formas são
   elementos `link`/`text`/`shape`, desenhados por cima em `drawFree`.
   Níveis: 0 camadas, 1 componentes, 2 sistemas; "Auto" segue o zoom. O menu à esquerda não lista camadas (v2.3, pedido do time). Cores e tamanhos de texto seguem `docs/06-design-system.md` (seção 5).
4. **Ficha e edição**: clique num sistema → `SystemDrawer` (também pela busca e pelas visões).
   Editor/admin criam (botão **Adicionar sistema em …**), editam, movem e excluem; grava pelo
   fluxo 2.
5. **Planilha**: `app/sheet.py` define as colunas (`COLUMNS`, inglês + sinônimos pt).
   `GET /api/export/csv` exporta tudo; `POST /api/import/csv[/preview]` faz a carga completa
   (substitui camadas, componentes, sistemas e tags; mantém projeto, casos de uso e cores das tags).
   `GET /api/export/backup` e `POST /api/admin/reset` (admin) servem à Nova arquitetura.

## Comandos

```bash
# Tudo em container
cp .env.example .env && docker compose up -d --build      # http://localhost:8000

# Backend (dev)
cd backend && python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
export DATABASE_URL=postgresql+psycopg://acd:acd@localhost:5432/acd
alembic upgrade head
python -m app.cli create-user admin --role admin
uvicorn app.main:app --reload --port 8000

# Frontend (dev, com proxy /api -> :8000)
cd frontend && npm ci && npm run dev                      # http://localhost:3000

# Qualidade (rode antes de concluir qualquer tarefa)
cd backend && ruff check app tests && TEST_DATABASE_URL=... pytest -q
cd frontend && npm run lint && npm run build
```

## Regras para agentes

1. **Requisitos primeiro.** Toda mudança de comportamento começa em
   `docs/requisitos/RF.md` ou `RNF.md` (novo id ou id alterado) e na ficha da funcionalidade em
   `docs/funcionalidades/`. Use o modelo `docs/funcionalidades/_TEMPLATE.md`. Cite os ids
   (`RF-031`, `FT-06`) no commit e no PR.
2. **Esquema do banco só por migração.** Alterou `models.py`? Gere
   `alembic revision --autogenerate -m "..."`, revise o arquivo e rode os testes.
   Nunca edite uma migração já publicada.
3. **Contrato do frontend.** O JSON `LandscapeData` (`frontend/src/types.ts`) é o contrato
   entre `useLandscape` e `/api/landscape`. Mudou um campo? Atualize `types.ts`,
   `landscape.py` (`assemble`, `sync`, listas `*_EXTRA`), `sheet.py` (`COLUMNS`, `parse`, `export`)
   e os testes juntos.
4. **A planilha é pública.** Planilhas exportadas precisam continuar importáveis; colunas só se
   acrescentam (com sinônimos), nunca mudam de sentido. Teste de ida e volta em `test_sheet.py`.
5. **Nada específico de um domínio no código** (RNF-060). Textos do projeto vão nas configurações;
   regras de desenho valem para qualquer planilha.
6. **Segurança.** Nada de segredos no frontend ou no repositório. Chaves de IA só em variáveis
   de ambiente do servidor. Toda rota nova em `/api` usa `current_user`, `require_editor` ou
   `require_admin`. Escritas passam pelo middleware de mesma origem.
7. **Design system.** Siga `docs/06-design-system.md`: tokens, componentes e breakpoints.
   Teste em 390 px, 768 px e 1440 px. Textos de interface em português (pt-BR).
8. **Testes.** Backend: pytest contra Postgres real (não use SQLite). Toda rota nova ganha
   teste de sucesso, de permissão e de erro. Frontend: `npm run lint` e `npm run build` limpos.
9. **App.tsx é grande.** Prefira criar componentes em `src/components/` a crescer o App.
   Os componentes C4 (`C4DiagramBuilder/Renderer`) podem ser regenerados por
   `frontend/scripts/gen_*.cjs`; edite o gerador se for regenerar.
10. **Licença.** Arquivos de código levam o cabeçalho `SPDX-License-Identifier: Apache-2.0`.

## Definição de pronto

- Requisito e ficha de funcionalidade atualizados (status `implementado`).
- Testes novos passando; lint e build limpos; migração revisada, se houver.
- Telas conferidas em celular e desktop.
- `docs/04-api.md` atualizado para rotas novas; entrada no `CHANGELOG.md` (e na descrição do PR).
- `docs/STATUS.md` atualizado quando a mudança altera ambientes, dados, pendências ou decisões.

## Onde está o quê na documentação

| Preciso de… | Arquivo |
|-------------|---------|
| Visão do produto e glossário | `docs/01-visao-geral.md` |
| Arquitetura técnica e decisões | `docs/02-arquitetura.md`, `docs/adr/` |
| Tabelas e relacionamentos | `docs/03-modelo-de-dados.md` |
| Rotas da API | `docs/04-api.md` |
| Formato da planilha e regras do desenho | `docs/05-arquitetura-como-codigo.md` |
| Cores, tipografia, componentes, responsividade | `docs/06-design-system.md` |
| Deploy (container e Vercel), carga do cadastro, backup | `docs/07-operacao.md` |
| Estado atual e próximos passos | `docs/STATUS.md` |
| Histórico de versões | `CHANGELOG.md` |
| Ambiente de desenvolvimento e convenções | `docs/08-desenvolvimento.md` |
| Requisitos funcionais e não funcionais | `docs/requisitos/` |
| Especificação de cada funcionalidade | `docs/funcionalidades/` |
