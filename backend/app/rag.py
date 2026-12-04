# SPDX-License-Identifier: Apache-2.0
"""Assistente RAG e geração de conteúdo por IA, agora rodando no servidor.

Adaptado do antigo rag_backend.py. Diferenças:
- o contexto vem do banco, não do navegador (o cliente não consegue injetar dados);
- as chaves de API ficam só no servidor;
- sem chave configurada, responde em modo local mostrando o contexto encontrado.
"""

from __future__ import annotations

import base64
import json
import logging
import unicodedata
from typing import Any

from .config import get_settings

log = logging.getLogger(__name__)

SYSTEM_INSTRUCTION = (
    "Você é o arquiteto principal deste portal de arquitetura.\n"
    "Responda dúvidas de desenvolvedores, gerentes de produto e diretores de engenharia "
    "com base EXCLUSIVAMENTE nos dados do contexto abaixo.\n\n"
    "Diretrizes:\n"
    "1. Seja técnico, preciso e estruturado.\n"
    "2. Use Markdown (tabelas, listas, negrito) para facilitar a leitura.\n"
    "3. Se um sistema não estiver no contexto, diga que ele não foi mapeado no portal "
    "e sugira cadastrá-lo.\n"
    "4. Nunca invente dados que não estejam no contexto.\n"
)


def _norm(s: str) -> str:
    return unicodedata.normalize("NFD", s or "").encode("ascii", "ignore").decode().lower()


def build_context(query: str, data: dict[str, Any], limit_tools: int = 40) -> str:
    q = _norm(query)
    words = [w for w in q.replace("?", " ").split() if len(w) > 2]
    cats = {c["id"]: c for c in data.get("categories", [])}
    groups = {g["id"]: g for g in data.get("groups", [])}
    tags = {t["id"]: t["name"] for t in data.get("tags", [])}

    def score(text: str) -> int:
        t = _norm(text)
        return (5 if q and q in t else 0) + sum(1 for w in words if w in t)

    ranked = []
    for tool in data.get("tools", []):
        cat = cats.get(tool.get("categoryId"), {})
        grp = groups.get(cat.get("groupId"), {})
        blob = " ".join([tool.get("name", ""), tool.get("description", ""), tool.get("purpose") or "", tool.get("vendor") or "",
                         tool.get("owner") or "", cat.get("title", ""), grp.get("title", "")])
        ranked.append((score(blob), tool, cat, grp))
    ranked.sort(key=lambda r: -r[0])
    hits = [r for r in ranked if r[0] > 0][:limit_tools] or ranked[:8]

    ucs = [u for u in data.get("useCases", []) if score(u.get("title", "") + " " + (u.get("description") or "")) > 0]
    ucs = ucs[:5] or data.get("useCases", [])[:3]

    kb = ["=== CONTEXTO DA ARQUITETURA (BANCO DO PORTAL) ===",
          f"Projeto: {data.get('settings', {}).get('projectName', 'Portal de Arquitetura')}", "",
          "--- MACRO CAMADAS ---"]
    kb += [f"- {g['title']}: {g.get('description') or 'sem descrição'}" for g in data.get("groups", [])]
    kb += ["", "--- SISTEMAS RELEVANTES ---"]
    for _, tool, cat, grp in hits:
        names = [tags[t] for t in tool.get("tagIds", []) if t in tags]
        kb.append(f"• {tool['name']} | camada: {grp.get('title', '?')} | categoria: {cat.get('title', '?')}")
        if tool.get("description"):
            kb.append(f"  descrição: {tool['description']}")
        for key, label in (("purpose", "para que serve"), ("usage", "como é usado"), ("accessUrl", "acesso"),
                           ("accessInstructions", "como acessar"), ("owner", "responsável"), ("contact", "contato"),
                           ("lifecycle", "ciclo de vida"), ("vendor", "fornecedor")):
            if tool.get(key):
                kb.append(f"  {label}: {tool[key]}")
        if names:
            kb.append(f"  tags: {', '.join(names)}")
    if ucs:
        kb += ["", "--- CASOS DE USO ---"]
        kb += [f"• {u['title']}: {u.get('description') or 'sem descrição'}" for u in ucs]
    return "\n".join(kb)


