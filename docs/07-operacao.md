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
| `DATABASE_URL` | montada pelo compose | `postgresql+psycopg://usuario:senha@host:5432/banco` (também aceita `postgres://`) |
| `DATABASE_URL_UNPOOLED` | = `DATABASE_URL` | conexão direta, sem pooler, usada pelas migrações (criada pela integração Neon) |
| `MIGRATE_ON_STARTUP` | true na Vercel | roda `alembic upgrade head` ao iniciar a aplicação, com trava no banco |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | acd / acd / — | usados pelo serviço `db` do compose |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | — | primeiro administrador |
| `SESSION_TTL_HOURS` | 12 | validade da sessão |
| `COOKIE_SECURE` | false (true na Vercel) | **true** atrás de HTTPS |
| `LOGIN_MAX_ATTEMPTS`, `LOGIN_LOCK_MINUTES` | 5, 15 | bloqueio de força bruta |
| `GEMINI_API_KEY`, `OPENAI_API_KEY` | — | IA opcional |
| `GEMINI_TEXT_MODEL`, `GEMINI_IMAGE_MODEL`, `OPENAI_MODEL` | gemini-2.5-flash, gemini-2.5-flash-image, gpt-4o-mini | modelos |
| `APP_PORT` | 8000 | porta publicada |

## Produção

- Coloque um proxy reverso com HTTPS (Nginx, Traefik, ingress) na frente e defina `COOKIE_SECURE=true`.
- O container roda como usuário sem privilégios (uid 10001) e tem `HEALTHCHECK` em `/api/health`.
- Migrações rodam na subida. Para Kubernetes com várias réplicas, rode `alembic upgrade head` num Job
  antes do rollout e mova o throttle de login para um armazenamento compartilhado.

## Vercel (alternativa serverless) — RNF-005

> **Situação em 04/12/2026:** é a produção atual (projeto ligado à `main`, Neon conectado, deploy
> automático). Pendente: a carga do cadastro (passo 6). Ver `docs/STATUS.md`.

Na Vercel não há container: o FastAPI vira uma única Vercel Function (Fluid compute) e o
Postgres vem do Marketplace (Neon). O repositório já traz o necessário:

| Arquivo | Papel |
|---------|-------|
| `index.py` | entrada que a Vercel detecta; importa `backend/app/main.py` |
| `requirements.txt` | dependências de produção (fonte única; `backend/requirements.txt` aponta para ele) |
| `.python-version` | Python 3.12 |
| `vercel.json` | build do frontend (copiado para `backend/static`) e `maxDuration` de 60 s |
| `.vercelignore` | arquivos que não sobem |

O que muda em relação ao container:

- **Migrações** rodam na inicialização de cada instância (`MIGRATE_ON_STARTUP`, ligado quando
  `VERCEL=1`), com `pg_advisory_lock` para que só uma aplique; as demais só confirmam a versão.
- **Banco**: a URL `postgres://` do Neon é convertida para o driver psycopg; a aplicação usa a
  conexão em pool (`DATABASE_URL`) com prepared statements desligados e as migrações usam a
  direta (`DATABASE_URL_UNPOOLED`).
- **Cookie** sai `Secure` por padrão (a Vercel sempre usa HTTPS).
- **Imagens**: a Vercel limita o corpo da requisição a 4,5 MB, então o limite por imagem cai para
  4 MB (o frontend já comprime imagens grandes).
- **Bloqueio de login** fica na memória de cada instância: continua valendo, mas não é somado
  entre instâncias.
- A primeira requisição depois de um tempo parado sofre *cold start* (alguns segundos).

### Passo a passo

1. **Importar o projeto** — em <https://vercel.com/new>, escolha *Import Git Repository* e
   selecione `arquitetura-corporativa-redes`. *Framework Preset*: FastAPI (detectado). *Root
   Directory*: a raiz. Não altere *Build Command* (vem do `vercel.json`). **Ainda não clique em
   Deploy** se a tela permitir pular; caso o primeiro deploy rode, ele falhará sem banco — tudo bem.
2. **Criar o banco** — no projeto, aba **Storage** → *Create Database* → **Neon** (Serverless
   Postgres) → região próxima das funções (ex.: `Washington, D.C. (iad1)` ou `São Paulo (gru1)`) →
   conecte ao projeto marcando *Production* e *Preview*. A integração cria `DATABASE_URL` e
   `DATABASE_URL_UNPOOLED`, entre outras.
