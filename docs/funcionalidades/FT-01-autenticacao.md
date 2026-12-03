# FT-01 · Autenticação, sessão e perfis

**Status:** implementado · **Requisitos:** RF-001 a RF-006, RF-009, RF-010, RNF-010, RNF-011 · **Perfis:** todos

## Objetivo
Garantir que só pessoas autorizadas vejam a arquitetura e que só editores a alterem.

## Comportamento
- Ao abrir o portal, `AuthGate` consulta `GET /api/auth/me`. Sem sessão, mostra a tela de acesso
  (logo, "Arquitetura Cross Domain", usuário, senha, "Acessar portal"). Nada do cadastro é pedido antes.
- Login certo: cookie `acd_session` (HttpOnly, SameSite=Lax, `Secure` se `COOKIE_SECURE=true`),
  validade `SESSION_TTL_HOURS` (padrão 12). Login errado: "Usuário ou senha incorretos."
- 5 erros por usuário+IP em 15 min → 429 "Muitas tentativas…".
- Sessão expirada em qualquer chamada → volta à tela de acesso com aviso.
- Perfis: leitura (consulta, exporta, usa o RAG), editor (grava cadastro, modelo E2E, importa código),
  admin (editor + usuários). O botão "Edit" só entra em modo de edição para editor/admin; leitura vê
  "Entrar com outra conta" para trocar de conta sem sair.
- Cabeçalho mostra nome e perfil; botão Sair encerra a sessão no servidor.

## Onde está no código
| Camada | Arquivos |
|--------|----------|
| Frontend | `src/components/AuthGate.tsx`, `src/services/auth.ts`, `src/services/http.ts`, `App.tsx` (`isAuthenticated = canWrite()`) |
| Backend | `app/security.py`, `app/routers/auth.py`, `app/main.py` (`bootstrap`, middleware de origem) |
| API | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/password` |

## Critérios de aceite
- [x] Sem cookie, toda rota de dados responde 401.
- [x] O banco não guarda o token, só o hash.
- [x] Leitura recebe 403 ao tentar gravar.
- [x] Escrita com `Origin` de outro site recebe 403.

## Testes
`test_everything_requires_login`, `test_login_logout_and_me`, `test_login_throttle`, `test_viewer_cannot_write`, `test_cross_origin_write_blocked`.

## Pendências e ideias
- SSO corporativo (OIDC/Azure AD) como alternativa ao login local.
- Throttle em memória vale por processo; com várias réplicas, mover para o banco ou Redis.
