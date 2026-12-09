"""Fixtures dos testes do ARAOS 12.1.0.

Os testes rodam em modo local (sem MONGO_URL e sem EMERGENT_LLM_KEY),
que é justamente o modo novo: armazenamento em memória + ARA local.
"""

import os
import sys
import uuid
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Permite rodar os testes de qualquer diretório (o CI roda da raiz do repo).
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

os.environ.pop("MONGO_URL", None)
os.environ.pop("EMERGENT_LLM_KEY", None)

import server  # noqa: E402


@pytest.fixture()
def client():
    with TestClient(server.app) as c:
        yield c


@pytest.fixture()
def user(client):
    """Registra um usuário novo e devolve (token, dados)."""
    email = f"teste-{uuid.uuid4().hex[:8]}@exemplo.com"
    resp = client.post(
        "/api/auth/register",
        json={"username": f"user{uuid.uuid4().hex[:6]}", "email": email, "password": "senha123"},
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    return data["access_token"], data["user"]


@pytest.fixture()
def auth_headers(user):
    token, _ = user
    return {"Authorization": f"Bearer {token}"}
