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

Para servir o build pelo backend (como no container): `npm run build && cp -r dist ../backend/static`.

## Testes e qualidade

```bash
cd backend
createdb acd_test                            # uma vez
export TEST_DATABASE_URL=postgresql+psycopg://acd:<senha>@localhost:5432/acd_test
ruff check app tests
pytest -q                                    # recria o esquema via Alembic a cada sessão

cd ../frontend
npm run lint                                 # tsc --noEmit
npm run build
```

O CI (`.github/workflows/ci.yml`) roda os mesmos passos e constrói a imagem Docker.

## Convenções

- Interface em pt-BR; código e nomes de variáveis em inglês; comentários em português.
- Frontend: componentes em `src/components/` (um por arquivo, export nomeado), Tailwind inline,
  `cn()` para classes condicionais, ícones `lucide-react`, animação `motion/react`.
- Backend: rotas finas em `app/routers/`, regra de negócio em módulos (`landscape.py`, `bundle.py`,
  `architecture.py`). SQLAlchemy 2 (`Mapped`, `mapped_column`).
- Esquema só por migração Alembic, revisada à mão.
- Ids de domínio continuam strings com prefixo (`g_`, `c_`, `t_`, `tag_`, `uc_`).

## Como criar uma funcionalidade (fluxo com agentes)

1. Escreva ou ajuste o requisito em `docs/requisitos/RF.md` (novo id).
2. Crie a ficha em `docs/funcionalidades/FT-xx-nome.md` a partir do `_TEMPLATE.md`.
3. Backend: modelo + migração → módulo de regra → rota → teste (sucesso, permissão, erro).
4. Frontend: serviço em `src/services/` → componente → integração na visão; siga
   `docs/06-design-system.md` e confira em 390/768/1440 px.
5. Atualize `docs/04-api.md` e, se mexer no formato YAML, `docs/05-arquitetura-como-codigo.md`.
6. Rode lint, testes e build. Marque o requisito como `implementado`.
