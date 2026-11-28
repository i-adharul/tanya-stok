import httpx
import pytest
from fastapi.testclient import TestClient
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult

import agent
import tools
from main import app

client = TestClient(app)
PRODUCTS = [{"name": "Kopi Arabika Gayo", "unit": "kg", "stock": 3, "minStock": 10}]


class FakeModel(BaseChatModel):
    """Stands in for Gemini: answers with prepared messages and records what it was sent."""

    replies: list
    seen: list = []

    def _generate(self, messages, stop=None, run_manager=None, **kwargs):
        self.seen.append(messages)
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return ChatResult(generations=[ChatGeneration(message=reply)])

    def bind_tools(self, tools, **kwargs):
        return self

    @property
    def _llm_type(self):
        return "fake"


@pytest.fixture(autouse=True)
def env(monkeypatch):
    monkeypatch.setenv("INTERNAL_KEY", "test-key")
    monkeypatch.setattr(tools, "get_products", lambda params: PRODUCTS)


def use_model(monkeypatch, replies, fallback_replies=None):
    # build_model(name) gives the main fake model, or the fallback one for "backup-model"
    model = FakeModel(replies=replies, seen=[])
    fallback = FakeModel(replies=fallback_replies or [], seen=[])
    monkeypatch.setenv("GEMINI_MODEL", "main-model")
    monkeypatch.setenv("GEMINI_MODEL_FALLBACK", "backup-model")
    monkeypatch.setattr(agent, "build_model", lambda name: fallback if name == "backup-model" else model)
    return model


def post_agent(body):
    return client.post("/agent", json=body, headers={"X-Internal-Key": "test-key"})


def test_agent_requires_internal_key():
    res = client.post("/agent", json={"message": "Halo", "history": []})
    assert res.status_code == 401
    assert res.json() == {"detail": "Invalid internal key"}


def test_agent_answer_with_tool(monkeypatch):
    use_model(
        monkeypatch,
        [
            AIMessage(content="", tool_calls=[{"name": "get_low_stock", "args": {}, "id": "call-1"}]),
            AIMessage(content="Kopi Arabika Gayo tinggal 3 kg."),
        ],
    )
    res = post_agent({"message": "Produk apa yang hampir habis?", "history": []})
    assert res.status_code == 200
    assert res.json() == {
        "answer": "Kopi Arabika Gayo tinggal 3 kg.",
        "toolsUsed": [{"name": "get_low_stock", "input": {}, "output": PRODUCTS}],
    }


def test_agent_sends_alert_after_low_stock(monkeypatch):
    def fake_post(url, json=None, timeout=None):
        return httpx.Response(200, json={"ok": True}, request=httpx.Request("POST", url))

    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "123456:secret-bot-token")
    monkeypatch.setenv("TELEGRAM_CHAT_ID", "@tanyastok_demo")
    monkeypatch.setattr(httpx, "post", fake_post)
    use_model(
        monkeypatch,
        [
            AIMessage(content="", tool_calls=[{"name": "get_low_stock", "args": {}, "id": "call-1"}]),
            AIMessage(
                content="",
                tool_calls=[
                    {"name": "send_low_stock_alert", "args": {"products": PRODUCTS}, "id": "call-2"}
                ],
            ),
            AIMessage(content="Peringatan terkirim ke Telegram."),
        ],
    )
    res = post_agent({"message": "Kirim peringatan stok menipis", "history": []})
    assert res.status_code == 200
    assert res.json() == {
        "answer": "Peringatan terkirim ke Telegram.",
        "toolsUsed": [
            {"name": "get_low_stock", "input": {}, "output": PRODUCTS},
            {"name": "send_low_stock_alert", "input": {"products": PRODUCTS}, "output": {"sent": True, "count": 1}},
        ],
    }


def test_agent_answer_without_tool(monkeypatch):
    use_model(monkeypatch, [AIMessage(content="Halo! Mau cek stok apa?")])
    res = post_agent({"message": "Halo", "history": []})
    assert res.status_code == 200
    assert res.json() == {"answer": "Halo! Mau cek stok apa?", "toolsUsed": []}


def test_agent_uses_fallback_model_when_main_fails(monkeypatch):
    use_model(
        monkeypatch,
        [RuntimeError("503 high demand")],
        fallback_replies=[AIMessage(content="Jawaban dari model cadangan.")],
    )
    res = post_agent({"message": "Halo", "history": []})
    assert res.status_code == 200
    assert res.json() == {"answer": "Jawaban dari model cadangan.", "toolsUsed": []}


def test_agent_both_models_fail_is_502(monkeypatch):
    use_model(
        monkeypatch,
        [RuntimeError("503 high demand")],
        fallback_replies=[RuntimeError("504 deadline exceeded")],
    )
    res = post_agent({"message": "Halo", "history": []})
    assert res.status_code == 502
    assert res.json() == {"detail": "LLM provider error"}


def test_build_model_settings(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    model = agent.build_model("gemini-3.5-flash-lite")
    assert model.model == "gemini-3.5-flash-lite"
    assert model.thinking_level == "minimal"
    assert model.timeout == 10
    assert model.max_retries == 0


def test_agent_sends_system_prompt_and_history(monkeypatch):
    model = use_model(monkeypatch, [AIMessage(content="Oke.")])
    post_agent(
        {
            "message": "Kalau gula?",
            "history": [
                {"role": "user", "content": "Berapa stok kopi?"},
                {"role": "assistant", "content": "Kopi tinggal 3 kg."},
            ],
        }
    )
    sent = [(m.type, m.content) for m in model.seen[0]]
    assert sent == [
        ("system", agent.SYSTEM_PROMPT),
        ("human", "Berapa stok kopi?"),
        ("ai", "Kopi tinggal 3 kg."),
        ("human", "Kalau gula?"),
    ]


def test_agent_failed_alert_never_shows_the_token(monkeypatch, caplog):
    token = "123456:secret-bot-token"

    def fake_post(url, json=None, timeout=None):
        return httpx.Response(401, json={"ok": False}, request=httpx.Request("POST", url))

    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", token)
    monkeypatch.setattr(httpx, "post", fake_post)
    use_model(
        monkeypatch,
        [
            AIMessage(
                content="",
                tool_calls=[{"name": "send_low_stock_alert", "args": {"products": PRODUCTS}, "id": "call-1"}],
            ),
            AIMessage(content="Peringatan gagal dikirim."),
        ],
    )
    res = post_agent({"message": "Kirim peringatan stok menipis", "history": []})

    # Whatever the agent answers (502 or a tool error in toolsUsed), the token is not in it or in the logs
    assert token not in res.text
    assert token not in caplog.text
