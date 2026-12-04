# SPDX-License-Identifier: Apache-2.0
"""Ponto de entrada da Vercel (Python runtime).

A Vercel procura uma instância `FastAPI` chamada `app` em `index.py` na raiz. A aplicação
real fica em `backend/app/main.py`; este arquivo só coloca `backend/` no caminho de import
para que o pacote `app` (e o Alembic) funcionem igual ao container.
Fora da Vercel use o Dockerfile / docker-compose (ver docs/07-operacao.md).
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "backend"))

from fastapi import FastAPI  # noqa: E402

from app.main import app as _app  # noqa: E402

app: FastAPI = _app
