# SPDX-License-Identifier: Apache-2.0
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import AuditLog, User
from ..security import (
    destroy_user_sessions,
    hash_password,
    require_admin,
    validate_password_strength,
)

router = APIRouter(prefix="/api/users", tags=["users"])
Role = Literal["admin", "editor", "viewer"]


class UserIn(BaseModel):
    username: str = Field(min_length=2, max_length=80, pattern=r"^[A-Za-z0-9._@-]+$")
    name: str = ""
    password: str
    role: Role = "viewer"


class UserPatch(BaseModel):
    name: str | None = None
    role: Role | None = None
    is_active: bool | None = None
    password: str | None = None


def out(u: User) -> dict:
    return {
        "id": u.id, "username": u.username, "name": u.name, "role": u.role, "isActive": u.is_active,
        "lastLoginAt": u.last_login_at.isoformat() if u.last_login_at else None,
    }


@router.get("")
def list_users(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return [out(u) for u in db.scalars(select(User).order_by(User.username)).all()]


@router.post("", status_code=201)
def create_user(body: UserIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    if db.scalar(select(User).where(func.lower(User.username) == body.username.lower())):
        raise HTTPException(status.HTTP_409_CONFLICT, "Já existe um usuário com esse nome.")
    validate_password_strength(body.password)
    u = User(username=body.username, name=body.name, role=body.role, password_hash=hash_password(body.password))
    db.add(u)
    db.flush()
    db.add(AuditLog(user_id=admin.id, action="user.create", detail={"username": u.username, "role": u.role}))
    db.commit()
    return out(u)


@router.patch("/{user_id}")
def update_user(user_id: int, body: UserPatch, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    u = db.get(User, user_id)
    if not u:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Usuário não encontrado.")
    demoting_self = u.id == admin.id and ((body.role and body.role != "admin") or body.is_active is False)
    if demoting_self:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Você não pode remover seu próprio acesso de administrador.")
    if body.name is not None:
        u.name = body.name
    if body.role is not None:
        u.role = body.role
    if body.is_active is not None:
        u.is_active = body.is_active
        if not body.is_active:
            destroy_user_sessions(db, u.id)
    if body.password:
        validate_password_strength(body.password)
        u.password_hash = hash_password(body.password)
        destroy_user_sessions(db, u.id)
    db.add(AuditLog(user_id=admin.id, action="user.update", detail={"username": u.username, **body.model_dump(exclude={"password"}, exclude_none=True)}))
    db.commit()
    return out(u)
