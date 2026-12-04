# SPDX-License-Identifier: Apache-2.0
"""Modelo relacional que substitui o documento único do Firestore.

Antes: `landscapes/default` (um JSON com tudo) + `landscape_images/{id}`.
Agora: uma tabela por entidade, com chaves estrangeiras e ordem explícita (`position`).
Os ids continuam strings geradas no cliente (t_..., c_..., g_..., tag_..., uc_...)
para manter compatibilidade com o frontend e com exportações antigas.
"""

from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base

JsonType = JSON().with_variant(JSONB(), "postgresql")


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


# --- Usuários e sessões -----------------------------------------------------------------


class User(TimestampMixin, Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(160), default="")
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(16), default="viewer")  # admin | editor | viewer
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class UserSession(Base):
    __tablename__ = "sessions"

    # Guardamos só o SHA-256 do token; o token em si vive apenas no cookie do navegador.
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    user_agent: Mapped[str] = mapped_column(String(255), default="")

    user: Mapped[User] = relationship()


# --- Landscape ----------------------------------------------------------------------------


class ProjectSettings(Base):
    """Linha única (id=1) com as configurações do projeto (LandscapeSettings)."""

    __tablename__ = "project_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    data: Mapped[dict] = mapped_column(JsonType, default=dict)
    revision: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Group(TimestampMixin, Base):
    __tablename__ = "groups"

    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    mermaid_code: Mapped[str | None] = mapped_column(Text, nullable=True)
    image_ref: Mapped[str | None] = mapped_column(Text, nullable=True)
    position: Mapped[int] = mapped_column(Integer, default=0)
    # Layout no mapa (RF-111). Tudo opcional: sem valores, o desenho é automático.
    zone: Mapped[str | None] = mapped_column(String(120), nullable=True)  # moldura que agrupa camadas
    style: Mapped[str | None] = mapped_column(String(16), nullable=True)  # layer | external | bar
    grid_row: Mapped[int | None] = mapped_column(Integer, nullable=True)  # grade da página: 12 colunas
    grid_col: Mapped[int | None] = mapped_column(Integer, nullable=True)
    grid_w: Mapped[int | None] = mapped_column(Integer, nullable=True)
    grid_h: Mapped[int | None] = mapped_column(Integer, nullable=True)
    inner_cols: Mapped[int | None] = mapped_column(Integer, nullable=True)  # colunas dentro da camada


