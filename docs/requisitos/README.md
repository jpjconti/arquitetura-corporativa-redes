# Requisitos

Esta pasta é a fonte de verdade do **que** o portal deve fazer. As fichas em
[`../funcionalidades/`](../funcionalidades/README.md) descrevem **como** cada grupo de requisitos
aparece para o usuário e onde está no código.

| Arquivo | Conteúdo |
|---------|----------|
| [RF.md](./RF.md) | Requisitos funcionais (`RF-xxx`) |
| [RNF.md](./RNF.md) | Requisitos não funcionais (`RNF-xxx`) |

## Convenções

- **Ids estáveis.** Um id nunca é reaproveitado. Requisito removido fica com status `descontinuado`.
- **Status:** `implementado`, `parcial`, `planejado`, `descontinuado`.
- **Prioridade (MoSCoW):** `M` deve ter, `S` deveria ter, `C` poderia ter, `W` não agora.
- **Origem:** `legado` (já existia no portal Firebase), `v1` (introduzido nesta refatoração),
  `pedido` (solicitação explícita do time).
- Cada requisito aponta para a funcionalidade (`FT-xx`) e para o teste que o cobre, quando houver.

## Fluxo para agentes

1. Leia o requisito e a ficha da funcionalidade.
2. Se o pedido muda comportamento, edite o requisito (ou crie um novo id) **antes** do código.
3. Implemente, escreva o teste e atualize o campo `Teste` e o status.
4. No PR, liste os ids tocados.
