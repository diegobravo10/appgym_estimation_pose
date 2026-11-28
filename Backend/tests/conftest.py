import os
import sys
import tempfile
from pathlib import Path

# Base de datos y clave en una carpeta temporal; sin cargar modelos de GPU.
os.environ["APPGYM_STORAGE"] = tempfile.mkdtemp(prefix="appgym-test-")
os.environ["APPGYM_PRELOAD"] = "0"
os.environ["CARTESIA_API_KEY"] = ""  # las pruebas no llaman a Cartesia
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def user(client):
    import uuid
    email = f"u{uuid.uuid4().hex[:8]}@example.com"
    r = client.post("/api/v1/auth/register", json={"name": "Ana  Pérez", "email": email,
                                                   "password": "contrasena-larga", "consents": {"body_data": True}})
    assert r.status_code == 201, r.text
    return {"email": email, **r.json()}