class Category(TimestampMixin, Base):
    __tablename__ = "categories"

    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    group_id: Mapped[str] = mapped_column(ForeignKey("groups.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    position: Mapped[int] = mapped_column(Integer, default=0)
    # Layout no mapa (RF-112): bloco dentro da camada e tamanho da caixa no seu contêiner.
    block: Mapped[str | None] = mapped_column(String(160), nullable=True)
    block_cols: Mapped[int | None] = mapped_column(Integer, nullable=True)
    span_w: Mapped[int | None] = mapped_column(Integer, nullable=True)
    span_h: Mapped[int | None] = mapped_column(Integer, nullable=True)


class Tag(TimestampMixin, Base):
    __tablename__ = "tags"

    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    color: Mapped[str | None] = mapped_column(String(40), nullable=True)
    position: Mapped[int] = mapped_column(Integer, default=0)


class Tool(TimestampMixin, Base):
    """Um sistema mapeado (Tool no frontend)."""

    __tablename__ = "tools"

    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    category_id: Mapped[str] = mapped_column(ForeignKey("categories.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(255), index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    website: Mapped[str | None] = mapped_column(Text, nullable=True)
    logo_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_custom_logo: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    stars: Mapped[int | None] = mapped_column(Integer, nullable=True)
    position: Mapped[int] = mapped_column(Integer, default=0)
    # Ficha do sistema (RF-120)
    purpose: Mapped[str | None] = mapped_column(Text, nullable=True)  # para que serve
    usage: Mapped[str | None] = mapped_column(Text, nullable=True)  # como é usado
    access_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    access_instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    owner: Mapped[str | None] = mapped_column(String(255), nullable=True)
    contact: Mapped[str | None] = mapped_column(String(255), nullable=True)
    lifecycle: Mapped[str | None] = mapped_column(String(16), nullable=True)  # códigos em app/sheet.py (LIFECYCLE)
    docs_links: Mapped[list | None] = mapped_column(JsonType, nullable=True)
    vendor: Mapped[str | None] = mapped_column(String(255), nullable=True)


class MapElement(Base):
    """Elemento do desenho exato do mapa (RF-140): zona, camada, bloco, caixa, ator ou espaço.

    O desenho é uma árvore (`parent_id`); a ordem entre irmãos é `position`. Elementos com `at`
    ficam na posição exata do canvas; os demais fluem na grade (`cols`) do pai, ocupando
    `span` colunas e `rows` linhas. Uma caixa mostra os sistemas das categorias em `category_ids`.
    """

    __tablename__ = "map_elements"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    parent_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    position: Mapped[int] = mapped_column(Integer, default=0)
    kind: Mapped[str] = mapped_column(String(16), default="box")  # + text, shape, link (v2.2)
    name: Mapped[str] = mapped_column(String(255), default="")
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    at: Mapped[list | None] = mapped_column(JsonType, nullable=True)
    cols: Mapped[int | None] = mapped_column(Integer, nullable=True)
    span: Mapped[int | None] = mapped_column(Integer, nullable=True)
    rows: Mapped[int | None] = mapped_column(Integer, nullable=True)
    category_ids: Mapped[list | None] = mapped_column(JsonType, nullable=True)
    # v2.2 (RF-150): camada do cadastro desenhada, conexões, estilo (cores, forma, fonte)
    group_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    source_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    target_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    style: Mapped[dict | None] = mapped_column(JsonType, nullable=True)


class MapVersion(Base):
    """Versão salva do desenho do mapa (RF-155): permite restaurar o desenho a qualquer momento."""

    __tablename__ = "map_versions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    comment: Mapped[str] = mapped_column(String(255), default="")
    elements: Mapped[list] = mapped_column(JsonType, default=list)
    author: Mapped[str | None] = mapped_column(String(120), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ToolTag(Base):
    __tablename__ = "tool_tags"

    tool_id: Mapped[str] = mapped_column(ForeignKey("tools.id", ondelete="CASCADE"), primary_key=True)
    tag_id: Mapped[str] = mapped_column(ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True)
    position: Mapped[int] = mapped_column(Integer, default=0)


class UseCase(TimestampMixin, Base):
    __tablename__ = "use_cases"

    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    mermaid_code: Mapped[str | None] = mapped_column(Text, nullable=True)
    image_ref: Mapped[str | None] = mapped_column(Text, nullable=True)
    position: Mapped[int] = mapped_column(Integer, default=0)


class Asset(Base):
    """Conteúdo pesado referenciado por `ref:<id>`: imagens (data URL) e o JSON do construtor C4.

    Mantém o mesmo esquema de referência que o portal usava no Firestore
    (e2e_main, e2e_c4_json, group_<id>, usecase_<id>).
    """

    __tablename__ = "assets"

    id: Mapped[str] = mapped_column(String(120), primary_key=True)
    content: Mapped[str] = mapped_column(Text)
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


# --- Arquitetura como código -----------------------------------------------------------


class ArchitectureModelVersion(Base):
    """Histórico do antigo modelo YAML do mapa (v1). Sem uso desde a v2 (ADR-007); mantido para consulta."""

    __tablename__ = "architecture_model_versions"
    __table_args__ = (UniqueConstraint("model", "version"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    model: Mapped[str] = mapped_column(String(80), default="e2e", index=True)
    version: Mapped[int] = mapped_column(Integer)
    yaml: Mapped[str] = mapped_column(Text)
    comment: Mapped[str] = mapped_column(String(500), default="")
    author_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    author: Mapped[User | None] = relationship()


class AuditLog(Base):
    __tablename__ = "audit_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action: Mapped[str] = mapped_column(String(80))
    detail: Mapped[dict] = mapped_column(JsonType, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)
