# Operação

## Subir

```bash
cp .env.example .env          # troque POSTGRES_PASSWORD e ADMIN_PASSWORD
docker compose up -d --build
docker compose logs -f app    # aguarde "Application startup complete"
```

Acesse `http://localhost:8000` com `ADMIN_USERNAME` / `ADMIN_PASSWORD`. O admin inicial só é criado
se o banco não tiver usuários; depois disso, as variáveis são ignoradas.

## Variáveis de ambiente

| Variável | Padrão | Descrição |
|----------|--------|-----------|
| `DATABASE_URL` | montada pelo compose | `postgresql+psycopg://usuario:senha@host:5432/banco` |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | acd / acd / — | usados pelo serviço `db` do compose |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | — | primeiro administrador |
| `SESSION_TTL_HOURS` | 12 | validade da sessão |
| `COOKIE_SECURE` | false | **true** atrás de HTTPS |
| `LOGIN_MAX_ATTEMPTS`, `LOGIN_LOCK_MINUTES` | 5, 15 | bloqueio de força bruta |
| `GEMINI_API_KEY`, `OPENAI_API_KEY` | — | IA opcional |
| `GEMINI_TEXT_MODEL`, `GEMINI_IMAGE_MODEL`, `OPENAI_MODEL` | gemini-2.5-flash, gemini-2.5-flash-image, gpt-4o-mini | modelos |
| `APP_PORT` | 8000 | porta publicada |

## Produção

- Coloque um proxy reverso com HTTPS (Nginx, Traefik, ingress) na frente e defina `COOKIE_SECURE=true`.
- O container roda como usuário sem privilégios (uid 10001) e tem `HEALTHCHECK` em `/api/health`.
- Migrações rodam na subida. Para Kubernetes com várias réplicas, rode `alembic upgrade head` num Job
  antes do rollout e mova o throttle de login para um armazenamento compartilhado.

## Usuários

```bash
docker compose exec app python -m app.cli create-user maria --role editor   # pede a senha
```
Ou pelo painel "Usuários" (perfil admin).

## Backup e restauração

```bash
# banco completo
docker compose exec db pg_dump -U acd -d acd -Fc > backup-$(date +%F).dump
docker compose exec -T db pg_restore -U acd -d acd --clean < backup.dump

# portável (outra instância ou ambiente)
docker compose exec app python -m app.cli export-code /tmp/arq.acd.yaml --images
docker compose cp app:/tmp/arq.acd.yaml .
```

## Migração do portal antigo (Firebase)

O Firestore do portal anterior hoje permite leitura pública, então dá para copiar direto:

```bash
docker compose exec app python -m app.cli import-firestore --save-json /tmp/firestore-bruto.json
docker compose exec app python -m app.cli check-encoding     # lista textos com acentos quebrados
```

- Traz camadas, componentes, sistemas, tags, casos de uso, configurações e imagens
  (`landscape_images`). A chave `accessPassword` do deploy antigo é descartada.
- Alternativa sem rede para o Firestore: exporte o JSON pelo portal antigo e use `import-json`.
- Depois de validar, **feche as regras do Firestore** (leitura e escrita públicas) ou desative o
  projeto Firebase.
- Os acentos corrompidos (`�`) vieram de uma importação antiga com codificação errada; o byte
  original foi perdido. Corrija pelo editor ou por um JSON/YAML revisado.

## Mapa E2E

O primeiro boot grava `architecture/e2e.arch.yaml` como versão 1. Depois disso o modelo vive no
banco (versões). Para versionar no Git, baixe pelo botão `.yaml` do editor ou
`GET /api/architecture/e2e/export` e faça commit do arquivo.
