# FT-16 · Assistente RAG e enriquecimento por IA

**Status:** implementado · **Requisitos:** RF-090 a RF-092, RNF-012 · **Perfis:** todos usam o RAG; editor gera conteúdo

## Comportamento
- Botão "RAG Chat" abre o painel de conversa. Por padrão usa `POST /api/rag/chat` do próprio servidor;
  um endpoint externo pode ser configurado nas Configurações.
- O servidor monta o contexto a partir do banco (camadas, sistemas relevantes por palavras da pergunta,
  casos de uso) e chama Gemini (`GEMINI_API_KEY`) ou OpenAI (`OPENAI_API_KEY`). Sem chave, responde em
  modo local mostrando o contexto encontrado.
- Geração de descrição/site (`/api/ai/tool-details`) e ícone (`/api/ai/tool-icon`) para editores;
  sem `GEMINI_API_KEY` a API responde 503.
- As chaves nunca vão para o navegador (antes ficavam no bundle do Vite).

## Onde está no código
`components/RagChatPanel.tsx`, `services/aiService.ts`, `app/rag.py`, `app/routers/ai.py`.

## Testes
`test_rag_local_mode`.
