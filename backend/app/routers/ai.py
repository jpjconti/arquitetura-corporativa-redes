# SPDX-License-Identifier: Apache-2.0
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .. import rag
from ..config import get_settings
from ..db import get_db
from ..landscape import assemble
from ..models import User
from ..security import current_user, require_editor

router = APIRouter(prefix="/api", tags=["ai"])
log = logging.getLogger(__name__)


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[dict] = []
    # O frontend antigo enviava o contexto inteiro; agora ele é ignorado e lido do banco.
    context: dict | None = None


class NameIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)


@router.get("/ai/status")
def ai_status(_: User = Depends(current_user)):
    s = get_settings()
    return {"gemini": bool(s.gemini_api_key), "openai": bool(s.openai_api_key)}


@router.post("/rag/chat")
async def rag_chat(body: ChatIn, _: User = Depends(current_user), db: Session = Depends(get_db)):
    data = assemble(db)
    history = [{"role": str(h.get("role", "")), "content": str(h.get("content", ""))} for h in body.history][-12:]
    return await run_in_threadpool(rag.chat, body.message, history, data)


@router.post("/ai/tool-details")
async def tool_details(body: NameIn, _: User = Depends(require_editor)):
    if not get_settings().gemini_api_key:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "GEMINI_API_KEY não configurada no servidor.")
    try:
        return await run_in_threadpool(rag.tool_details, body.name) or {}
    except Exception as e:  # noqa: BLE001
        log.exception("Falha ao gerar detalhes")
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Falha ao consultar o modelo de IA.") from e


@router.post("/ai/tool-icon")
async def tool_icon(body: NameIn, _: User = Depends(require_editor)):
    if not get_settings().gemini_api_key:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "GEMINI_API_KEY não configurada no servidor.")
    try:
        return {"dataUrl": await run_in_threadpool(rag.tool_icon, body.name)}
    except Exception as e:  # noqa: BLE001
        log.exception("Falha ao gerar ícone")
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Falha ao consultar o modelo de IA.") from e
