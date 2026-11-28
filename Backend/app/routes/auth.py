from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import User, get_db
from ..security import (clear_session, current_user, hash_password, login_limiter, set_session,
                        verify_password)

router = APIRouter(tags=["cuenta"])


class UserOut(BaseModel):
    id: str
    name: str
    email: str
    created_at: datetime


class Consents(BaseModel):
    body_data: bool = False


def _email(value: str) -> str:
    value = value.strip().lower()
    local, _, domain = value.partition("@")
    if not local or "." not in domain or " " in value or len(value) > 254:
        raise ValueError("Correo electrónico no válido.")
    return value


class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: str
    password: str = Field(min_length=10, max_length=256)
    consents: Consents = Consents()

    @field_validator("email")
    @classmethod
    def _check_email(cls, value: str) -> str:
        return _email(value)

    @field_validator("name")
    @classmethod
    def _name(cls, value: str) -> str:
        value = " ".join(value.split())
        if not value:
            raise ValueError("Escribe tu nombre.")
        return value


class LoginIn(BaseModel):
    email: str
    password: str = Field(max_length=256)

    @field_validator("email")
    @classmethod
    def _normalize(cls, value: str) -> str:
        return value.strip().lower()


class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)


def _out(user: User) -> UserOut:
    return UserOut(id=user.id, name=user.name, email=user.email, created_at=user.created_at)


@router.post("/auth/register", response_model=UserOut, status_code=201)
def register(data: RegisterIn, response: Response, db: Session = Depends(get_db)) -> UserOut:
    if not data.consents.body_data:
        raise HTTPException(400, "Necesitamos tu consentimiento para analizar los puntos de tu cuerpo.")
    if db.scalar(select(User).where(User.email == data.email)):
        raise HTTPException(409, "Ya existe una cuenta con ese correo.")
    user = User(name=data.name, email=data.email, password_hash=hash_password(data.password),
                body_data_consent_at=datetime.now(timezone.utc))
    db.add(user)
    db.commit()
    set_session(response, user)
    return _out(user)


@router.post("/auth/login", response_model=UserOut)
def login(data: LoginIn, response: Response, db: Session = Depends(get_db)) -> UserOut:
    if login_limiter.blocked(data.email):
        raise HTTPException(429, "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.")
    user = db.scalar(select(User).where(User.email == data.email))
    if user is None or not verify_password(user.password_hash, data.password):
        login_limiter.fail(data.email)
        raise HTTPException(401, "Correo o contraseña incorrectos.")
    login_limiter.reset(data.email)
    set_session(response, user)
    return _out(user)


@router.post("/auth/logout", status_code=204)
def logout(response: Response) -> Response:
    clear_session(response)
    response.status_code = 204
    return response


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)) -> UserOut:
    return _out(user)


@router.patch("/me", response_model=UserOut)
def update_me(data: ProfileIn, user: User = Depends(current_user), db: Session = Depends(get_db)) -> UserOut:
    user = db.merge(user)
    user.name = " ".join(data.name.split())
    db.commit()
    return _out(user)


@router.delete("/me", status_code=204)
def delete_me(response: Response, user: User = Depends(current_user), db: Session = Depends(get_db)) -> Response:
    """Elimina la cuenta y todas sus evaluaciones."""
    db.delete(db.merge(user))
    db.commit()
    clear_session(response)
    response.status_code = 204
    return response
