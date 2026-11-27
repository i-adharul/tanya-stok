import logging
import os

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel

from agent import run_agent

load_dotenv()

app = FastAPI()


class ChatTurn(BaseModel):
    role: str
    content: str


class AgentRequest(BaseModel):
    message: str
    history: list[ChatTurn] = []


def verify_internal_key(x_internal_key: str | None = Header(default=None)):
    # Only NestJS knows INTERNAL_KEY; an empty header never passes, even if the env is not set
    if not x_internal_key or x_internal_key != os.getenv("INTERNAL_KEY"):
        raise HTTPException(status_code=401, detail="Invalid internal key")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/agent", dependencies=[Depends(verify_internal_key)])
def post_agent(body: AgentRequest):
    try:
        return run_agent(body.message, [turn.model_dump() for turn in body.history])
    except Exception:
        # Gemini down, over quota, too slow, or a tool failed. One clear error for NestJS,
        # which will show the user "Asisten sedang sibuk, coba lagi"
        logging.exception("agent failed")
        raise HTTPException(status_code=502, detail="LLM provider error")
