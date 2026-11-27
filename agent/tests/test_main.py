from fastapi import Depends
from fastapi.testclient import TestClient

from main import app, verify_internal_key


# Test-only route that uses the dependency (not part of main.py)
@app.get("/test-protected", dependencies=[Depends(verify_internal_key)])
def protected():
    return {"ok": True}


client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_internal_key_missing_header(monkeypatch):
    monkeypatch.setenv("INTERNAL_KEY", "test-key")
    res = client.get("/test-protected")
    assert res.status_code == 401
    assert res.json() == {"detail": "Invalid internal key"}


def test_internal_key_wrong(monkeypatch):
    monkeypatch.setenv("INTERNAL_KEY", "test-key")
    res = client.get("/test-protected", headers={"X-Internal-Key": "wrong"})
    assert res.status_code == 401
    assert res.json() == {"detail": "Invalid internal key"}


def test_internal_key_not_configured(monkeypatch):
    monkeypatch.delenv("INTERNAL_KEY", raising=False)
    res = client.get("/test-protected")
    assert res.status_code == 401
    assert res.json() == {"detail": "Invalid internal key"}


def test_internal_key_right(monkeypatch):
    monkeypatch.setenv("INTERNAL_KEY", "test-key")
    res = client.get("/test-protected", headers={"X-Internal-Key": "test-key"})
    assert res.status_code == 200
    assert res.json() == {"ok": True}
