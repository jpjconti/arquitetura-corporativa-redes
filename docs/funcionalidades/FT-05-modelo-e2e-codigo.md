# FT-05 · (descontinuada) · Editor e versões do modelo E2E

**Status:** descontinuado na v2 (ADR-007: o desenho vem da planilha) · **Requisitos:** RF-031 a RF-034 (descontinuados) · **Perfis:** —

## Objetivo
Manter o desenho como código: mudar o E2E é editar texto, com validação, histórico e autoria.

## Comportamento
- Fica em **Editar → Mapa E2E · código do modelo** (primeiro card da área de edição), junto com o
  restante da manutenção do portal; o mapa da página inicial é só leitura.
- Editor YAML (fonte mono, fundo escuro). **Validar** (ou Ctrl+Enter) confere o modelo contra o
  cadastro atual: total de elementos, relações, componentes e quantos apontam para categorias que
  não existem. Erros aparecem com a linha. **Descartar** volta para a versão salva.
- **Salvar versão** (editor/admin) grava nova versão; se outra pessoa salvou antes → conflito (409)
  com o nome de quem salvou.
- **Histórico** lista versões (número, autor, data, comentário). **.yaml** baixa o modelo atual.
- Regras de validação: `elements` obrigatório; `id` único, só letras, números e hífen; `kind` em
  zone/layer/block/capability/actor; `at` com 4 números; elemento de primeiro nível precisa de `at`;
  relações só entre ids existentes. As mesmas regras rodam no navegador e no servidor.

## Onde está no código
| Camada | Arquivos |
|--------|----------|
| Frontend | `E2EModelEditor.tsx` (card em Editar), `engine.ts` (`buildModel`) |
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
