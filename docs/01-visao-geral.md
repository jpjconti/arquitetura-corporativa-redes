# Visão geral

O **Portal de Arquitetura Cross Domain** cataloga e desenha a arquitetura de redes e sistemas da
organização. Arquitetos mantêm o mapa; times de engenharia, produto e operação consultam onde cada
sistema vive, com quem conversa e por qual interface.

## Glossário

| Termo | Significado | No código |
|-------|-------------|-----------|
| Macro camada (nível 0) | Grande bloco da arquitetura, ex.: *Automated Assurance* | `Group` / `groups` |
| Componente (nível 1) | Capacidade dentro da camada, ex.: *Order Management*. Também chamado subcamada ou categoria | `Category` / `categories` |
| Sistema (nível 2) | Produto ou ferramenta que implementa um componente, ex.: *HPSD - SOM* | `Tool` / `tools` |
| Tag (classificação) | Rótulo transversal; na arquitetura atual: Fixo, Móvel, Core, Transporte | `Tag` / `tags` |
| Bloco | Agrupador opcional de componentes dentro da camada, ex.: *SOM*, *Autonomous Domain RAN* | `categories.block` |
| Zona | Moldura que agrupa camadas no mapa, ex.: *Cross Domain* | `groups.zone` |
| Ficha do sistema | O que é, para que serve, como é usado, como acessar, responsável, ciclo de vida, documentação, fornecedor | colunas de `tools` |
| Planilha | Formato de cadastro: camadas, componentes, sistemas, tags e layout do mapa | `app/sheet.py` |
| Caso de uso | Fluxo de negócio documentado com diagrama | `UseCase` / `use_cases` |
| Lacuna | Componente sem nenhum sistema cadastrado | calculado |

## Visões do portal

| Visão | O que mostra | Ficha |
|-------|--------------|-------|
| Arquitetura E2E | Card do projeto + mapa desenhado pela planilha (modo Auto, níveis 0/1/2); lista em Macro camadas; ficha do sistema ao clicar | FT-03, FT-17 |
| Macro camadas | Por camada: componentes (lista/cards e matriz de tags), heatmap, flow map, C4 | FT-07, FT-08, FT-09 |
| Casos de uso | Fluxos com Mermaid ou imagem | FT-10 |
| Classificações | Relatório por tag | FT-11 |
| Documentação | Guia conceitual embutido | FT-14 |
| Editor | Manutenção do cadastro, planilha e Nova arquitetura (editor/admin) | FT-13, FT-06, FT-18 |

## Perfis

| Perfil | Pode |
|--------|------|
| Leitura | ver tudo, abrir fichas, exportar a planilha e imagens, usar o assistente RAG |
| Editor | o que leitura faz + editar cadastro, adicionar/editar/mover/excluir sistemas pelo mapa, importar planilha (carga completa) |
| Admin | o que editor faz + administrar usuários e iniciar uma nova arquitetura |

## O que mudou em relação ao portal anterior

| Antes (Firebase) | Agora (v1.x) |
|------------------|------------|
| Firestore com regras de leitura e escrita públicas | Postgres atrás de uma API que exige login |
| Senha fixa no JavaScript publicado | Usuários no banco, Argon2, sessões por cookie HttpOnly, perfis |
| Chave do Gemini embutida no navegador | Chaves só no servidor |
| E2E como imagem estática | Mapa desenhado a partir da planilha, com zoom semântico e níveis 0/1/2 |
| Documento único sem controle de concorrência | Tabelas relacionais, revisão e conflito, auditoria |
| Deploy na Vercel divergente do GitHub | Deploy a partir do repositório: container (Docker Compose) ou Vercel + Neon |
| Carga manual item a item | Carga completa pela planilha CSV, com prévia e relatório; sistemas também pelo mapa |
