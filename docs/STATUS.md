# Status do projeto

**Atualizado em:** 04/12/2026 · **Versão:** 1.1 (ver [`CHANGELOG.md`](../CHANGELOG.md)) · **Próxima:** v2 planejada

## Resumo

O portal **Arquitetura Cross Domain** foi refeito como monolito FastAPI + PostgreSQL, sem Firebase,
no repositório `jpjconti/arquitetura-corporativa-redes`. Está publicado na Vercel com banco Neon.
O cadastro de produção ainda está **vazio**: o arquivo de carga completa está pronto, falta importar.

| Área | Situação |
|------|----------|
| Código | `main` estável; CI verde (backend, frontend, imagem Docker) |
| Testes | 24 testes de backend contra Postgres real; lint e build do frontend limpos |
| Produção | Vercel (FastAPI como função + frontend no CDN) com Neon Postgres; deploy automático a cada push na `main` |
| Dados de produção | vazio — **carga pendente** (ver "Próximos passos") |
| Portal antigo | `arquitetura-redes.vercel.app` (Firebase) continua no ar; desligar depois da validação |
| Documentação | requisitos, fichas, ADRs 001–006, design system, operação e este status atualizados |

## Ambientes

| Ambiente | Onde | Banco | Observações |
|----------|------|-------|-------------|
| Produção | projeto Vercel ligado à `main` | Neon (integração do Marketplace; `DATABASE_URL` e `DATABASE_URL_UNPOOLED`) | variáveis `ADMIN_USERNAME`/`ADMIN_PASSWORD` definidas pelo time; IA opcional (`GEMINI_API_KEY`/`OPENAI_API_KEY`) |
| Previews | uma URL por branch na Vercel | mesmo Neon da produção (sem *branching*) | cuidado com cargas em preview: afetam a produção |
| Local / container | `docker compose up -d --build` | Postgres 16 do compose | igual à produção, sem as adaptações da Vercel |

## Dados e mapa

Carga pronta: **`carga-completa.acd.yaml`**, gerado da planilha do time (`planilha-atualizada.csv`,
que passa a ser a base de manutenção) em 03/12/2026.

| Item | Quantidade |
|------|-----------:|
| Macro camadas | 12 |
| Componentes (categorias) | 122 |
| Sistemas | 175 |
| Tags | 10 |
| Caixas do mapa E2E | 158 elementos, 121 componentes, 18 relações |
| Componentes do mapa ligados a categorias (`portal:`) | 103 de 121 |
| Componentes do mapa com sistemas após a carga | 42 |
| Categorias fora do mapa | 1 — `SECURITY TESTING` (sem caixa no desenho) |

Tratamentos aplicados na conversão: 78 palavras com acento restaurado; 3 linhas repetidas descartadas
(Spark e Huawei Object Storage em categorias de dados, SmartOSS em Resource Performance); 25 categorias
por domínio em Automated Resource (5 tipos × Fixed, RAN, Core & Plataformas, Transport, Cloud), no lugar
de 5 genéricas.

## Funcionalidades

| Ficha | Funcionalidade | Status |
|-------|----------------|--------|
| FT-01 / FT-02 | Login, sessões, perfis e usuários | implementado |
| FT-03 | Mapa E2E (Auto, níveis 0/1/2, lista em Macro camadas, links diretos) | implementado — visual revisado em 03/12 |
| FT-04 | Camadas de leitura do mapa | descontinuado (retirado a pedido) |
| FT-05 | Código do modelo E2E com versões (em Editar) | implementado |
| FT-06 | Arquitetura como código, CSV e carga completa pela planilha | implementado |
| FT-07 a FT-14 | Visões por camada, heatmap/flow map, C4, casos de uso, tags, busca, editor, exportação | implementado (herdado do portal antigo) |
| FT-15 | Persistência, concorrência, auditoria, migração | implementado |
| FT-16 | RAG e IA (opcional, chaves no servidor) | implementado; depende das chaves em produção |

Requisitos planejados: RF-035 (casos de uso desenhados como caminhos sobre o mapa).

## Decisões registradas

| ADR | Decisão |
|-----|---------|
| [001](./adr/ADR-001-monolito-fastapi-postgres.md) | Monolito FastAPI + Postgres, sem Firebase |
| [002](./adr/ADR-002-modelo-yaml-proprio.md) | Modelo E2E em YAML próprio |
| [003](./adr/ADR-003-sessao-cookie.md) | Sessão por cookie HttpOnly |
| [004](./adr/ADR-004-deploy-vercel-neon.md) | Vercel + Neon (Google Cloud avaliado e descartado) |
| [005](./adr/ADR-005-carga-por-planilha.md) | Carga completa pela planilha CSV |
| [006](./adr/ADR-006-pagina-inicial-mapa.md) | Página inicial com o mapa sem painéis; paleta e tipografia |

Decisões do time em 03/12/2026: categorias **separadas por domínio** em Automated Resource; **tags da
planilha mantidas como estão** (inclusive sistemas com as 10 tags).

## v2 planejada — cadastro por planilha que desenha o mapa

O time decidiu em 04/12/2026 abandonar o modelo YAML: a planilha CSV passa a coordenar o desenho.
Plano completo em [`plano/PLANO-v2-cadastro-por-planilha.md`](./plano/PLANO-v2-cadastro-por-planilha.md),
decisão proposta em [ADR-007](./adr/ADR-007-desenho-pela-planilha.md), requisitos RF-100 a RF-131 e
RNF-060 a RNF-062 (`planejado`). Escopo: manter só as tags Fixo, Móvel, Core e Transporte; remover as
relações do mapa; adicionar e editar sistemas pelo mapa; ficha completa do sistema; ferramenta
genérica (apagar tudo e desenhar outra arquitetura). Decisões D1–D5 aguardando o time.

Com isso, a carga do `carga-completa.acd.yaml` (formato v1) perde urgência: a carga de produção
passa a ser a planilha v2 gerada na fase F3.

## Próximos passos

1. Responder as decisões D1–D5 do plano v2 e aceitar o ADR-007; então executar as fases F1–F7.
   (Opcional, para uso imediato: carregar o `carga-completa.acd.yaml` v1 em **Código → Importar**.)
2. Conferir o mapa: componentes em rosa na lista Macro camadas são lacunas reais (sem sistemas).
3. Decidir se `SECURITY TESTING` ganha uma caixa no mapa (camada Automated Testing).
4. Cadastrar os usuários do time (editor/leitura) e trocar a senha do administrador inicial.
5. Validar com o time e desligar o portal antigo (Firebase); a senha usada no portal antigo deve ser
   considerada exposta e trocada onde mais for usada.
6. Avaliar o plano Pro da Vercel para uso corporativo e o *branching* do Neon para previews.

## Pontos de atenção

- Repositório sem arquivo `LICENSE`, embora o código declare Apache-2.0 nos cabeçalhos SPDX.
- Bloqueio de tentativas de login é por instância na Vercel.
- Imagens enviadas pelo portal: até 4 MB na Vercel (8 MB no container).
- `import-firestore` (dados do portal antigo) só roda de uma máquina com acesso ao Firestore; com a
  carga pela planilha, deixou de ser necessário.