def chat(message: str, history: list[dict[str, str]], data: dict[str, Any]) -> dict[str, str]:
    s = get_settings()
    context = build_context(message, data)
    prompt = f"{context}\n\nPergunta do usuário: {message}"

    if s.gemini_api_key:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=s.gemini_api_key)
            contents = [
                types.Content(role="user" if h.get("role") == "user" else "model", parts=[types.Part.from_text(text=h.get("content", ""))])
                for h in history[-12:]
            ]
            contents.append(types.Content(role="user", parts=[types.Part.from_text(text=prompt)]))
            resp = client.models.generate_content(
                model=s.gemini_text_model, contents=contents,
                config=types.GenerateContentConfig(system_instruction=SYSTEM_INSTRUCTION, temperature=0.3),
            )
            return {"response": resp.text or "", "strategy": f"{s.gemini_text_model}-rag"}
        except Exception:  # noqa: BLE001
            log.exception("Falha ao chamar o Gemini")
    elif s.openai_api_key:
        try:
            from openai import OpenAI

            client = OpenAI(api_key=s.openai_api_key)
            msgs = [{"role": "system", "content": f"{SYSTEM_INSTRUCTION}\n\n{context}"}]
            msgs += [{"role": "user" if h.get("role") == "user" else "assistant", "content": h.get("content", "")} for h in history[-12:]]
            msgs.append({"role": "user", "content": message})
            out = client.chat.completions.create(model=s.openai_model, messages=msgs, temperature=0.3)
            return {"response": out.choices[0].message.content or "", "strategy": f"{s.openai_model}-rag"}
        except Exception:  # noqa: BLE001
            log.exception("Falha ao chamar a OpenAI")

    return {
        "response": (
            "### Modo local (sem modelo de IA configurado)\n\n"
            f"Pergunta: *{message}*\n\n"
            "Para respostas geradas por IA, defina `GEMINI_API_KEY` ou `OPENAI_API_KEY` no ambiente do container.\n\n"
            "Contexto encontrado no cadastro:\n\n```text\n" + context + "\n```"
        ),
        "strategy": "local-context",
    }


def tool_details(name: str) -> dict[str, str] | None:
    s = get_settings()
    if not s.gemini_api_key:
        return None
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=s.gemini_api_key)
    resp = client.models.generate_content(
        model=s.gemini_text_model,
        contents=(
            "Você é curador de um landscape de tecnologia. Dê uma descrição de 2 frases em português "
            f'e a URL oficial do sistema ou software chamado "{name}".'
        ),
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema={
                "type": "OBJECT",
                "properties": {"description": {"type": "STRING"}, "website": {"type": "STRING"}},
                "required": ["description", "website"],
            },
        ),
    )
    return json.loads(resp.text) if resp.text else None


def tool_icon(name: str) -> str | None:
    s = get_settings()
    if not s.gemini_api_key:
        return None
    from google import genai

    client = genai.Client(api_key=s.gemini_api_key)
    resp = client.models.generate_content(
        model=s.gemini_image_model,
        contents=(
            f'Crie um ícone de logo minimalista e profissional para a ferramenta "{name}". '
            "Estilo flat, centralizado, alto contraste, sem texto."
        ),
    )
    for cand in resp.candidates or []:
        for part in (cand.content.parts if cand.content else []) or []:
            if part.inline_data and part.inline_data.data:
                data = part.inline_data.data
                b64 = data if isinstance(data, str) else base64.b64encode(data).decode()
                return f"data:{part.inline_data.mime_type};base64,{b64}"
    return None
