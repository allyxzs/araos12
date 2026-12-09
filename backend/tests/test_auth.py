"""Auth: cadastro, login, logout (com invalidação real do token) e
migração de senha legada SHA-256 para bcrypt."""

import hashlib
import uuid
from datetime import datetime, timezone

import server


def test_register_and_me(client, user):
    token, data = user
    resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["email"] == data["email"]
    assert resp.json()["fofa_configured"] is False


def test_register_duplicate_email(client, user):
    _, data = user
    resp = client.post(
        "/api/auth/register",
        json={"username": "outro", "email": data["email"], "password": "senha123"},
    )
    assert resp.status_code == 400


def test_register_short_password(client):
    resp = client.post(
        "/api/auth/register",
        json={"username": "curto", "email": f"c-{uuid.uuid4().hex[:6]}@exemplo.com", "password": "123"},
    )
    assert resp.status_code == 422


def test_login_wrong_password(client, user):
    _, data = user
    resp = client.post("/api/auth/login", json={"email": data["email"], "password": "errada"})
    assert resp.status_code == 401


def test_login_ok(client, user):
    _, data = user
    resp = client.post("/api/auth/login", json={"email": data["email"], "password": "senha123"})
    assert resp.status_code == 200
    assert resp.json()["access_token"]


def test_me_without_token(client):
    resp = client.get("/api/auth/me")
    assert resp.status_code == 401


def test_logout_invalidates_token(client, user):
    token, _ = user
    resp = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    # O token não pode mais ser usado (na 12.0.0 ele continuava válido).
    resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


def test_legacy_sha256_password_migrates_to_bcrypt(client):
    """Usuário da 12.0.0 (hash SHA-256) entra e a senha vira bcrypt."""
    email = f"legado-{uuid.uuid4().hex[:8]}@exemplo.com"
    user_id = str(uuid.uuid4())
    legacy = hashlib.sha256("senha123".encode()).hexdigest()
    import asyncio

    asyncio.run(
        server.db.users.insert_one(
            {
                "id": user_id,
                "username": "legado",
                "email": email,
                "password_hash": legacy,
                "created_at": datetime.now(timezone.utc).isoformat(),
                "fofa_email": None,
                "fofa_api_key": None,
            }
        )
    )

    resp = client.post("/api/auth/login", json={"email": email, "password": "senha123"})
    assert resp.status_code == 200

    stored = asyncio.run(server.db.users.find_one({"email": email}))
    assert stored["password_hash"].startswith("$2b$")
    assert stored["password_hash"] != legacy


def test_fofa_search_needs_config(client, auth_headers):
    resp = client.post(
        "/api/fofa/search",
        json={"query": 'server="nginx"', "size": 10},
        headers=auth_headers,
    )
    assert resp.status_code == 400
