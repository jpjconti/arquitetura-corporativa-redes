# FT-17 · Ficha do sistema e edição pelo mapa

**Status:** implementado (v2) · **Requisitos:** RF-120, RF-121, RF-122 · **Perfis:** leitura (vê), editor/admin (cria, edita, move, exclui)

## Objetivo
Ao clicar num sistema, saber o que ele é, para que serve, como é usado e como acessá-lo; e permitir
cadastrar e manter sistemas direto pelo mapa, sem planilha nem código.

## Comportamento
- **Abrir a ficha**: clique na etiqueta do sistema no mapa (nível 2), num resultado da busca ou nas
  visões por camada. Painel à direita, sobre a tela; fecha com **Esc**, clique fora ou ✕.
- **Conteúdo**: nome; camada e componente (clicar leva o mapa até o componente); ciclo de vida e
  tags; **O que é**; **Para que serve**; **Como é usado**; **Como acessar** (botão "Abrir o sistema"
  com o link de acesso e as instruções); **Responsável**, **Contato** (e-mail vira link), **Fornecedor
  / produto**, **Site**; **Documentação** (links). Campo vazio aparece como "Não informado".
- **Ciclo de vida** (lista fixa): Em uso, Em implantação, Previsto, A descontinuar, Descontinuado.
- **Editor/admin**:
  - **Editar**: todos os campos, tags (botões liga/desliga) e o **componente** (mover o sistema).
  - **Excluir**: pede confirmação na própria ficha.
  - **Adicionar**: selecione um componente no mapa → **Adicionar sistema em …** → formulário vazio.
  - Nome obrigatório; não aceita nome repetido no mesmo componente.
- As mudanças gravam no banco (salvamento automático do cadastro, com detecção de conflito) e saem na
  planilha exportada.

## Onde está no código
| Camada | Arquivos |
|--------|----------|
| Frontend | `src/components/SystemDrawer.tsx`, `src/components/E2EArchitectureView.tsx` (botão Adicionar), `src/App.tsx` (estado e montagem), `src/types.ts` (`Tool`, `LIFECYCLE_LABEL`) |
| Backend | `app/models.py` (`tools`: purpose, usage, access_url, access_instructions, owner, contact, lifecycle, docs_links, vendor), `app/landscape.py` |

## Critérios de aceite
- [x] Clicar num sistema no nível 2 abre a ficha com os campos preenchidos.
- [x] Um sistema criado pelo mapa aparece no mapa e na planilha exportada.
- [x] Leitura não vê os botões de edição.

## Testes
`test_landscape_put_normalizes_style_and_lifecycle`; fluxo manual criar → exportar.

## Pendências e ideias
- Histórico de alterações por sistema (hoje: `audit_log` geral).
- Anexar diagramas ou prints à ficha.
