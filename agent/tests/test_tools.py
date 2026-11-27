import httpx
import pytest

from tools import get_low_stock, get_product_stock, send_low_stock_alert

PRODUCTS = [{"name": "Kopi Arabika Gayo", "unit": "kg", "stock": 3, "minStock": 10}]


def fake_get(calls, status=200, body=PRODUCTS):
    # Replaces httpx.get: records the call and answers without a network
    def get(url, params=None, headers=None, timeout=None):
        calls.append({"url": url, "params": params, "headers": headers})
        request = httpx.Request("GET", url, params=params)
        return httpx.Response(status, json=body, request=request)

    return get


@pytest.fixture(autouse=True)
def env(monkeypatch):
    monkeypatch.setenv("API_URL", "http://nest.test")
    monkeypatch.setenv("INTERNAL_KEY", "test-key")


def test_get_low_stock(monkeypatch):
    calls = []
    monkeypatch.setattr(httpx, "get", fake_get(calls))

    assert get_low_stock.invoke({}) == PRODUCTS
    assert calls == [
        {
            "url": "http://nest.test/internal/products",
            "params": {"low": "true"},
            "headers": {"X-Internal-Key": "test-key"},
        }
    ]


def test_get_product_stock(monkeypatch):
    calls = []
    monkeypatch.setattr(httpx, "get", fake_get(calls))

    assert get_product_stock.invoke({"name": "arabika"}) == PRODUCTS
    assert calls == [
        {
            "url": "http://nest.test/internal/products",
            "params": {"search": "arabika"},
            "headers": {"X-Internal-Key": "test-key"},
        }
    ]


@pytest.mark.parametrize("status", [401, 500])
def test_tool_raises_when_nest_fails(monkeypatch, status):
    body = {"message": "Invalid internal key"}
    monkeypatch.setattr(httpx, "get", fake_get([], status=status, body=body))

    with pytest.raises(httpx.HTTPStatusError):
        get_low_stock.invoke({})


def fake_post(calls, status=200, body={"sent": True}):
    # Replaces httpx.post: records the call and answers without a network
    def post(url, json=None, timeout=None):
        calls.append({"url": url, "json": json})
        request = httpx.Request("POST", url)
        return httpx.Response(status, json=body, request=request)

    return post


def test_send_low_stock_alert(monkeypatch):
    monkeypatch.setenv("N8N_WEBHOOK_URL", "http://n8n.test/webhook/low-stock-alert")
    calls = []
    monkeypatch.setattr(httpx, "post", fake_post(calls))

    assert send_low_stock_alert.invoke({"products": PRODUCTS}) == {"sent": True}
    assert calls == [
        {"url": "http://n8n.test/webhook/low-stock-alert", "json": {"products": PRODUCTS}}
    ]


def test_send_low_stock_alert_raises_when_n8n_fails(monkeypatch):
    monkeypatch.setenv("N8N_WEBHOOK_URL", "http://n8n.test/webhook/low-stock-alert")
    body = {"message": "Error in workflow"}
    monkeypatch.setattr(httpx, "post", fake_post([], status=500, body=body))

    with pytest.raises(httpx.HTTPStatusError):
        send_low_stock_alert.invoke({"products": PRODUCTS})
