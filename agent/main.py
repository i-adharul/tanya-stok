import os

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException

load_dotenv()

app = FastAPI()


def verify_internal_key(x_internal_key: str | None = Header(default=None)):
    # Only NestJS knows INTERNAL_KEY; an empty header never passes, even if the env is not set
    if not x_internal_key or x_internal_key != os.getenv("INTERNAL_KEY"):
        raise HTTPException(status_code=401, detail="Invalid internal key")


@app.get("/health")
def health():
    return {"status": "ok"}
