# SPDX-License-Identifier: Apache-2.0
"""Senhas (Argon2), sessões por cookie HttpOnly e dependências de autorização."""

import hashlib
import secrets
import threading
import time
from datetime import UTC, datetime, timedelta

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .config import get_settings
from .db import get_db
from .models import User, UserSession

ROLES = ("viewer", "editor", "admin")
_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerifyMismatchError, InvalidHashError):
        return False


def validate_password_strength(password: str) -> None:
    if len(password) < 10:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "A senha precisa ter pelo menos 10 caracteres.")


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(db: Session, user: User, user_agent: str = "") -> str:
    token = secrets.token_urlsafe(32)
    ttl = timedelta(hours=get_settings().session_ttl_hours)
    db.add(
        UserSession(
            token_hash=_hash_token(token),
            user_id=user.id,
            expires_at=datetime.now(UTC) + ttl,
            user_agent=user_agent[:255],
        )
    )
    user.last_login_at = datetime.now(UTC)
    db.execute(delete(UserSession).where(UserSession.expires_at < datetime.now(UTC)))
    db.commit()
    return token


def destroy_session(db: Session, token: str | None) -> None:
    if token:
        db.execute(delete(UserSession).where(UserSession.token_hash == _hash_token(token)))
        db.commit()


def destroy_user_sessions(db: Session, user_id: int) -> None:
    db.execute(delete(UserSession).where(UserSession.user_id == user_id))


def current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = request.cookies.get(get_settings().session_cookie_name)
    if not token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Autenticação necessária.")
    sess = db.scalar(select(UserSession).where(UserSession.token_hash == _hash_token(token)))
    now = datetime.now(UTC)
    if not sess or sess.expires_at < now or not sess.user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sessão expirada. Entre novamente.")
    return sess.user


def require_role(minimum: str):
    level = ROLES.index(minimum)

    def dep(user: User = Depends(current_user)) -> User:
        if ROLES.index(user.role) < level:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Seu perfil não tem permissão para esta ação.")
        return user

    return dep


require_editor = require_role("editor")
require_admin = require_role("admin")


class LoginThrottle:
    """Bloqueio simples em memória por usuário+IP depois de N tentativas erradas."""

    def __init__(self) -> None:
        self._fails: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    def _key(self, username: str, ip: str) -> str:
        return f"{username.lower()}|{ip}"

    def check(self, username: str, ip: str) -> None:
        s = get_settings()
        window = s.login_lock_minutes * 60
        with self._lock:
            recent = [t for t in self._fails.get(self._key(username, ip), []) if time.time() - t < window]
            self._fails[self._key(username, ip)] = recent
            if len(recent) >= s.login_max_attempts:
                raise HTTPException(
                    status.HTTP_429_TOO_MANY_REQUESTS,
                    f"Muitas tentativas. Tente de novo em {s.login_lock_minutes} minutos.",
                )

    def fail(self, username: str, ip: str) -> None:
        with self._lock:
            self._fails.setdefault(self._key(username, ip), []).append(time.time())

    def reset(self, username: str, ip: str) -> None:
        with self._lock:
            self._fails.pop(self._key(username, ip), None)


throttle = LoginThrottle()
