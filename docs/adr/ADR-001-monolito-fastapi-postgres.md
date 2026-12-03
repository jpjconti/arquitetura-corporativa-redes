# ADR-001 · Monolito FastAPI + Postgres num container

**Status:** aceita · **Data:** 03/12/2026

## Contexto
O portal rodava como SPA na Vercel, gravando direto no Firestore com regras públicas de leitura e
escrita, senha de administrador no JavaScript e a chave do Gemini no bundle. O deploy não
correspondia ao repositório. O time quer um único container e banco PostgreSQL.

## Decisão
- Backend **FastAPI** (Python), que também absorve o antigo `rag_backend.py`.
- **PostgreSQL 16** com SQLAlchemy 2 e Alembic.
- O build do React é servido pelo FastAPI: uma imagem, uma porta, mesma origem.
- O frontend mantém o contrato `LandscapeData`; só a camada de serviço muda.

## Consequências
- Controle de acesso real no servidor; segredos fora do navegador.
- Deploy reprodutível a partir do Git (Dockerfile + CI).
- Um processo Python atende API e arquivos estáticos; para alto volume, um CDN pode servir `/assets`.
