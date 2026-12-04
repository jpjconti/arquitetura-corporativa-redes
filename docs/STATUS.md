# Status do projeto

**Atualizado em:** 04/12/2026 · **Versão:** 2.0 (ver [`CHANGELOG.md`](../CHANGELOG.md))

## Resumo

O portal é um monolito FastAPI + PostgreSQL, sem Firebase, no repositório
`jpjconti/arquitetura-corporativa-redes`, publicado na Vercel com banco Neon. Na **v2** a **planilha
CSV passou a ser a fonte única**: cadastra camadas, componentes e sistemas, traz a ficha de cada
sistema e define o desenho do mapa. Não há mais modelo YAML. A ferramenta é genérica: apagar tudo e
importar outra planilha desenha outra arquitetura.

| Área | Situação |
|------|----------|
| Código | `main` com a v2; CI (lint, 25 testes de backend contra Postgres, build do frontend e da imagem) |
| Produção | Vercel + Neon; deploy automático a cada push na `main`; migração `0002` aplicada sozinha na inicialização |
| Dados de produção | **carga pendente**: importar `planilha-v2.csv` (ver "Próximos passos") |
| Portal antigo | `arquitetura-redes.vercel.app` (Firebase) continua no ar; desligar depois da validação |
| Documentação | requisitos, fichas (FT-01 a FT-18), ADRs 001–007, plano v2, design system, operação e este status |

## Ambientes

| Ambiente | Onde | Banco | Observações |
|----------|------|-------|-------------|
| Produção | projeto Vercel ligado à `main` | Neon (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`) | `ADMIN_USERNAME`/`ADMIN_PASSWORD` definidos pelo time; IA opcional |
| Previews | uma URL por branch | mesmo Neon da produção | cargas em preview afetam a produção |
| Local / container | `docker compose up -d --build` | Postgres 16 do compose | igual à produção |

## Dados

Arquivo de carga: **`planilha-v2.csv`** (gerado em 04/12/2026 a partir da planilha do time e do desenho
antigo; reproduz o mapa atual). Passa a ser a planilha de manutenção.

| Item | Quantidade |
|------|-----------:|
| Camadas | 14 (12 + External Domains + barramento Data Source & Consumers, estilo barra) |
| Componentes | 147 (122 do cadastro + 25 caixas que só existiam no desenho) |
| Sistemas | 175 |
| Tags | 4 — Fixo, Móvel, Core, Transporte |
| Ficha dos sistemas | colunas criadas; conteúdo (para que serve, acesso, responsável…) **a preencher** |

Mudanças em relação ao cadastro anterior: 7 categorias de controladores passaram de Automated Network
Provisioning para Automated Resource (onde são desenhadas); Edge & Closed Loop virou bloco dentro de
Service Provisioning; cada caixa que juntava várias categorias virou uma caixa por categoria;
SECURITY TESTING passou a aparecer no mapa; 6 tags removidas (decisão D1).

## Funcionalidades

| Ficha | Funcionalidade | Status |
|-------|----------------|--------|
| FT-01 / FT-02 | Login, sessões, perfis e usuários | implementado |
| FT-03 | Mapa desenhado pela planilha (zonas, estilos, blocos, níveis 0/1/2, Macro camadas) | implementado (v2) |
| FT-04 | Camadas de leitura | descontinuado |
| FT-05 | Editor do modelo YAML | descontinuado (v2) |
| FT-06 | Planilha: exportar, importar, modelo vazio | implementado (v2) |
| FT-07 a FT-14 | Visões por camada, heatmap/flow map, C4, casos de uso, tags, busca, editor, exportação | implementado |
| FT-15 | Persistência, concorrência, auditoria, migração | implementado |
| FT-16 | RAG e IA (usa a ficha dos sistemas) | implementado; depende das chaves em produção |
| FT-17 | Ficha do sistema e edição pelo mapa | implementado (v2) |
| FT-18 | Ferramenta genérica e Nova arquitetura | implementado (v2) |

Planejado: RF-035 (casos de uso como caminhos sobre o mapa). Parcial: RNF-062 (desempenho validado
com 147 componentes e 175 sistemas; meta de 300/2.000 não medida).

## Decisões registradas

| ADR | Decisão |
|-----|---------|
| [001](./adr/ADR-001-monolito-fastapi-postgres.md) | Monolito FastAPI + Postgres, sem Firebase |
| [002](./adr/ADR-002-modelo-yaml-proprio.md) | Modelo E2E em YAML — **substituída** pelo ADR-007 |
| [003](./adr/ADR-003-sessao-cookie.md) | Sessão por cookie HttpOnly |
| [004](./adr/ADR-004-deploy-vercel-neon.md) | Vercel + Neon (Google Cloud avaliado e descartado) |
| [005](./adr/ADR-005-carga-por-planilha.md) | Carga completa pela planilha (ampliada pelo ADR-007) |
| [006](./adr/ADR-006-pagina-inicial-mapa.md) | Página inicial com o mapa sem painéis; paleta e tipografia |
| [007](./adr/ADR-007-desenho-pela-planilha.md) | O desenho vem da planilha (D1–D5) |

## Próximos passos

1. **Carregar a produção**: com perfil editor ou admin, **Planilha → Importar planilha** →
   `planilha-v2.csv` → conferir a prévia → **Substituir e importar**.
2. Preencher, nas configurações (engrenagem), etiqueta do ambiente, equipe, diretrizes e contato —
   os textos que antes estavam fixos no código (incluindo os e-mails de contato) agora são do projeto.
3. Preencher a ficha dos sistemas (pela planilha ou pelo mapa), começando pelos mais usados.
4. Cadastrar os usuários do time e trocar a senha do administrador inicial.
5. Validar com o time e desligar o portal antigo (Firebase).
6. Avaliar o plano Pro da Vercel e o *branching* do Neon para previews.

## Pontos de atenção

- A importação da planilha **substitui** camadas, componentes, sistemas e tags: exporte antes.
- Repositório sem arquivo `LICENSE`, embora o código declare Apache-2.0.
- Bloqueio de tentativas de login é por instância na Vercel; imagens até 4 MB na Vercel.
- Layout das camadas é editado pela planilha (não há arrastar no mapa).
