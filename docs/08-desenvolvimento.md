# Desenvolvimento

## Pré-requisitos

Python 3.12+, Node 22+, PostgreSQL 16 (local ou `docker compose up db`).

## Rodar local

```bash
docker compose up -d db                     # ou um Postgres seu
cd backend
python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
export DATABASE_URL=postgresql+psycopg://acd:<senha>@localhost:5432/acd
alembic upgrade head
python -m app.cli create-user admin --role admin
uvicorn app.main:app --reload --port 8000

cd ../frontend
npm ci
npm run dev                                 # http://localhost:3000, /api vai para :8000
```

Para servir o build pelo backend (como no container e na Vercel): `npm run build && cp -r dist ../backend/static`.

**Dependências Python.** A lista de produção fica em `requirements.txt` **na raiz** (a Vercel exige o
arquivo lá e não aceita `-r`); `backend/requirements.txt` só aponta para ele e
`backend/requirements-dev.txt` acrescenta as ferramentas de teste. Adicione pacotes na raiz.

**Simular a Vercel localmente.** Na raiz: rode o `buildCommand` do `vercel.json`, depois
`VERCEL=1 DATABASE_URL=postgres://... uvicorn index:app` (banco vazio: a aplicação aplica as
migrações e cria o administrador de `ADMIN_USERNAME`/`ADMIN_PASSWORD`).

## Testes e qualidade

```bash
cd backend
createdb acd_test                            # uma vez
export TEST_DATABASE_URL=postgresql+psycopg://acd:<senha>@localhost:5432/acd_test
ruff check app tests                         # alembic/versions fica fora do lint (gerado)
pytest -q                                    # recria o esquema via Alembic a cada sessão (24 testes)

cd ../frontend
npm run lint                                 # tsc --noEmit
npm run build
```

O CI (`.github/workflows/ci.yml`) roda os mesmos passos e constrói a imagem Docker.

## Convenções

- Interface em pt-BR; código e nomes de variáveis em inglês; comentários em português.
- Frontend: componentes em `src/components/` (um por arquivo, export nomeado), Tailwind inline,
  `cn()` para classes condicionais, ícones `lucide-react`, animação `motion/react`.
- Backend: rotas finas em `app/routers/`, regra de negócio em módulos (`landscape.py`, `sheet.py`).
  SQLAlchemy 2 (`Mapped`, `mapped_column`).
- Esquema só por migração Alembic, revisada à mão.
- Ids de domínio continuam strings com prefixo (`g_`, `c_`, `t_`, `tag_`, `uc_`).
- Todo arquivo de código começa com o cabeçalho `SPDX-License-Identifier: Apache-2.0`
  (Python: comentário `#`; TS/TSX/CJS: bloco `/** @license ... */`). Os geradores do C4 já o incluem.
- Mapa: cores e tamanhos de texto só pela paleta e pela escala tipográfica do design system
  (seção 5); nada de dimensionar texto para "encher" a caixa.

## Como criar uma funcionalidade (fluxo com agentes)

1. Escreva ou ajuste o requisito em `docs/requisitos/RF.md` (novo id).
2. Crie a ficha em `docs/funcionalidades/FT-xx-nome.md` a partir do `_TEMPLATE.md`.
3. Backend: modelo + migração → módulo de regra → rota → teste (sucesso, permissão, erro).
4. Frontend: serviço em `src/services/` → componente → integração na visão; siga
   `docs/06-design-system.md` e confira em 390/768/1440 px.
5. Atualize `docs/04-api.md` e, se mexer nas colunas da planilha, `docs/05-arquitetura-como-codigo.md`
   (e `COLUMNS` em `app/sheet.py`, com teste em `test_sheet.py`).
6. Rode lint, testes e build. Marque o requisito como `implementado`.
7. Registre a mudança em `CHANGELOG.md` e, se mudar o estado do projeto, em `docs/STATUS.md`.