3. **Variáveis de ambiente** — *Settings → Environment Variables* (Production e Preview):
   - `ADMIN_USERNAME` e `ADMIN_PASSWORD` — primeiro administrador (só é criado com o banco vazio;
     use uma senha nova e forte e troque-a depois pelo portal);
   - `GEMINI_API_KEY` e/ou `OPENAI_API_KEY` — opcionais, para a IA.
4. **Deploy** — *Deployments → Redeploy* (ou um push na `main`). No log do build aparece o
   `vite build`; nos *Runtime Logs* da primeira requisição aparecem `Running upgrade -> 0001` e
   `Usuário administrador 'admin' criado.`
5. **Verificar** — abra `https://<projeto>.vercel.app/api/health` (deve responder
   `{"status":"ok"}`) e depois a raiz, entrando com o administrador.
6. **Carregar o cadastro** — no portal, com perfil editor ou admin: **Planilha → Importar
   planilha** → arquivo `.csv` → conferir a prévia → **Substituir e importar**
   (ver "Carga e manutenção do cadastro"). Alternativa, dados do portal antigo pela linha de
   comando, na sua máquina com o repositório clonado:
   ```bash
   cd backend && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
   export DATABASE_URL='<valor de DATABASE_URL_UNPOOLED copiado da Vercel/Neon>'
   python -m app.cli import-firestore
   ```
7. **Domínio próprio** (opcional) — *Settings → Domains*. Nada muda na aplicação: a checagem de
   origem usa o host da própria requisição.

Previews: cada branch recebe uma URL própria. Se quiser um banco separado por preview, ative a
criação de *branches* do Neon por deploy de preview na integração; caso contrário, previews usam
o mesmo banco da produção.

Plano: o Hobby da Vercel é para uso pessoal/não comercial; para uso na empresa, use o Pro.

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
docker compose exec app python -m app.cli export-csv /tmp/arquitetura.csv     # planilha
docker compose exec app python -m app.cli export-json /tmp/backup.json        # tudo, com imagens
docker compose cp app:/tmp/backup.json .
```

## Carga e manutenção do cadastro

A **planilha** é o formato de cadastro e também define o desenho do mapa (formato em
[`05-arquitetura-como-codigo.md`](./05-arquitetura-como-codigo.md)). Estrutura: **camada** (Group) →
**bloco** opcional → **componente** (Category, uma caixa no mapa) → **sistema** (com a ficha) e **tags**.
Só `admin` e `editor` alteram; `viewer` só lê.

| Situação | Como fazer | Efeito |
|----------|------------|--------|
| Carga completa ou mudança grande | **Planilha → Exportar planilha**, editar, **Importar planilha** (prévia antes de aplicar) | substitui camadas, componentes, sistemas e tags; projeto, casos de uso e cores das tags ficam |
| Começar do zero | **Planilha → Baixar modelo vazio** | modelo com todas as colunas e uma linha de exemplo |
| Mudar o desenho | colunas de layout na planilha (Group Zone/Style/Row/Column/Width/Height/Columns, Block, Category Width/Height) e reimportar | o mapa é refeito na hora |
| Cadastrar ou ajustar um sistema | no mapa: selecione o componente → **Adicionar sistema em …**; ou clique no sistema → **Editar** (mover, excluir) | grava na hora e sai na próxima exportação |
| Ajustes de camada, componente e tags | **Edit** (área de manutenção) | grava na hora; conflito avisado se outra pessoa salvou antes |
| Outra arquitetura | **Edit → Nova arquitetura** (admin): baixar backup, digitar `APAGAR TUDO`, apagar; depois importar a nova planilha | cadastro, casos de uso, imagens e configurações apagados; usuários ficam |

Linha de comando (dentro do container ou com `DATABASE_URL` apontando para o banco):
`import-csv planilha.csv`, `export-csv saida.csv`, `template modelo.csv`, `export-json backup.json`.

**Produção (04/12/2026):** a carga é a `planilha-v2.csv`, gerada a partir da planilha do time e do
desenho antigo (ver `docs/STATUS.md`).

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
- Os acentos corrompidos (`�`) vieram de uma importação antiga com codificação errada; a importação
  da planilha restaura a maioria automaticamente.
