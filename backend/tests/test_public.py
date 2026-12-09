"""Rotas públicas: status, webcams, sistema e templates FOFA."""


def test_root_version(client):
    resp = client.get("/api/")
    assert resp.status_code == 200
    assert resp.json()["version"] == "12.1.0"


def test_status_local_mode(client):
    resp = client.get("/api/status")
    assert resp.status_code == 200
    data = resp.json()
    assert data["mode"] == "local"
    assert data["mongo"] is False
    assert data["llm"] is False
    assert data["assistant"] == "local"
    assert data["storage"] == "memory"


def test_webcams_list(client):
    resp = client.get("/api/webcams")
    assert resp.status_code == 200
    assert len(resp.json()) == 30


def test_webcams_search_by_city(client):
    resp = client.get("/api/webcams", params={"query": "Rio"})
    assert resp.status_code == 200
    names = [w["name"] for w in resp.json()]
    assert any("Copacabana" in n for n in names)


def test_webcams_filter_category(client):
    resp = client.get("/api/webcams", params={"category": "beach"})
    assert resp.status_code == 200
    assert resp.json()
    assert all(w["category"] == "beach" for w in resp.json())


def test_webcams_filter_country(client):
    resp = client.get("/api/webcams", params={"country": "Brazil"})
    assert resp.status_code == 200
    assert resp.json()
    assert all(w["country"] == "Brazil" for w in resp.json())


def test_webcam_by_id(client):
    resp = client.get("/api/webcams/1")
    assert resp.status_code == 200
    assert "Copacabana" in resp.json()["name"]


def test_webcam_not_found(client):
    resp = client.get("/api/webcams/999")
    assert resp.status_code == 404


def test_webcam_categories(client):
    resp = client.get("/api/webcams/categories")
    assert resp.status_code == 200
    assert "beach" in resp.json()
    assert "city" in resp.json()


def test_webcam_countries(client):
    resp = client.get("/api/webcams/countries")
    assert resp.status_code == 200
    assert "Brazil" in resp.json()
    assert "Japan" in resp.json()


def test_system_info(client):
    resp = client.get("/api/system/info")
    assert resp.status_code == 200
    data = resp.json()
    assert "cpu" in data and "memory" in data and "disk" in data
    assert 0 <= data["cpu"]["usage"] <= 100
    assert data["processes"]["total"] > 0


def test_system_history_and_prediction(client):
    client.get("/api/system/info")
    hist = client.get("/api/system/history")
    assert hist.status_code == 200
    assert isinstance(hist.json(), list)

    pred = client.get("/api/system/prediction")
    assert pred.status_code == 200
    assert "cpu_prediction" in pred.json()
    assert "cpu_trend" in pred.json()


def test_fofa_templates(client):
    resp = client.get("/api/fofa/templates")
    assert resp.status_code == 200
    assert len(resp.json()) == 15
    assert any(t["name"] == "Apache Servers" for t in resp.json())
