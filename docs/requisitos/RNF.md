# Requisitos não funcionais

| Id | Categoria | Requisito | St | Verificação |
|----|-----------|-----------|----|-------------|
| RNF-001 | Implantação | Um único container (FastAPI + build do React) mais um Postgres; sobe com `docker compose up`. | implementado | `docker-compose.yml`, job `docker` do CI |
| RNF-002 | Implantação | Migrações aplicadas automaticamente na subida do container (`alembic upgrade head`). | implementado | `Dockerfile` |
| RNF-003 | Dependências | Nenhuma dependência de Firebase ou serviço Google em tempo de execução; IA é opcional. | implementado | `package.json`, `requirements.txt` |
| RNF-004 | Dados | PostgreSQL 16 como banco único; esquema versionado por Alembic. | implementado | `backend/alembic/` |
| RNF-005 | Implantação | Alternativa serverless na **Vercel**: FastAPI como Vercel Function (Fluid compute), frontend promovido ao CDN, Postgres pelo Marketplace (Neon) com conexão em pool, migrações na inicialização com trava (advisory lock). | implementado | `vercel.json`, `pyproject.toml`, `docs/07-operacao.md` |
| RNF-006 | Implantação | A conexão com o banco aceita URLs `postgres://`/`postgresql://` (formato do Neon/Vercel) e funciona atrás de PgBouncer em modo de transação (sem prepared statements). | implementado | `test_database_url_normalization` |
| RNF-010 | Segurança | Senhas com Argon2; sessões guardadas como SHA-256 do token; cookie HttpOnly, SameSite=Lax, `Secure` configurável. | implementado | `security.py`, testes de login |
| RNF-011 | Segurança | Escritas em `/api` vindas de outra origem são recusadas (403). | implementado | `test_cross_origin_write_blocked` |
| RNF-012 | Segurança | Chaves de IA e credenciais só em variáveis de ambiente do servidor; nada sensível no bundle do frontend. | implementado | revisão de código |
| RNF-013 | Segurança | Cabeçalhos `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` em todas as respostas. | implementado | `main.py` |
| RNF-014 | Segurança | Chaves de configuração herdadas sensíveis (`accessPassword`) nunca são persistidas. | implementado | `test_landscape_roundtrip` |
| RNF-020 | Desempenho | Mapa com 150+ caixas e 150+ sistemas mantém pan/zoom fluido: desenho SVG imperativo, troca de nível por classe CSS. | implementado | manual |
| RNF-021 | Desempenho | Imagens carregadas sob demanda, fora do JSON principal. | implementado | `api.ts` |
| RNF-030 | Responsividade | Todas as telas utilizáveis de 360 px a 1920 px; navegação lateral vira gaveta abaixo de 768 px e começa fechada no celular. | implementado | `docs/06-design-system.md` |
| RNF-031 | Responsividade | Mapa E2E com pinça, arrastar com um dedo e controles de zoom de 44 px no celular. | implementado | `E2EMap.tsx` |
| RNF-032 | Acessibilidade | Foco visível, rótulos ARIA em controles de ícone, `prefers-reduced-motion` respeitado nas animações do mapa. | parcial | revisão |
| RNF-040 | Manutenibilidade | Backend coberto por pytest contra Postgres real; CI roda lint, testes, build do frontend e da imagem. | implementado | `.github/workflows/ci.yml` |
| RNF-041 | Manutenibilidade | Contrato `LandscapeData` preservado: o frontend migrou do Firebase sem mudar `useLandscape`. | implementado | `services/api.ts` |
| RNF-042 | Interoperabilidade | Planilha com colunas reconhecidas pelo cabeçalho; planilhas antigas (10 colunas) continuam importáveis. *O formato `acd/v1` foi removido na v2.* | implementado | `test_legacy_ten_column_sheet_still_imports` |
| RNF-050 | Idioma | Interface e mensagens de erro em português (pt-BR). | implementado | revisão |
| RNF-051 | Observabilidade | `GET /api/health` verifica o banco; logs estruturados no stdout do container. | implementado | `main.py` |
| RNF-052 | Backup | Backup por `pg_dump`, pela planilha exportada e pelo backup JSON completo (`GET /api/export/backup`, `export-json`). | implementado | `docs/07-operacao.md` |

## v2

| Id | Categoria | Requisito | St | Verificação |
|----|-----------|-----------|----|-------------|
| RNF-060 | Generalidade | Nenhum texto, dado, semente ou regra específica do domínio de redes no código; títulos e rodapé vêm das configurações do projeto. | implementado | revisão + teste com arquitetura de outro domínio |
| RNF-061 | Generalidade | Apagar tudo e importar outra planilha produz um desenho legível sem ajuste manual (layout automático quando faltam colunas de layout). | implementado | teste ponta a ponta com `examples/` |
| RNF-062 | Desempenho | Desenho de até 300 componentes e 2.000 sistemas sem travar a navegação (zoom e pan fluidos). | parcial (validado com 147 componentes e 176 sistemas) | medição com planilha sintética |
