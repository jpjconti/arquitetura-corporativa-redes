# FT-02 · Administração de usuários

**Status:** implementado (troca da própria senha só pela API) · **Requisitos:** RF-007, RF-008, RF-009, RF-011 · **Perfis:** admin

## Objetivo
Permitir que administradores deem e retirem acesso sem mexer no banco.

## Comportamento
- Botão "Usuários" no cabeçalho (só admin) abre o painel: criar (usuário, nome, senha ≥ 10, perfil),
  mudar perfil, redefinir senha, desativar/reativar. Mostra último acesso.
- Desativar ou redefinir senha encerra as sessões abertas da conta.
- O admin não pode rebaixar nem desativar a si mesmo.
- CLI: `python -m app.cli create-user <usuario> --role admin|editor|viewer` (cria ou redefine).

## Onde está no código
| Camada | Arquivos |
|--------|----------|
| Frontend | `src/components/UsersPanel.tsx`, `src/services/api.ts` (`listUsers`, `createUser`, `updateUser`) |
| Backend | `app/routers/users.py`, `app/cli.py` |
| API | `GET/POST /api/users`, `PATCH /api/users/{id}` |

## Critérios de aceite
- [x] Senha curta é recusada (422).
- [x] Editor recebe 403 ao listar usuários.
- [x] Admin não consegue se rebaixar (400).

## Testes
`test_user_admin`, `test_users_list_forbidden_for_editor`.

## Pendências e ideias
- Tela "Minha conta" para trocar a própria senha (RF-011).
