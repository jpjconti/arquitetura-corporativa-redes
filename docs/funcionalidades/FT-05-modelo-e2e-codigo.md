# FT-05 · Editor e versões do modelo E2E

**Status:** implementado · **Requisitos:** RF-031 a RF-035 · **Perfis:** leitura (pré-visualiza), editor/admin (salva)

## Objetivo
Manter o desenho como código: mudar o E2E é editar texto, com validação, histórico e autoria.

## Comportamento
- Aba "Código do modelo" no inspetor: editor YAML (fonte mono, fundo escuro).
- **Pré-visualizar** (ou Ctrl+Enter) redesenha o mapa localmente; erros aparecem com a linha.
- **Salvar versão** (editor/admin) grava nova versão; se outra pessoa salvou antes → conflito (409)
  com o nome de quem salvou.
- **Histórico** lista versões (número, autor, data, comentário). **.yaml** baixa o modelo atual.
- "Ver no código" no inspetor abre a aba de código.
- Regras de validação: `elements` obrigatório; `id` único, só letras, números e hífen; `kind` em
  zone/layer/block/capability/actor; `at` com 4 números; elemento de primeiro nível precisa de `at`;
  relações só entre ids existentes. As mesmas regras rodam no navegador e no servidor.

## Onde está no código
| Camada | Arquivos |
|--------|----------|
| Frontend | `E2EMap.tsx` (aba código), `engine.ts` (`buildModel`) |
| Backend | `app/architecture.py` (`validate`, `save_version`), `app/routers/architecture.py` |
| API | `GET/PUT /api/architecture/e2e`, `GET /api/architecture/e2e/versions[/{n}]`, `POST /api/architecture/e2e/validate`, `GET /api/architecture/e2e/export` |

## Critérios de aceite
- [x] Relação para id inexistente é recusada com mensagem clara.
- [x] Cada gravação incrementa a versão e registra o autor.

## Testes
`test_architecture_model_versions`, `test_viewer_cannot_write`.

## Pendências e ideias
- Restaurar uma versão anterior com um clique.
- Editor visual (arrastar caixas) que gera o YAML e, opcionalmente, abre pull request no Git.
- Casos de uso como caminhos sobre o mapa (RF-035).
