/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Group, Category, Tool, Tag } from "../types";
import { 
  BookOpen, 
  Layers, 
  HelpCircle, 
  Network, 
  Flame, 
  GitBranch, 
  FileText, 
  Maximize2, 
  Info, 
  Compass, 
  CheckCircle2, 
  Cpu,
  ChevronRight
} from "lucide-react";
import { cn } from "../lib/utils";

interface DocumentationViewProps {
  groups: Group[];
  categories: Category[];
  tools: Tool[];
  allTags: Tag[];
}

export const DocumentationView: React.FC<DocumentationViewProps> = ({
  groups,
  categories,
  tools,
  allTags,
}) => {
  const [activeTab, setActiveTab] = useState<"architecture" | "layers" | "views">("architecture");
  const [selectedGroupDetail, setSelectedGroupDetail] = useState<string | null>(groups[0]?.id || null);

  // Cross architecture summary stats
  const totalGroups = groups.length;
  const totalCategories = categories.length;
  const totalTools = tools.length;

  return (
    <div className="max-w-[1200px] mx-auto space-y-8 animate-fade-in pb-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6 mb-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-100">
            <BookOpen size={20} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-800">
              Documentação de Arquitetura
            </h1>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-1">
              Guia conceitual, funcional e de visualização do ecossistema
            </p>
          </div>
        </div>
      </div>

      {/* Internal Tabs */}
      <div className="flex border-b border-slate-200 gap-1 overflow-x-auto pb-px">
        <button
          onClick={() => setActiveTab("architecture")}
          className={cn(
            "px-4 py-3.5 text-xs font-bold transition-all border-b-2 uppercase tracking-wider whitespace-nowrap flex items-center gap-2",
            activeTab === "architecture"
              ? "border-indigo-600 text-indigo-700 font-extrabold"
              : "border-transparent text-slate-550 hover:text-slate-800 hover:border-slate-300"
          )}
        >
          <Compass size={14} />
          Conceito Cross-Arquitetura
        </button>
        <button
          onClick={() => setActiveTab("layers")}
          className={cn(
            "px-4 py-3.5 text-xs font-bold transition-all border-b-2 uppercase tracking-wider whitespace-nowrap flex items-center gap-2",
            activeTab === "layers"
              ? "border-indigo-600 text-indigo-700 font-extrabold"
              : "border-transparent text-slate-550 hover:text-slate-800 hover:border-slate-300"
          )}
        >
          <Layers size={14} />
          Visão Macro e Subcamadas
        </button>
        <button
          onClick={() => setActiveTab("views")}
          className={cn(
            "px-4 py-3.5 text-xs font-bold transition-all border-b-2 uppercase tracking-wider whitespace-nowrap flex items-center gap-2",
            activeTab === "views"
              ? "border-indigo-600 text-indigo-700 font-extrabold"
              : "border-transparent text-slate-550 hover:text-slate-800 hover:border-slate-300"
          )}
        >
          <Cpu size={14} />
          Manual de Visualizadores
        </button>
      </div>

      {/* Grid Content based on Active Tab */}
      <AnimatePresence mode="wait">
        {activeTab === "architecture" && (
          <motion.div
            key="arch"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* The Concept of Cross Architecture */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-6">
              <div className="max-w-3xl space-y-4">
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <Compass className="text-indigo-600" size={18} />
                  O Que é a Arquitetura Cross?
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  A <strong>Arquitetura Cross</strong> é um paradigma de modelagem corporativa projetado para mapear, correlacionar e auditar de forma visual e intuitiva como as capacidades e sistemas de tecnologia estão distribuídos no ecossistema da organização. Ele busca evitar sobreposição de componentes e harmonizar o papel de cada camada nas discussões de novos projetos.
                </p>
                <p className="text-sm text-slate-600 leading-relaxed font-normal">
                  Diferente de visões estáticas ou simples catálogos de software, a arquitetura cross organiza a estrutura de REDES em três níveis hierárquicos coordenados:
                </p>
              </div>

              {/* Three Tier Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                <div className="p-5 rounded-xl border border-slate-100 bg-slate-50/50 space-y-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">
                    01
                  </div>
                  <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider">
                    Macrocamada (Grupo)
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Representa os grandes domínios ou fronteiras corporativas da arquitetura empresarial (ex: Frontend, Integração, Core, Segurança, Canais digitais). Delimita as divisões de orquestração técnica e governança estratégica que separam áreas de responsabilidades distintas em todo o ecossistema de redes e TI.
                  </p>
                </div>

                <div className="p-5 rounded-xl border border-slate-100 bg-slate-50/50 space-y-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-xs">
                    02
                  </div>
                  <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider">
                    Subcamada (Domínio/Categoria)
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Setor de nível médio que consolida e categoriza sistemas com fins técnicos ou funcionais equivalentes (ex: API Gateways, Banco de Dados Relacional, Motores de Decisão, Barramentos de Eventos). Organiza as competências operacionais promovendo a padronização e auxiliando na detecção visual de duplicidades redundantes.
                  </p>
                </div>

                <div className="p-5 rounded-xl border border-slate-100 bg-slate-50/50 space-y-3">
                  <div className="w-8 h-8 rounded-lg bg-violet-50 border border-violet-100 text-violet-600 flex items-center justify-center font-bold text-xs">
                    03
                  </div>
                  <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider">
                    Componente (Sistema)
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Consiste nas aplicações, APIs, microsserviços ou plataformas de software reais ativos e operando no ambiente (ex: Kong, OracleDB, Kafka). Eles pertencem de forma unívoca a uma subcamada técnica, mas se inter-relacionam transversalmente com as diversas tags de negócio facilitando mapeamentos dinâmicos.
                  </p>
                </div>
              </div>

              {/* Cross Principle Explanation */}
              <div className="p-5 border border-indigo-50 rounded-xl bg-indigo-50/20 flex gap-4 mt-4">
                <Info className="text-indigo-600 shrink-0 mt-0.5" size={16} />
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-indigo-900 uppercase tracking-wide">Transversalidade e Tags</h4>
                  <p className="text-xs text-indigo-750 leading-relaxed">
                    A transversalidade se completa com as <strong>Tags de Negócio ou Infraestrutura</strong> (como <em>Fixa, Móvel, Core, Plataf., Infra, Transp.</em>). Cada componente é marcado com tags para entendermos como sistemas idênticos ou complementares prestam serviços sob diferentes recortes de entrega de mercado e canais de acesso.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "layers" && (
          <motion.div
            key="layers"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8"
          >
            {/* Macro layers List on the Left, details with card summaries on the right */}
            <div className="lg:col-span-4 space-y-3">
              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block px-1">Macro Camadas Ativas</span>
              <div className="space-y-1.5">
                {groups.map((group) => {
                  const groupCats = categories.filter(c => c.groupId === group.id);
                  const isSelected = selectedGroupDetail === group.id;
                  return (
                    <button
                      key={group.id}
                      onClick={() => setSelectedGroupDetail(group.id)}
                      className={cn(
                        "w-full text-left p-3.5 rounded-xl transition-all border flex items-center justify-between group",
                        isSelected
                          ? "bg-indigo-600 border-indigo-700 text-white shadow-md shadow-indigo-100"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                      )}
                    >
                      <div className="min-w-0 pr-2">
                        <h4 className="text-[12px] font-bold truncate leading-snug">{group.title}</h4>
                        <span className={cn(
                          "text-[9px] font-semibold block mt-0.5",
                          isSelected ? "text-indigo-100" : "text-slate-400"
                        )}>
                          {groupCats.length} {groupCats.length === 1 ? "Subcamada" : "Subcamadas"}
                        </span>
                      </div>
                      <ChevronRight size={14} className={cn(
                        "transition-transform",
                        isSelected ? "text-white" : "text-slate-400 group-hover:translate-x-0.5"
                      )} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Components/Sublayers detailed summary on the right */}
            <div className="lg:col-span-8">
              {selectedGroupDetail ? (() => {
                const group = groups.find(g => g.id === selectedGroupDetail);
                if (!group) return null;
                const groupSublayers = categories.filter(c => c.groupId === group.id);
                
                return (
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 space-y-6 shadow-sm">
                    {/* Header */}
                    <div className="border-b border-slate-100 pb-4">
                      <h3 className="text-base font-extrabold text-slate-800 uppercase tracking-tight">{group.title}</h3>
                      <p className="text-xs text-slate-450 leading-relaxed mt-1">{group.description || "Sem descrição disponível para essa macrocamada."}</p>
                    </div>

                    {/* Sublayers Section */}
                    <div className="space-y-5">
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Resumo Funcional das Subcamadas</h4>
                      {groupSublayers.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">Nenhuma subcamada cadastrada neste grupo.</p>
                      ) : (
                        <div className="space-y-4">
                          {groupSublayers.map((sublayer) => {
                            const sublayerTools = tools.filter(t => t.categoryId === sublayer.id);
                            return (
                              <div key={sublayer.id} className="p-4 rounded-xl border border-slate-100 bg-slate-55/10 hover:bg-slate-50/50 transition-colors space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                                    <h5 className="text-xs font-bold text-slate-755 uppercase tracking-wide truncate">
                                      {sublayer.title}
                                    </h5>
                                  </div>
                                </div>
                                
                                {sublayer.description && (
                                  <p className="text-xs text-slate-500 leading-relaxed pl-3 border-l border-slate-200">
                                    {sublayer.description}
                                  </p>
                                )}

                                {/* Systems overview summary */}
                                {sublayerTools.length > 0 ? (
                                  <div className="pt-1.5">
                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 pl-3">Sistemas Mapeados</span>
                                    <div className="flex flex-wrap gap-1.5 pl-3">
                                      {sublayerTools.map((t) => (
                                        <div key={t.id} className="group/tool relative flex items-center gap-1.5 px-2 py-1 border border-slate-200/60 bg-white rounded-lg hover:border-indigo-150 transition-colors shadow-2xs">
                                          {t.logoUrl ? (
                                            <img
                                              src={t.logoUrl}
                                              alt={t.name}
                                              className="w-3.5 h-3.5 object-contain"
                                              referrerPolicy="no-referrer"
                                            />
                                          ) : (
                                            <span className="w-3.5 h-3.5 rounded bg-indigo-50 border border-indigo-100 font-extrabold text-[7px] text-indigo-500 uppercase flex items-center justify-center">
                                              {t.name.slice(0, 2)}
                                            </span>
                                          )}
                                          <span className="text-[10px] font-bold text-slate-700">{t.name}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                ) : (
                                  <p className="text-[10px] text-slate-400 italic pl-3">Nenhum sistema catalogado nesta subcamada.</p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })() : (
                <div className="bg-slate-50 border border-dashed border-slate-200 rounded-2xl h-64 flex flex-col items-center justify-center text-center p-6 text-slate-400">
                  <Layers size={24} className="mb-2 text-slate-300" />
                  <p className="text-xs font-semibold">Selecione uma macrocamada na lista ao lado para ver o detalhamento.</p>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {activeTab === "views" && (
          <motion.div
            key="views"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* Visualizer manual cards explaining Sankey, Heatmap, C4 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Flow Map Visualizer Card */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col h-full shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center">
                    <Network size={16} />
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider">Flow Map (Sankey)</h3>
                </div>
                <div className="flex-grow space-y-3.5">
                  <p className="text-xs text-slate-500 leading-relaxed font-bold">
                    O Flow Map mapeia o ciclo de dependências de ponta a ponta na arquitetura corporativa.
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-slate-600 leading-snug">
                        <strong>Esquerda (Subcamadas):</strong> Mostra a origem e o agrupamento das capacidades técnicas.
                      </p>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-slate-600 leading-snug">
                        <strong>Centro (Sistemas):</strong> O bloco central de intermediação técnica e lógica.
                      </p>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-slate-600 leading-snug">
                        <strong>Direita (Tags):</strong> Mostra a entrega final nos canais e modelos (Móvel, Fixa, Core, etc).
                      </p>
                    </div>
                    <div className="flex items-start gap-2 pt-1 border-t border-slate-100">
                      <Info size={13} className="text-indigo-500 shrink-0 mt-0.5" />
                      <p className="text-[10px] text-slate-400 leading-snug leading-relaxed italic">
                        <strong>Regra de Unicidade:</strong> Sempre que sistemas tiverem o mesmo nome, eles coincidem em um único bloco visual de conexão para evitar poluição visual e ilustrar interfaces unificadas.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Heatmap Visualizer Card */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col h-full shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-red-50 border border-red-100 text-red-650 flex items-center justify-center">
                    <Flame size={16} />
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider">Heatmap de Tags</h3>
                </div>
                <div className="flex-grow space-y-3.5">
                  <p className="text-xs text-slate-500 leading-relaxed font-bold">
                    O Heatmap fornece uma matriz dinâmica de sobreposição de componentes e tags.
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-slate-600 leading-snug">
                        <strong>Matrix Eixos:</strong> Cruzamentos nos eixos de Subcamadas (Linhas) e Tags de Negócio (Colunas).
                      </p>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-slate-600 leading-snug">
                        <strong>Destaque de Cor:</strong> Células preenchidas indicam sistemas ativos operando com aquela tag de forma cruzada.
                      </p>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-slate-600 leading-snug">
                        <strong>Análise de Gaps:</strong> Espaços em azul claro ou desativados facilitam destacar ausência de arquitetura e sobreposições desnecessárias de ativos.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* C4 Model Visualizer Card */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col h-full shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center">
                    <GitBranch size={16} />
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider">Visualização C4 Model</h3>
                </div>
                <div className="flex-grow space-y-3.5">
                  <p className="text-xs text-slate-550 leading-relaxed font-bold">
                    Análise estática estruturada baseada no modelo padrão C4 com renderização Mermaid.js.
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-slate-600 leading-snug">
                        <strong>Padrão Estático:</strong> Proporciona diagramas estruturais claros que decompõem o ecossistema e mostram relacionamentos de nível.
                      </p>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-slate-600 leading-snug">
                        <strong>Níveis do C4:</strong> Abstração que evolui progressivamente de Contexto de Sistemas (Nível 1) a Contêineres (Nível 2).
                      </p>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 size={13} className="text-emerald-500 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-slate-600 leading-snug">
                        <strong>Funcionamento:</strong> Usa diagramas interativos gerados por código Mermaid integrados em cada macrocamada corporativa.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
