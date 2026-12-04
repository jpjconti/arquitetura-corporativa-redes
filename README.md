# Arquitetura Corporativa de Redes

Portal de arquitetura **Cross Domain**: cataloga macro camadas, componentes e sistemas de redes,
desenha o **mapa E2E navegável a partir de código** (zoom semântico e níveis 0/1/2) e importa e
exporta **a arquitetura inteira como código (YAML) e CSV**.

Monolito: **FastAPI** (API + frontend React estático) e **PostgreSQL**, em container ou na Vercel
com Neon (produção atual). Sucessor do portal em Firebase
([jpjconti/arquietetura-corporativa](https://github.com/jpjconti/arquietetura-corporativa)).

**Estado atual:** versão 1.1 publicada na Vercel; cadastro de produção aguardando a carga completa.
Detalhes em [`docs/STATUS.md`](docs/STATUS.md) e histórico em [`CHANGELOG.md`](CHANGELOG.md).

## Subir em 1 minuto

```bash
cp .env.example .env              # troque as senhas
docker compose up -d --build
open http://localhost:8000        # entre com ADMIN_USERNAME / ADMIN_PASSWORD
```

Para publicar na **Vercel** (FastAPI serverless + Neon Postgres), siga o passo a passo em
[`docs/07-operacao.md`](docs/07-operacao.md#vercel-alternativa-serverless--rnf-005).

Carregar o cadastro: no portal, **Código → Importar código ou planilha** com um pacote
`.acd.yaml` ou a planilha `.csv` (carga completa, com prévia). Pela linha de comando:

```bash
docker compose exec app python -m app.cli import-code /caminho/planilha.csv   # ou .acd.yaml
docker compose exec app python -m app.cli import-firestore                     # dados do portal antigo
```

Ou montar uma arquitetura do zero a partir de código:

```bash
docker compose cp examples/arquitetura-exemplo.acd.yaml app:/tmp/
docker compose exec app python -m app.cli import-code /tmp/arquitetura-exemplo.acd.yaml
```

## O que tem

- **Mapa E2E** gerado de `architecture/e2e.arch.yaml`: camadas → componentes → sistemas, zoom,
  foco, trilha, lista em Macro camadas, link direto por caixa, editor YAML com versões (Editar).
- **Arquitetura como código**: exportar/importar o pacote `acd/v1` ou carga completa pela planilha CSV; CSV completo das camadas e do mapa.
- Visões por camada (lista, cards, matriz de tags, heatmap, flow map, C4), casos de uso, tags,
  busca, editor do cadastro, exportação PNG/SVG/PDF.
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
