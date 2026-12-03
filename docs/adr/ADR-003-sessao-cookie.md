# ADR-003 · Sessão por cookie HttpOnly

**Status:** aceita · **Data:** 03/12/2026

## Decisão
Login cria token aleatório (256 bits) em cookie HttpOnly, SameSite=Lax, `Secure` configurável.
O banco guarda só o SHA-256, com expiração. Escritas de outra origem são recusadas por middleware.

## Motivos
- O navegador não acessa o token (mitiga XSS roubando credenciais).
- Revogação imediata (desativar usuário, trocar senha, logout) apagando a linha da sessão.
- Mesma origem: sem CORS nem armazenamento de JWT no `localStorage`.

## Consequências
- Cada requisição autenticada consulta a tabela `sessions` (barato com PK).
- SSO (OIDC) pode ser acrescentado criando a mesma sessão após o retorno do provedor.
