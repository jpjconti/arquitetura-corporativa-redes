/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { 
  Sparkles, 
  X, 
  Send, 
  Bot, 
  Settings, 
  AlertCircle, 
  Brain, 
  Database, 
  HelpCircle, 
  ChevronRight, 
  RefreshCw,
  Terminal,
  FileText
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { LandscapeData, LandscapeSettings } from "../types";
import { cn } from "../lib/utils";

interface RagChatPanelProps {
  isOpen: boolean;
  onClose: () => void;
  data: LandscapeData;
  onOpenSettings: () => void;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  isError?: boolean;
}

export function RagChatPanel({ isOpen, onClose, data, onOpenSettings }: RagChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Olá! Eu sou o seu **Assistente de Arquitetura RAG**.\n\nEstou sincronizado em tempo real com todos os dados do seu portal. Posso responder a dúvidas sobre os sistemas, mapear fluxos de negócio, listar integrações ou gerar relatórios de dependência.\n\nSe você possui um **backend RAG em Python**, você pode configurar o seu endpoint nas **Configurações do Projeto** para processar suas perguntas com seu próprio modelo de IA de forma agnóstica.\n\nQual a sua dúvida sobre nossa arquitetura hoje?",
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<"local" | "custom_endpoint">("local");
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Check if custom endpoint is configured in project settings
  // O RAG roda no próprio servidor; um endpoint externo pode ser configurado nas Configurações.
  const customEndpoint = data.settings?.ragEndpoint || "/api/rag/chat";
  const customHeadersStr = data.settings?.ragHeaders || "";

  // Auto-detect mode based on configured settings
  useEffect(() => {
    if (customEndpoint) {
      setMode("custom_endpoint");
    } else {
      setMode("local");
    }
  }, [customEndpoint]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Suggestions chips
  const suggestions = [
    { label: "Resumo Geral da Arquitetura", query: "Gere um resumo geral de toda a arquitetura atual" },
    { label: "Sistemas por Grupos", query: "Quais são os grupos de sistemas e as ferramentas em cada um?" },
    { label: "Análise de Tags", query: "Quais são as tags mais usadas e quais sistemas as utilizam?" },
    { label: "Quais são os Casos de Uso?", query: "Liste todos os casos de uso de negócio cadastrados" }
  ];

  // Client-side local intelligent analysis engine (Fallback)
  const generateLocalResponse = (query: string): string => {
    const q = query.toLowerCase();
    
    const totalGroups = data.groups?.length || 0;
    const totalCategories = data.categories?.length || 0;
    const totalTools = data.tools?.length || 0;
    const totalTags = data.tags?.length || 0;
    const totalUseCases = data.useCases?.length || 0;

    // 1. General Summary
    if (q.includes("resumo") || q.includes("arquitetura") || q.includes("geral") || q.includes("visão") || q.includes("visao")) {
      let response = `### 📊 Resumo da Arquitetura do Portal\n\n`;
      response += `Atualmente, o ecossistema **${data.settings.projectName || "Portal"}** possui a seguinte estrutura de dados:\n\n`;
      response += `- **Grupos de Camadas (Domínios)**: ${totalGroups}\n`;
      response += `- **Classificações (Categorias)**: ${totalCategories}\n`;
      response += `- **Sistemas / Ferramentas**: ${totalTools}\n`;
      response += `- **Casos de Uso (C4 Model)**: ${totalUseCases}\n`;
      response += `- **Tags de Atributos**: ${totalTags}\n\n`;

      if (totalGroups > 0) {
        response += `#### 🏛️ Grupos de Macro-Camadas:\n`;
        data.groups.forEach(g => {
          const catIds = data.categories.filter(c => c.groupId === g.id).map(c => c.id);
          const toolCount = data.tools.filter(t => catIds.includes(t.categoryId)).length;
          response += `- **${g.title}**: ${g.description || "Sem descrição"} _(${toolCount} sistemas)_\n`;
        });
      } else {
        response += `\n⚠️ Nenhum grupo de arquitetura cadastrado ainda. Vá em "Editar" para criar grupos!\n`;
      }

      if (totalUseCases > 0) {
        response += `\n#### 🔄 Casos de Uso Mapeados:\n`;
        data.useCases?.forEach(uc => {
          response += `- **${uc.title}**: ${uc.description || "Sem descrição"}\n`;
        });
      }

      return response;
    }

    // 2. Systems by group / categorization
    if (q.includes("grupo") || q.includes("camada") || q.includes("sistemas por") || q.includes("onde estão")) {
      if (totalGroups === 0) {
        return "Nenhum grupo ou sistema cadastrado neste portal para listar.";
      }

      let response = `### 🏛️ Mapeamento de Sistemas por Grupos de Negócio\n\n`;
      data.groups.forEach(g => {
        const groupCategories = data.categories.filter(c => c.groupId === g.id);
        response += `#### 📁 ${g.title}\n`;
        response += `_${g.description || "Sem descrição de escopo."}_\n\n`;
        
        if (groupCategories.length === 0) {
          response += `  _Nenhuma categoria cadastrada sob este grupo._\n\n`;
        } else {
          groupCategories.forEach(cat => {
            const catTools = data.tools.filter(t => t.categoryId === cat.id);
            response += `  - **${cat.title}**:\n`;
            if (catTools.length === 0) {
              response += `    _Nenhum sistema cadastrado nesta categoria._\n`;
            } else {
              catTools.forEach(t => {
                const tagsList = t.tagIds ? data.tags.filter(tag => t.tagIds?.includes(tag.id)).map(tag => tag.name).join(", ") : "";
                response += `    - **${t.name}** - ${t.description} ${tagsList ? `_(${tagsList})_` : ""}\n`;
              });
            }
          });
          response += `\n`;
        }
      });
      return response;
    }

    // 3. Use Cases / Flows
    if (q.includes("caso") || q.includes("fluxo") || q.includes("negocio") || q.includes("usecase") || q.includes("use case") || q.includes("cenário")) {
      if (totalUseCases === 0) {
        return "### 🔄 Casos de Uso Mapeados\n\nNão há nenhum caso de uso cadastrado neste ecossistema no momento. Acesse a área administrativa para cadastrar novos fluxos de negócio com diagramas C4 interativos!";
      }

      let response = `### 🔄 Casos de Uso de Negócio (${totalUseCases} mapeados)\n\n`;
      data.useCases?.forEach(uc => {
        response += `#### 🔹 ${uc.title}\n`;
        response += `${uc.description || "Sem descrição adicional detalhada."}\n`;
        if (uc.mermaidCode) {
          response += `- _Possui diagrama de sequência / arquitetura Mermaid C4 associado._\n`;
        }
        if (uc.imageUrl) {
          response += `- _Possui imagem do diagrama anexada._\n`;
        }
        response += `\n`;
      });
      return response;
    }

    // 4. Tags
    if (q.includes("tag") || q.includes("etiqueta") || q.includes("atributo") || q.includes("classificação")) {
      if (totalTags === 0) {
        return "Nenhuma tag cadastrada globalmente no sistema.";
      }

      let response = `### 🏷️ Análise de Atributos e Tags Globais\n\n`;
      data.tags.forEach(tag => {
        const matchingTools = data.tools.filter(t => t.tagIds?.includes(tag.id));
        response += `- **${tag.name}**: ${matchingTools.length} sistema(s) associado(s)\n`;
        if (matchingTools.length > 0) {
          response += `  _Sistemas: ${matchingTools.map(t => t.name).join(", ")}_\n`;
        }
      });
      return response;
    }

    // 5. Specific Tool Search
    const foundTools = data.tools.filter(t => q.includes(t.name.toLowerCase()));
    if (foundTools.length > 0) {
      let response = `### 🔍 Encontrei informações sobre o(s) seguinte(s) sistema(s):\n\n`;
      foundTools.forEach(t => {
        const cat = data.categories.find(c => c.id === t.categoryId);
        const group = cat ? data.groups.find(g => g.id === cat.groupId) : null;
        const tagsList = t.tagIds ? data.tags.filter(tag => t.tagIds?.includes(tag.id)).map(tag => tag.name) : [];
        
        response += `#### 🚀 ${t.name}\n`;
        response += `* **Descrição**: ${t.description}\n`;
        if (cat) response += `* **Categoria**: ${cat.title}\n`;
        if (group) response += `* **Grupo / Camada**: ${group.title}\n`;
        if (t.website) response += `* **Website**: [Acessar Link](${t.website})\n`;
        if (tagsList.length > 0) response += `* **Tags**: ${tagsList.map(tag => `\`${tag}\``).join(" ")}\n`;
        if (t.stars) response += `* **Popularidade**: ⭐ ${t.stars}\n`;
        response += `\n`;
      });
      return response;
    }

    // No specific category found, let's look for keyword matching
    const matchingWords = data.tools.filter(t => t.description.toLowerCase().includes(q) || t.name.toLowerCase().includes(q));
    if (matchingWords.length > 0) {
      let response = `### 🔍 Resultados da Busca no Ecossistema:\n\nSistemas correspondentes à busca:\n\n`;
      matchingWords.forEach(t => {
        response += `- **${t.name}**: ${t.description}\n`;
      });
      return response;
    }

    // Default reply
    return `### 🤔 Entendi sua dúvida!\n\nNo modo **Análise Local**, posso vasculhar todos os dados brutos e gerar relatórios instantâneos. Experimente perguntar algo como:\n\n- _"Gere um resumo geral da arquitetura"_\n- _"Quais são os grupos de sistemas?"_\n- _"Quais sistemas utilizam a tag Core?"_\n\nSe você deseja processar essa pergunta usando uma IA generativa ou RAG avançado, insira um **Endpoint RAG em Python** nas **Configurações do Projeto** (ícone de engrenagem no topo) para conectar seu pipeline de processamento agnóstico!`;
  };

  const handleSend = async (textToSend?: string) => {
    const queryText = textToSend || input;
    if (!queryText.trim()) return;

    if (!textToSend) setInput("");

    const userMsgId = Date.now().toString();
    const newUserMsg: Message = {
      id: userMsgId,
      role: "user",
      content: queryText,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, newUserMsg]);
    setIsLoading(true);

    try {
      if (mode === "custom_endpoint" && customEndpoint) {
        // Build customized headers
        let headers: Record<string, string> = {
          "Content-Type": "application/json"
        };

        if (customHeadersStr) {
          try {
            const parsed = JSON.parse(customHeadersStr);
            headers = { ...headers, ...parsed };
          } catch (e) {
            console.warn("Erro ao fazer parse dos custom headers, usando apenas Content-Type JSON", e);
          }
        }

        // Structure payload as agnostic RAG payload (including raw active context)
        const payload = {
          message: queryText,
          history: messages.map(m => ({ role: m.role, content: m.content })),
          context: {
            settings: data.settings,
            groups: data.groups,
            categories: data.categories,
            tools: data.tools,
            tags: data.tags,
            useCases: data.useCases || []
          }
        };

        const res = await fetch(customEndpoint, {
          method: "POST",
          credentials: "same-origin",
          headers,
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          throw new Error(`O servidor respondeu com status ${res.status}`);
        }

        const responseData = await res.json();
        
        // Custom endpoints can return { response: "..." } or { reply: "..." } or { text: "..." }
        const answer = responseData.response || responseData.reply || responseData.text || JSON.stringify(responseData);

        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          role: "assistant",
          content: answer,
          timestamp: new Date()
        }]);

      } else {
        // Fallback or explicit Local Context Mode
        // Simulate minor thinking timeout
        await new Promise(resolve => setTimeout(resolve, 800));
        const reply = generateLocalResponse(queryText);
        
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          role: "assistant",
          content: reply,
          timestamp: new Date()
        }]);
      }
    } catch (error: any) {
      console.error("RAG fetch error:", error);
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: "assistant",
        content: `### ❌ Erro de Conexão com o RAG\n\nNão foi possível obter resposta do endpoint RAG configurado em:\n\`${customEndpoint}\`\n\n**Detalhe do erro:**\n_${error.message || "Falha na requisição de rede (CORS ou Servidor Offline)"}_\n\nCertifique-se de que seu backend Python está ativo, na porta correta, e com os middlewares CORS configurados para aceitar requisições de origem cruzada.`,
        timestamp: new Date(),
        isError: true
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop for mobile devices */}
          <div 
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 md:hidden animate-fade-in"
          />

          {/* Sidebar Drawer */}
          <motion.aside
            initial={{ x: "100%", opacity: 0.95 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "100%", opacity: 0.95 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed right-0 top-0 bottom-0 w-full sm:w-[420px] bg-white border-l border-slate-200 z-50 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <header className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between shadow-md shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-indigo-500 rounded-lg text-white shadow-sm flex items-center justify-center">
                  <Brain size={16} className="animate-pulse" />
                </div>
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-indigo-200">
                    BoxInBox Assistant
                  </h3>
                  <p className="text-[10px] text-slate-300 font-bold tracking-tight">
                    Chat Inteligente & RAG LLM
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={onOpenSettings}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-all"
                  title="Configurar Endpoint RAG"
                >
                  <Settings size={14} />
                </button>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-all"
                >
                  <X size={15} />
                </button>
              </div>
            </header>

            {/* Mode Selector / Sync Info Bar */}
            <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[9px] font-bold text-slate-500 select-none shrink-0">
              <div className="flex items-center gap-1.5">
                <Database size={11} className="text-indigo-500" />
                <span>
                  Contexto: <strong className="text-indigo-600">{(data.tools?.length || 0)} Sistemas</strong> sincronizados
                </span>
              </div>
              
              <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-full p-0.5">
                <button
                  onClick={() => setMode("local")}
                  className={cn(
                    "px-2 py-0.5 rounded-full transition-all",
                    mode === "local" ? "bg-slate-900 text-white" : "text-slate-400"
                  )}
                >
                  Análise Local
                </button>
                <button
                  onClick={() => {
                    if (customEndpoint) {
                      setMode("custom_endpoint");
                    } else {
                      alert("Configure o endereço da API RAG em Python clicando na engrenagem de configurações acima.");
                    }
                  }}
                  className={cn(
                    "px-2 py-0.5 rounded-full transition-all flex items-center gap-0.5",
                    mode === "custom_endpoint" ? "bg-indigo-600 text-white" : "text-slate-400"
                  )}
                >
                  Python Backend
                </button>
              </div>
            </div>

            {/* Active Mode Banner */}
            {mode === "custom_endpoint" && (
              <div className="bg-indigo-50/50 border-b border-indigo-100/50 px-4 py-1.5 flex items-center justify-between text-[9px] font-bold text-indigo-700 shrink-0">
                <span className="truncate max-w-[280px]">
                  RAG: {customEndpoint}
                </span>
                <span className="flex items-center gap-1 shrink-0 bg-indigo-100 text-indigo-800 px-1.5 py-0.5 rounded-md">
                  <Terminal size={9} /> Ativo
                </span>
              </div>
            )}

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/25">
              <AnimatePresence initial={false}>
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={cn(
                      "flex gap-3",
                      msg.role === "user" ? "flex-row-reverse" : "flex-row"
                    )}
                  >
                    {/* Avatar */}
                    <div className={cn(
                      "w-7 h-7 rounded-xl flex items-center justify-center shrink-0 shadow-xs",
                      msg.role === "user" 
                        ? "bg-slate-800 text-white" 
                        : msg.isError 
                          ? "bg-rose-50 border border-rose-150 text-rose-500" 
                          : "bg-indigo-600 text-white"
                    )}>
                      {msg.role === "user" ? (
                        <span className="text-[10px] font-extrabold uppercase">Eu</span>
                      ) : (
                        <Bot size={13} />
                      )}
                    </div>

                    {/* Speech Bubble */}
                    <div className={cn(
                      "max-w-[82%] rounded-2xl p-3.5 text-xs leading-relaxed shadow-sm",
                      msg.role === "user"
                        ? "bg-slate-800 text-white rounded-tr-xs"
                        : msg.isError
                          ? "bg-rose-50/80 border border-rose-100 text-slate-800 rounded-tl-xs"
                          : "bg-white border border-slate-200 text-slate-800 rounded-tl-xs"
                    )}>
                      <div className="markdown-body space-y-2 whitespace-pre-wrap font-semibold">
                        {msg.content.split("\n\n").map((paragraph, pIdx) => {
                          // Very simple markdown bold/italic parser for assistant replies
                          let formattedText = paragraph;
                          
                          // Handle bold headings (###)
                          if (formattedText.startsWith("### ")) {
                            return (
                              <h4 key={pIdx} className="text-xs font-black text-slate-900 uppercase tracking-wide pt-1 pb-0.5 flex items-center gap-1.5 border-b border-slate-100/80 mb-1">
                                {formattedText.replace("### ", "")}
                              </h4>
                            );
                          }
                          // Handle bold secondary headings (####)
                          if (formattedText.startsWith("#### ")) {
                            return (
                              <h5 key={pIdx} className="text-[10px] font-black text-slate-700 uppercase tracking-widest block pt-1">
                                {formattedText.replace("#### ", "")}
                              </h5>
                            );
                          }

                          // Render simple list lines
                          if (formattedText.includes("\n- ") || formattedText.startsWith("- ")) {
                            const lines = formattedText.split("\n");
                            return (
                              <ul key={pIdx} className="space-y-1 list-disc list-inside pl-1 text-slate-600 font-medium">
                                {lines.map((line, lIdx) => {
                                  let lineClean = line.trim().substring(2);
                                  // replace **bold**
                                  lineClean = lineClean.replace(/\*\*(.*?)\*\*/g, "$1");
                                  // replace _italic_
                                  lineClean = lineClean.replace(/_(.*?)_/g, "$1");
                                  // replace `code`
                                  lineClean = lineClean.replace(/`(.*?)`/g, "$1");
                                  return (
                                    <li key={lIdx} className="text-slate-600">
                                      {lineClean}
                                    </li>
                                  );
                                })}
                              </ul>
                            );
                          }

                          // Simple regex bold replace **
                          const parts = [];
                          let remaining = formattedText;
                          const boldRegex = /\*\*(.*?)\*\*/g;
                          let match;
                          let lastIndex = 0;

                          while ((match = boldRegex.exec(formattedText)) !== null) {
                            parts.push(formattedText.substring(lastIndex, match.index));
                            parts.push(<strong key={match.index} className="font-extrabold text-slate-900">{match[1]}</strong>);
                            lastIndex = boldRegex.lastIndex;
                          }
                          parts.push(formattedText.substring(lastIndex));

                          return (
                            <p key={pIdx} className={cn(
                              msg.role === "user" ? "text-slate-100" : "text-slate-600 font-medium"
                            )}>
                              {parts.length > 0 ? parts : formattedText}
                            </p>
                          );
                        })}
                      </div>

                      {msg.isError && mode === "custom_endpoint" && (
                        <div className="mt-3 pt-3 border-t border-rose-100/50 flex justify-end">
                          <button
                            onClick={() => {
                              setMode("local");
                              const lastUserMsg = [...messages].reverse().find(m => m.role === "user")?.content || "";
                              handleSend(lastUserMsg); // re-send as local
                            }}
                            className="flex items-center gap-1 py-1 px-2.5 bg-white text-indigo-600 hover:bg-slate-100 border border-indigo-100 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all"
                          >
                            <Brain size={10} /> Usar Análise Local
                          </button>
                        </div>
                      )}

                      <div className={cn(
                        "text-[8px] font-bold mt-2.5 flex items-center justify-end uppercase tracking-widest select-none",
                        msg.role === "user" ? "text-slate-400" : "text-slate-400"
                      )}>
                        {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </motion.div>
                ))}

                {isLoading && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex gap-3"
                  >
                    <div className="w-7 h-7 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
                      <Bot size={13} className="animate-spin" />
                    </div>
                    <div className="bg-white border border-slate-200 rounded-2xl p-3.5 rounded-tl-xs shadow-sm flex items-center gap-2">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest animate-pulse">
                        {mode === "custom_endpoint" ? "Consultando RAG Python..." : "Analisando ecossistema local..."}
                      </span>
                      <div className="flex gap-1">
                        <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Suggestions chips when history is short */}
              {messages.length <= 2 && !isLoading && (
                <div className="space-y-1.5 pt-2">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest pl-1">
                    Sugestões de Análise RAG
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {suggestions.map((sug, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSend(sug.query)}
                        className="w-full text-left bg-white hover:bg-slate-50 border border-slate-200/80 hover:border-slate-300 rounded-xl p-2.5 text-[10px] font-bold text-slate-600 hover:text-indigo-600 flex items-center justify-between transition-all group shadow-xs"
                      >
                        <span>{sug.label}</span>
                        <ChevronRight size={10} className="text-slate-400 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Form */}
            <footer className="p-4 bg-white border-t border-slate-200/80 shadow-inner shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-2xl p-1.5 pl-3.5 focus-within:ring-2 focus-within:ring-indigo-500/15 focus-within:border-indigo-500 focus-within:bg-white transition-all"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Pergunte aos dados do portal..."
                  disabled={isLoading}
                  className="flex-1 bg-transparent border-none outline-none text-xs font-semibold placeholder:text-slate-400 text-slate-800 disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={isLoading || !input.trim()}
                  className="bg-indigo-600 disabled:bg-slate-200 text-white p-2 rounded-xl hover:bg-indigo-700 transition-all shadow-md shadow-indigo-100 disabled:shadow-none shrink-0"
                >
                  <Send size={12} />
                </button>
              </form>
            </footer>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
