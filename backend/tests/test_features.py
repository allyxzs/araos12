"""Chat local, IDE/execução de código e configurações — tudo sem LLM."""


def test_chat_local_status(client):
    resp = client.post(
        "/api/chat",
        json={"session_id": "s1", "message": "como está o sistema?"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "CPU" in data["response"]
    assert data["sentiment"] in ("positive", "negative", "neutral")
    assert isinstance(data["suggestions"], list)


def test_chat_local_greeting(client):
    resp = client.post("/api/chat", json={"session_id": "s1", "message": "olá"})
    assert resp.status_code == 200
    assert "Olá" in resp.json()["response"]


def test_chat_memory_clear_requires_auth(client):
    resp = client.delete("/api/chat/memory")
    assert resp.status_code == 401


def test_chat_memory_clear_with_auth(client, auth_headers):
    client.post("/api/chat", json={"session_id": "s1", "message": "olá"}, headers=auth_headers)
    resp = client.delete("/api/chat/memory", headers=auth_headers)
    assert resp.status_code == 200
    assert resp.json()["status"] == "memory cleared"


def test_code_execute_python(client):
    resp = client.post(
        "/api/code/execute",
        json={"code": 'print("Olá ARA")', "language": "python"},
    )
    assert resp.status_code == 200
    assert resp.json()["success"] is True
    assert "Olá ARA" in resp.json()["output"]


def test_code_execute_blocked_pattern(client):
    resp = client.post(
        "/api/code/execute",
        json={"code": "import os\nos.system('ls')", "language": "python"},
    )
    assert resp.status_code == 200
    assert resp.json()["success"] is False
    assert "não permitido" in resp.json()["output"]


def test_code_execute_javascript_rejected(client):
    resp = client.post(
        "/api/code/execute",
        json={"code": "console.log(1)", "language": "javascript"},
    )
    assert resp.status_code == 200
    assert resp.json()["success"] is False


def test_code_analyze_local(client):
    code = "x = " + "1" * 120 + "\nprint(x)\n"
    resp = client.post(
        "/api/code/analyze",
        json={"code": code, "language": "python", "analysis_type": "general"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["issues"]
    assert data["metrics"]["lines"] == 3


def test_code_assist_local(client):
    resp = client.post(
        "/api/code/assist",
        json={"prompt": "revise este código", "code_context": "def f():\n\tpass", "language": "python"},
    )
    assert resp.status_code == 200
    assert "local" in resp.json()["response"].lower()


def test_settings_default_and_update(client):
    resp = client.get("/api/settings")
    assert resp.status_code == 200
    assert resp.json()["theme"] == "dark"

    resp = client.put("/api/settings", json={"theme": "dark", "primary_color": "#ff0000"})
    assert resp.status_code == 200

    resp = client.get("/api/settings")
    assert resp.json()["primary_color"] == "#ff0000"


def test_automation_rules_crud(client, auth_headers):
    resp = client.get("/api/automation/rules")
    assert resp.status_code == 401

    resp = client.post(
        "/api/automation/rules",
        json={
            "name": "CPU alta",
            "condition_type": "cpu_usage",
            "condition_value": 80,
            "action_type": "notify",
        },
        headers=auth_headers,
    )
    assert resp.status_code == 200
    rule_id = resp.json()["id"]

    resp = client.get("/api/automation/rules", headers=auth_headers)
    assert resp.status_code == 200
    assert any(r["id"] == rule_id for r in resp.json())

    resp = client.delete(f"/api/automation/rules/{rule_id}", headers=auth_headers)
    assert resp.status_code == 200

    resp = client.get("/api/automation/rules", headers=auth_headers)
    assert all(r["id"] != rule_id for r in resp.json())
