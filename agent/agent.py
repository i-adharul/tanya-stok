import json
import os

from langchain.agents import create_agent
from langchain_core.messages import AIMessage, ToolMessage
from langchain_google_genai import ChatGoogleGenerativeAI

from tools import get_low_stock, get_product_stock

SYSTEM_PROMPT = """Kamu asisten stok untuk sebuah kedai kopi kecil.
- Jawab hanya berdasarkan hasil tool. Kalau datanya tidak ada di hasil tool, katakan kamu tidak tahu.
- Kamu hanya bisa membaca data stok. Kamu tidak bisa menambah, mengubah, atau menghapus stok.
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
    try:
        return json.loads(content)
    except (TypeError, ValueError):
        return content


def get_tools_used(messages):
    # Pair each tool call of the model with the tool result that answered it
    outputs = {m.tool_call_id: m.content for m in messages if isinstance(m, ToolMessage)}
    used = []
    for m in messages:
        if isinstance(m, AIMessage):
            for call in m.tool_calls:
                used.append(
                    {
                        "name": call["name"],
                        "input": call["args"],
                        "output": parse_output(outputs.get(call["id"])),
                    }
                )
    return used


def run_agent(message, history):
    agent = create_agent(
        build_model(),
        tools=[get_low_stock, get_product_stock],
        system_prompt=SYSTEM_PROMPT,
    )
    result = agent.invoke({"messages": [*history, {"role": "user", "content": message}]})
    messages = result["messages"]
    return {"answer": messages[-1].text, "toolsUsed": get_tools_used(messages)}
