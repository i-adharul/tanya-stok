import logging
import os

import httpx
from langchain_core.tools import tool

# httpx logs every request URL at INFO level; the Telegram URL holds the bot token
logging.getLogger("httpx").setLevel(logging.WARNING)


def get_products(params: dict):
    # The agent never reads the database; NestJS owns the data
    res = httpx.get(
        f"{os.getenv('API_URL')}/internal/products",
        params=params,
        headers={"X-Internal-Key": os.getenv("INTERNAL_KEY", "")},
        timeout=5,
    )
    res.raise_for_status()
    return res.json()


@tool
def get_low_stock() -> list:
    """List the products whose stock is below their minimum stock (name, unit, stock, minStock)."""
    return get_products({"low": "true"})


@tool
def get_product_stock(name: str) -> list:
    """Find products by (part of) their name and return their stock (name, unit, stock, minStock)."""
    return get_products({"search": name})


@tool
def send_low_stock_alert(products: list[dict]) -> dict:
    """Send a low-stock alert to the demo Telegram channel. Use only the products returned by get_low_stock, each with name, stock, minStock, unit."""
    lines = [f"- {p['name']}: {p['stock']} {p['unit']} (minimum {p['minStock']})" for p in products]
    text = "Peringatan stok menipis (TanyaStok demo)\n\n" + "\n".join(lines)
    try:
        res = httpx.post(
            f"https://api.telegram.org/bot{os.getenv('TELEGRAM_BOT_TOKEN')}/sendMessage",
            json={"chat_id": os.getenv("TELEGRAM_CHAT_ID"), "text": text},
            timeout=10,
        )
        res.raise_for_status()
    except httpx.HTTPError:
        # httpx errors contain the URL, and the URL contains the bot token: never pass them on
        raise RuntimeError("Telegram did not accept the alert") from None
    return {"sent": True, "count": len(products)}
