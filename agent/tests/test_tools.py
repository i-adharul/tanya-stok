import traceback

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


TOKEN = "123456:secret-bot-token"


def fake_post(calls, status=200, body={"ok": True}):
    # Replaces httpx.post: records the call and answers without a network
    def post(url, json=None, timeout=None):
        calls.append({"url": url, "json": json, "timeout": timeout})
        request = httpx.Request("POST", url)
        return httpx.Response(status, json=body, request=request)

    return post


@pytest.fixture
def telegram(monkeypatch):
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", TOKEN)
    monkeypatch.setenv("TELEGRAM_CHAT_ID", "@tanyastok_demo")


def test_send_low_stock_alert(monkeypatch, telegram):
    calls = []
    monkeypatch.setattr(httpx, "post", fake_post(calls))
    products = PRODUCTS + [{"name": "Susu Oat", "unit": "liter", "stock": 2, "minStock": 6}]

    assert send_low_stock_alert.invoke({"products": products}) == {"sent": True, "count": 2}
    assert calls == [
        {
            "url": f"https://api.telegram.org/bot{TOKEN}/sendMessage",
            "json": {
                "chat_id": "@tanyastok_demo",
                "text": "Peringatan stok menipis (TanyaStok demo)\n\n"
                "- Kopi Arabika Gayo: 3 kg (minimum 10)\n"
                "- Susu Oat: 2 liter (minimum 6)",
            },
            "timeout": 10,
        }
    ]


@pytest.mark.parametrize("status", [400, 401, 500])
def test_send_low_stock_alert_hides_the_token_when_telegram_fails(monkeypatch, telegram, status):
    body = {"ok": False, "description": "Bad Request: chat not found"}
    monkeypatch.setattr(httpx, "post", fake_post([], status=status, body=body))

    with pytest.raises(RuntimeError) as error:
        send_low_stock_alert.invoke({"products": PRODUCTS})

    # Neither the message nor the traceback may carry the URL with the token
    assert str(error.value) == "Telegram did not accept the alert"
    assert error.value.__suppress_context__
    assert TOKEN not in "".join(traceback.format_exception(error.value))


def test_send_low_stock_alert_hides_the_token_when_telegram_is_unreachable(monkeypatch, telegram):
    def post(url, json=None, timeout=None):
        raise httpx.ConnectTimeout(f"timed out calling {url}")

    monkeypatch.setattr(httpx, "post", post)

    with pytest.raises(RuntimeError) as error:
        send_low_stock_alert.invoke({"products": PRODUCTS})

    assert TOKEN not in "".join(traceback.format_exception(error.value))
