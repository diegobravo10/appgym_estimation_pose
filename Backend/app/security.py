"""Contraseñas (argon2) y sesión en cookie HttpOnly firmada (JWT HS256)."""
from __future__ import annotations

import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import Depends, HTTPException, Request, Response, WebSocket
from sqlalchemy.orm import Session

from .config import settings
from .db import SessionLocal, User, get_db

COOKIE = "appgym_session"
_hasher = PasswordHasher()
_secret = settings.secret_key()


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerifyMismatchError, InvalidHashError):
        return False


def set_session(response: Response, user: User) -> None:
    expires = datetime.now(timezone.utc) + timedelta(days=settings.session_days)
    token = jwt.encode({"sub": user.id, "exp": expires}, _secret, algorithm="HS256")
    response.set_cookie(COOKIE, token, max_age=settings.session_days * 86400, httponly=True,
                        secure=settings.cookie_secure, samesite="lax", path="/")


def clear_session(response: Response) -> None:
    response.delete_cookie(COOKIE, path="/")


def _user_from_token(token: str | None, db: Session) -> User | None:
    if not token:
        return None
    try:
        user_id = jwt.decode(token, _secret, algorithms=["HS256"])["sub"]
    except jwt.PyJWTError:
        return None
    return db.get(User, user_id)


def current_user(request: Request, db: Session = Depends(get_db)) -> User:
    user = _user_from_token(request.cookies.get(COOKIE), db)
    if user is None:
        raise HTTPException(401, "Inicia sesión para continuar.")
    return user


def websocket_user(websocket: WebSocket) -> User | None:
    with SessionLocal() as db:
        return _user_from_token(websocket.cookies.get(COOKIE), db)


class LoginLimiter:
    """Máximo 8 intentos fallidos por correo en 15 minutos (en memoria)."""

    def __init__(self, limit: int = 8, window_s: float = 900) -> None:
        self.limit, self.window = limit, window_s
        self.failures: dict[str, deque[float]] = defaultdict(deque)

    def _prune(self, key: str) -> deque[float]:
        q = self.failures[key]
        while q and time.monotonic() - q[0] > self.window:
            q.popleft()
        return q

    def blocked(self, key: str) -> bool:
        return len(self._prune(key)) >= self.limit

    def fail(self, key: str) -> None:
        self._prune(key).append(time.monotonic())

    def reset(self, key: str) -> None:
        self.failures.pop(key, None)


login_limiter = LoginLimiter()
