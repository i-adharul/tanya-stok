import os

import httpx
from langchain_core.tools import tool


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
    # n8n receives the products and posts one Telegram message
    res = httpx.post(
        os.getenv("N8N_WEBHOOK_URL"),
        json={"products": products},
        timeout=10,
    )
    res.raise_for_status()
    return res.json()
