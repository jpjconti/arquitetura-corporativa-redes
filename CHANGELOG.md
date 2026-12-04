# Changelog

Mudanças relevantes do portal. Ids de requisito em `docs/requisitos/`, decisões em `docs/adr/`.
Estado atual do projeto em [`docs/STATUS.md`](docs/STATUS.md).

## 1.1 — 03/12/2026

### Adicionado
- **Deploy na Vercel** com Neon Postgres (RNF-005, RNF-006, ADR-004): `index.py`, `vercel.json`,
  `.python-version`, migração na inicialização com trava no banco, URL `postgres://` aceita,
  prepared statements desligados para o pooler.
- **Carga completa pela planilha CSV** (RF-049, ADR-005): **Código → Importar código ou planilha**
  aceita `.yaml` ou `.csv`; acentos quebrados restaurados; sistemas repetidos descartados; prévia
  com relatório (inclui cobertura do mapa). CLI `csv-to-code` e `import-code` com CSV.
- Lista **Macro camadas** na barra lateral ligada ao mapa (camada → bloco → componente, com
  cobertura) (RF-026).
- Editor do código do modelo em **Editar → Mapa E2E** (validar, salvar versão, descartar,
  download, histórico) (RF-031, RF-036).
- Dica ao passar o mouse nas caixas do mapa (descrição e sistemas ou lacuna).
- Categorias por domínio em Automated Resource no modelo do mapa.
- Documentos `docs/STATUS.md`, `CHANGELOG.md` e ADR-004 a ADR-006.

### Alterado
- Página inicial: card do projeto no topo e mapa E2E em modo Auto em toda a largura (ADR-006).
- Visual do mapa: paleta clara, índigo só em seleção e foco; escala tipográfica única; nível 2
  uniforme ("Nenhum sistema cadastrado", "N sistemas · aproxime para ver").
- Importação sem seção `project` mantém os dados atuais do projeto.
- `requirements.txt` na raiz passa a ser a lista única de dependências de produção.
- Cabeçalho SPDX em todos os arquivos de código.

### Removido
- Painel Inspetor/Código à direita do mapa.
- Barra de camadas de leitura (Estrutura, Cobertura, Obsolescência, Domínio) — RF-030 descontinuado.

### Corrigido
- Caixa `resource-adapters`: título com vírgulas na lista `portal:` era quebrado; agora entre aspas.
- Caixa *Service › Fault* ligada a `SERVICE FAULT`; *NFV Orchestration* também a `NFV ORCHESTRATION`.
- Texto duplicado na barra vertical "Data Source & Consumers" e setas internas na visão geral.
- Tags de linhas repetidas descartadas não são mais criadas na carga.
- CI: lint deixou de verificar migrações geradas (`alembic/versions`).

## 1.0 — 03/12/2026

- Monolito FastAPI + PostgreSQL em um container, substituindo o Firebase (ADR-001).
- Login com usuários no banco, Argon2, sessão por cookie HttpOnly, perfis admin/editor/leitura
  (ADR-003).
- Mapa E2E gerado de YAML (`architecture/e2e.arch.yaml`) com zoom, níveis 0/1/2 e versões (ADR-002).
- Arquitetura como código (`acd/v1`) e CSV completo das camadas e do mapa.
- Migração dos dados do Firestore pela CLI (`import-firestore`).
- Documentação para desenvolvimento com agentes (`AGENTS.md`, requisitos, fichas, design system).
