# Arquitetura Corporativa de Redes

Portal de arquitetura **genérico**: cataloga camadas, componentes e sistemas, desenha um **mapa
navegável** (zoom semântico, níveis 0/1/2) a partir de uma **planilha CSV** e mostra a **ficha de cada
sistema** (o que é, para que serve, como é usado, como acessar). Hoje usado para a arquitetura Cross
Domain de redes; apagar tudo e importar outra planilha desenha outra arquitetura.

Monolito: **FastAPI** (API + frontend React estático) e **PostgreSQL**, em container ou na Vercel
com Neon (produção atual). Sucessor do portal em Firebase
([jpjconti/arquietetura-corporativa](https://github.com/jpjconti/arquietetura-corporativa)).

**Estado atual:** versão 2.9 (cadastro por planilha que desenha o mapa; Modo desenho estilo draw.io com exportação e importação).
Detalhes em [`docs/STATUS.md`](docs/STATUS.md) e histórico em [`CHANGELOG.md`](CHANGELOG.md).

## Subir em 1 minuto

```bash
cp .env.example .env              # troque as senhas
docker compose up -d --build
open http://localhost:8000        # entre com ADMIN_USERNAME / ADMIN_PASSWORD
```

Para publicar na **Vercel** (FastAPI serverless + Neon Postgres), siga o passo a passo em
[`docs/07-operacao.md`](docs/07-operacao.md#vercel-alternativa-serverless--rnf-005).

Carregar o cadastro: no portal, **Planilha → Importar planilha** (prévia antes de aplicar). Para
começar, **Planilha → Baixar modelo vazio** ou use o exemplo:

```bash
docker compose cp examples/arquitetura-exemplo.csv app:/tmp/
docker compose exec app python -m app.cli import-csv /tmp/arquitetura-exemplo.csv
```

## O que tem

- **Planilha CSV** como formato de cadastro: camadas, blocos, componentes, sistemas com a ficha, tags e
  o layout do mapa (zona, estilo, posição numa grade de 24 colunas). Exportar, importar (carga completa
  com prévia) e modelo vazio. Colunas em inglês, com sinônimos em português.
- **Mapa** desenhado pelo cadastro: zonas, camadas (normal, externa, barra), blocos, componentes e
  sistemas; zoom, foco, trilha, link direto por caixa.
- **Ficha do sistema** ao clicar; editor/admin adicionam, editam, movem e excluem sistemas pelo mapa.
- **Nova arquitetura** (admin): backup e recomeço do zero.
- Visões por camada (lista, cards, matriz de tags, heatmap, flow map, C4), casos de uso, tags, busca,
  exportação PNG/SVG/PDF.
- Login obrigatório com perfis leitura, editor e admin; auditoria; assistente RAG com Gemini ou OpenAI
  (opcional, chave só no servidor).

## Documentação

- [`AGENTS.md`](./AGENTS.md): guia para agentes de IA e para quem vai desenvolver.
- [`docs/STATUS.md`](./docs/STATUS.md): estado atual, ambientes e próximos passos.
- [`docs/`](./docs/README.md): visão geral, arquitetura, dados, API, formato do código,
  **design system**, operação, desenvolvimento, **requisitos** (RF/RNF) e **funcionalidades** (FT).

## Desenvolvimento

```bash
cd backend && pip install -r requirements-dev.txt && alembic upgrade head && uvicorn app.main:app --reload
cd frontend && npm ci && npm run dev      # http://localhost:3000 (proxy /api → :8000)
```

Testes: `cd backend && pytest -q` (Postgres real em `TEST_DATABASE_URL`) · `cd frontend && npm run lint && npm run build`.

Licença: Apache-2.0 (cabeçalhos SPDX nos arquivos de código).
