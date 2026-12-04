# ADR-004 · Deploy na Vercel com Neon Postgres, mantendo o container

**Status:** aceita · **Data:** 03/12/2026

## Contexto
O portal foi refeito como monolito em container (ADR-001). O time quis publicar na Vercel, onde já
estava o portal antigo. Também foi avaliado o Google Cloud: Cloud Run roda o container no plano
gratuito, mas Cloud SQL não tem plano gratuito (cerca de US$ 10/mês no menor exemplo), e uma VM
e2-micro gratuita exigiria operar o banco à mão. A decisão foi manter a Vercel.

## Decisão
O mesmo código roda nos dois modos:

- **Container**: `docker compose` (app + Postgres), migração no comando de subida.
- **Vercel**: `index.py` na raiz expõe o FastAPI como Vercel Function (Python 3.12, Fluid compute);
  o `buildCommand` do `vercel.json` gera o frontend e o copia para `backend/static`; Postgres pela
  integração **Neon** do Marketplace (`DATABASE_URL` com pooler e `DATABASE_URL_UNPOOLED` direta).

Ajustes ligados por `VERCEL=1` em `app/config.py`: migração na inicialização com
`pg_advisory_lock` (`app/migrate.py`), cookie `Secure`, limite de imagem de 4 MB (corpo máximo de
4,5 MB na Vercel), pool de conexões pequeno. Sempre: URL `postgres://` normalizada para o driver
psycopg 3 e prepared statements desligados (`prepare_threshold=None`, exigido pelo PgBouncer em
modo de transação).

## Consequências
- `requirements.txt` fica na raiz com a lista completa (a Vercel não aceita `-r`); o backend aponta
  para ele.
- O bloqueio de tentativas de login fica na memória de cada instância (não é somado entre
  instâncias).
- *Cold start* de alguns segundos após inatividade.
- Plano Hobby da Vercel é para uso pessoal; uso corporativo pede o plano Pro.
- Previews usam o mesmo banco da produção, a menos que se ative o *branching* do Neon por preview.
