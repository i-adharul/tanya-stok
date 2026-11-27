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
