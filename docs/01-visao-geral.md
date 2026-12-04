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
| Tag (classificação) | Rótulo transversal: domínio (Fixa, Móvel, Transp., Core, Infra, Plataf.) ou status (OBSOLETO, Inception, Previsto, PJ em execução) | `Tag` / `tags` |
| Caso de uso | Fluxo de negócio documentado com diagrama | `UseCase` / `use_cases` |
| Modelo E2E | YAML que desenha o mapa ponta a ponta (caixas, layout, relações) | `architecture_model_versions` |
| Lacuna | Componente sem nenhum sistema cadastrado | calculado |
| Pacote `acd/v1` | A arquitetura inteira como código (YAML) | `app/bundle.py` |

## Visões do portal

| Visão | O que mostra | Ficha |
|-------|--------------|-------|
| Arquitetura E2E | Card do projeto + mapa navegável (modo Auto, níveis 0/1/2); lista em Macro camadas na barra lateral | FT-03 |
| Macro camadas | Por camada: componentes (lista/cards e matriz de tags), heatmap, flow map, C4 | FT-07, FT-08, FT-09 |
| Casos de uso | Fluxos com Mermaid ou imagem | FT-10 |
| Classificações | Relatório por tag | FT-11 |
| Documentação | Guia conceitual embutido | FT-14 |
| Editor | Manutenção do cadastro e do código do mapa E2E (editor/admin) | FT-13, FT-05 |

## Perfis

| Perfil | Pode |
|--------|------|
| Leitura | ver tudo, exportar código/CSV/imagens, usar o assistente RAG, validar o modelo E2E |
| Editor | o que leitura faz + editar cadastro, salvar o modelo E2E, importar código ou planilha (carga completa) |
| Admin | o que editor faz + administrar usuários |

## O que mudou em relação ao portal anterior

| Antes (Firebase) | Agora (v1.x) |
|------------------|------------|
| Firestore com regras de leitura e escrita públicas | Postgres atrás de uma API que exige login |
| Senha fixa no JavaScript publicado | Usuários no banco, Argon2, sessões por cookie HttpOnly, perfis |
| Chave do Gemini embutida no navegador | Chaves só no servidor |
| E2E como imagem estática | Mapa gerado de YAML, com zoom semântico e níveis 0/1/2 |
| Documento único sem controle de concorrência | Tabelas relacionais, revisão e conflito, auditoria |
| Deploy na Vercel divergente do GitHub | Deploy a partir do repositório: container (Docker Compose) ou Vercel + Neon |
| Carga manual item a item | Carga completa por pacote `acd/v1` ou pela planilha CSV, com prévia e relatório |
