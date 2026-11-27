import json
import os

from langchain.agents import create_agent
from langchain_google_genai import ChatGoogleGenerativeAI

from tools import get_low_stock, get_product_stock, send_low_stock_alert

SYSTEM_PROMPT = """Kamu asisten stok untuk sebuah kedai kopi kecil.
- Jawab hanya berdasarkan hasil tool. Kalau datanya tidak ada di hasil tool, katakan kamu tidak tahu.
- Kamu hanya bisa membaca data stok. Kamu tidak bisa menambah, mengubah, atau menghapus stok.
- Kirim peringatan ke Telegram hanya kalau pengguna memintanya, dan hanya untuk produk dari hasil get_low_stock.
- Jawab singkat dalam bahasa Indonesia."""


def build_model():
    # Fail fast instead of retrying: NestJS stops waiting after 20 s and shows "Asisten sedang sibuk"
    return ChatGoogleGenerativeAI(
        model=os.getenv("GEMINI_MODEL"),
        api_key=os.getenv("GEMINI_API_KEY"),
        timeout=15,
        max_retries=0,
    )


def parse_output(content):
    # Tool results are stored as JSON text; turn them back into a list when possible
    try:
        return json.loads(content)
    except (TypeError, ValueError):
        return content


def get_tools_used(messages):
    # The model asks for a tool inside an "ai" message (tool_calls, each with an id).
    # The answer of that tool comes back as a "tool" message with the same tool_call_id.
    # First collect the answers by id, then pair every tool call with its answer.
    results = {}
    for message in messages:
        if message.type == "tool":
            results[message.tool_call_id] = message.content

    tools_used = []
    for message in messages:
        if message.type == "ai":
            for call in message.tool_calls:
                tools_used.append(
                    {
                        "name": call["name"],
                        "input": call["args"],
                        "output": parse_output(results.get(call["id"])),
                    }
                )
    return tools_used


def run_agent(message, history):
    agent = create_agent(
        build_model(),
        tools=[get_low_stock, get_product_stock, send_low_stock_alert],
        system_prompt=SYSTEM_PROMPT,
    )
    result = agent.invoke({"messages": history + [{"role": "user", "content": message}]})
    messages = result["messages"]
    return {"answer": messages[-1].text, "toolsUsed": get_tools_used(messages)}
