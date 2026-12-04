# Modelo de dados (PostgreSQL)

Esquema criado pela migração `backend/alembic/versions/0001_esquema_inicial.py`.

```
users 1───* sessions
groups 1───* categories 1───* tools *───* tags   (via tool_tags)
use_cases
project_settings (linha única id=1: configurações + revisão)
assets (imagens e JSON do construtor C4, por ref)
architecture_model_versions *───1 users (autor)
audit_log *───1 users
```

| Tabela | Colunas principais | Observações |
|--------|--------------------|-------------|
| `users` | id, username (único), name, password_hash, role (`admin`/`editor`/`viewer`), is_active, last_login_at | Argon2 |
| `sessions` | token_hash (PK, SHA-256), user_id, expires_at, user_agent | sessões expiradas são limpas no login |
| `project_settings` | id=1, data (JSONB), revision | `data` = `LandscapeSettings` sem chaves proibidas |
| `groups` | id (texto), title, description, size, mermaid_code, image_ref, position; **layout (v2):** zone, style, grid_row, grid_col, grid_w, grid_h, inner_cols | nível 0 |
| `categories` | id, group_id → groups (cascade), title, description, size, position; **layout (v2):** block, block_cols, span_w, span_h | nível 1 (uma caixa no mapa) |
| `tools` | id, category_id → categories (cascade), name, description, website, logo_url, is_custom_logo, stars, position; **ficha (v2):** purpose, usage, access_url, access_instructions, owner, contact, lifecycle, docs_links (JSONB), vendor | nível 2 |
| `tags` | id, name, color, position | |
| `tool_tags` | tool_id, tag_id, position (PK composta) | ordem das tags do sistema |
| `use_cases` | id, title, description, mermaid_code, image_ref, position | |
| `assets` | id (`e2e_main`, `e2e_c4_json`, `group_<id>`, `usecase_<id>`), content, size_bytes | conteúdo referenciado como `ref:<id>` |
| `architecture_model_versions` | model (`e2e`), version, yaml, comment, author_id, created_at | histórico do modelo YAML da v1; sem uso desde a v2 |
| `map_elements` | id, parent_id, position, kind (`zone`/`layer`/`block`/`box`/`actor`/`spacer`), name, description, at (JSONB `[x,y,w,h]`), cols, span, rows, category_ids (JSONB); **v2.2:** group_id, source_id, target_id, style (JSONB); kinds `text`, `shape`, `link` | desenho do mapa (RF-140, RF-150) |
| `map_versions` | id, comment, elements (JSONB), author, created_at | versões do desenho (RF-155), até 50 |
| `audit_log` | user_id, action, detail (JSONB), created_at | |

**Ids** continuam sendo strings geradas no cliente (`g_…`, `c_…`, `t_…`, `tag_…`, `uc_…`) para
compatibilidade com exportações antigas. **`position`** guarda a ordem dos arrays do frontend.

## Mapeamento JSON ↔ tabelas

| `LandscapeData` | Tabela | Campos |
|-----------------|--------|--------|
| `settings` | `project_settings.data` | todos, exceto `accessPassword` e `updatedAt` |
| `groups[]` | `groups` | `mermaidCode` → `mermaid_code`, `imageUrl` → `image_ref` |
| `categories[]` | `categories` | `groupId` → `group_id` |
| `tools[]` | `tools` + `tool_tags` | `categoryId`, `logoUrl`, `isCustomLogo`, `tagIds[]` |
| `tags[]` | `tags` | |
| `useCases[]` | `use_cases` | |

## Migrações

| Revisão | Conteúdo |
|---------|----------|
| `0001` | esquema inicial |
| `0002` | v2: layout do mapa em `groups`/`categories` e ficha do sistema em `tools` (só colunas opcionais) |
| `0003` | v2.1: tabela `map_elements` (desenho exato) |
| `0004` | v2.2: conexões, estilo e camada ligada em `map_elements`; tabela `map_versions` |
