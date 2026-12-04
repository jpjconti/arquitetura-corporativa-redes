/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Category, Tool, Tag } from "../types";
import { Layers, Tag as TagIcon, Settings, Info, ArrowUpRight } from "lucide-react";
import { cn } from "../lib/utils";

interface GroupHeatmapProps {
  groupId: string;
  groupTitle: string;
  categories: Category[];
  tools: Tool[];
  allTags: Tag[];
  onSelectTool: (toolId: string) => void;
}

export function GroupHeatmap({
  groupId,
  groupTitle,
  categories,
  tools,
  allTags,
  onSelectTool,
}: GroupHeatmapProps) {
  // 1. Get items within this macro-group
  const activeCategories = categories.filter((cat) =>
    tools.some((tool) => tool.categoryId === cat.id)
  );

  const activeTags = allTags.filter((tag) =>
    tools.some((tool) => tool.tagIds?.includes(tag.id))
  );

  const [selectedCell, setSelectedCell] = useState<{ catId: string; tagId: string } | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{ catId: string; tagId: string } | null>(null);

  if (tools.length === 0) {
    return (
      <div className="p-12 text-center bg-slate-50/50 rounded-b-xl border border-slate-200 mt-2 flex flex-col items-center justify-center">
        <Layers size={32} className="text-slate-300 mb-2" />
        <p className="text-slate-400 text-xs font-semibold">
          Nenhum sistema cadastrado nas subcamadas deste grupo para exibir o heatmap.
        </p>
      </div>
    );
  }

  // Helper helper to get tools belonging to a category AND tag combination
  const getCellTools = (catId: string, tagId: string): Tool[] => {
    return tools.filter((t) => t.categoryId === catId && t.tagIds?.includes(tagId));
  };

  // Find cell with maximum density to normalize heat colors
  let maxDensity = 1;
  activeCategories.forEach((cat) => {
    activeTags.forEach((tag) => {
      const count = getCellTools(cat.id, tag.id).length;
      if (count > maxDensity) maxDensity = count;
    });
  });

  // Tailored color scale for heat representation
  const getHeatBgColor = (count: number, isSelected: boolean, isHovered: boolean) => {
    if (count === 0) {
      return isHovered 
        ? "bg-slate-100/80 border-slate-300" 
        : "bg-slate-50 border-slate-100 text-slate-300";
    }

    const ratio = count / maxDensity;

    if (isSelected) {
      return "bg-indigo-600 text-white border-indigo-700 shadow-lg scale-[1.03] z-10 ring-2 ring-indigo-300";
    }

    if (ratio <= 0.3) {
      return isHovered 
        ? "bg-indigo-100 border-indigo-300 text-indigo-700" 
        : "bg-indigo-50 border-indigo-100 text-indigo-600";
    }
    if (ratio <= 0.6) {
      return isHovered 
        ? "bg-indigo-200 border-indigo-400 text-indigo-850" 
        : "bg-indigo-150 border-indigo-200 text-indigo-800";
    }
    if (ratio <= 0.9) {
      return isHovered 
        ? "bg-indigo-400 border-indigo-500 text-white" 
        : "bg-indigo-300 border-indigo-300 text-white";
    }
    return isHovered 
      ? "bg-indigo-600 border-indigo-700 text-white" 
      : "bg-indigo-500 border-indigo-400 text-white";
  };

  // Cell currently active (prioritize selected, fallback to hovered)
  const activeCellDetails = selectedCell || hoveredCell;
  const activeCellTools = activeCellDetails 
    ? getCellTools(activeCellDetails.catId, activeCellDetails.tagId) 
    : [];
  
  const activeCat = activeCellDetails 
    ? activeCategories.find(c => c.id === activeCellDetails.catId) 
    : null;
  const activeTag = activeCellDetails 
    ? activeTags.find(t => t.id === activeCellDetails.tagId) 
    : null;

  return (
    <div className="p-4 bg-slate-50/20 border-t border-slate-100 flex flex-col w-full overflow-hidden">
      {/* Guia visual */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-slate-100 gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 uppercase tracking-wider text-[9px] text-slate-500 shadow-sm">
            <Layers size={11} /> Subdomínios (Eixo Y)
          </span>
          <span className="text-slate-400">×</span>
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 uppercase tracking-wider text-[9px] text-slate-500 shadow-sm">
            <TagIcon size={11} /> Tags (Eixo X)
          </span>
        </div>
        
        {/* Color Legend scale */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Densidade de Sistemas:</span>
          <div className="flex items-center gap-1">
            <div className="w-4 h-4 rounded bg-slate-100 border border-slate-200" title="Vazio" />
            <div className="w-4 h-4 rounded bg-indigo-50 border border-indigo-100" title="Pouco populado" />
            <div className="w-4 h-4 rounded bg-indigo-150 border border-indigo-200" title="Médio populado" />
            <div className="w-4 h-4 rounded bg-indigo-300 border border-indigo-300" title="Forte presença" />
            <div className="w-4 h-4 rounded bg-indigo-500 border border-indigo-400" title="Densidade Máxima" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Side: Dynamic Heatmap Matrix Grid */}
        <div className="lg:col-span-8 overflow-x-auto bg-white border border-slate-100 rounded-xl p-4 md:p-6 shadow-sm">
          <div className="min-w-[600px]">
            {/* Header Columns Labels */}
            <div className="grid" style={{ gridTemplateColumns: `185px repeat(${activeTags.length}, minmax(0, 1fr))` }}>
              {/* Corner label */}
              <div className="flex items-center justify-end pr-4 py-2 border-r border-b border-slate-100">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none">Subcamadas</span>
              </div>
              {/* Dynamic tag headers */}
              {activeTags.map((tag) => (
                <div 
                  key={tag.id} 
                  className="flex flex-col items-center justify-center py-2 px-1 border-b border-slate-100 text-center"
                >
                  <span className="text-[10px] font-black text-slate-700 uppercase tracking-wider truncate max-w-full">
                    {tag.name}
                  </span>
                  <span className="text-[8px] font-bold text-slate-400 leading-none mt-1">
                    Tag
                  </span>
                </div>
              ))}
            </div>

            {/* Matrix Rows */}
            <div className="divide-y divide-slate-100">
              {activeCategories.map((cat) => (
                <div 
                  key={cat.id} 
                  className="grid" 
                  style={{ gridTemplateColumns: `185px repeat(${activeTags.length}, minmax(0, 1fr))` }}
                >
                  {/* Left Label category */}
                  <div className="flex flex-col justify-center pr-4 py-3 border-r border-slate-100 text-right bg-slate-50/10">
                    <span className="text-[10px] font-extrabold text-slate-700 tracking-tight leading-snug">
                      {cat.title}
                    </span>
                    {cat.description && (
                      <span className="text-[9px] font-normal text-slate-400 mt-1 leading-normal">
                        {cat.description}
                      </span>
                    )}
                  </div>

                  {/* Dynamic Cell Map */}
                  {activeTags.map((tag) => {
                    const matchedTools = getCellTools(cat.id, tag.id);
                    const count = matchedTools.length;
                    const isSelected = selectedCell?.catId === cat.id && selectedCell?.tagId === tag.id;
                    const isHovered = hoveredCell?.catId === cat.id && hoveredCell?.tagId === tag.id;

                    return (
                      <div
                        key={`${cat.id}-${tag.id}`}
                        onClick={() => {
                          if (isSelected) {
                            setSelectedCell(null);
                          } else {
                            setSelectedCell({ catId: cat.id, tagId: tag.id });
                          }
                        }}
                        onMouseEnter={() => setHoveredCell({ catId: cat.id, tagId: tag.id })}
                        onMouseLeave={() => setHoveredCell(null)}
                        className={cn(
                          "m-1 p-2 rounded-lg border flex flex-col items-center justify-center cursor-pointer transition-all duration-200 select-none min-h-[52px]",
                          getHeatBgColor(count, isSelected, isHovered)
                        )}
                      >
                        <span className={cn(
                          "text-xs font-black leading-none",
                          count === 0 ? "opacity-30" : "opacity-100"
                        )}>
                          {count}
                        </span>
                        {count > 0 && (
                          <span className="text-[7.5px] uppercase tracking-wide font-bold mt-1 opacity-80 leading-none">
                            {count === 1 ? "sistema" : "sistemas"}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side: Interactive inspector for clicked / hovered cell */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden">
            {/* Header context card */}
            <div className="bg-slate-50 p-4 border-b border-slate-200">
              <div className="flex items-center gap-2 mb-1.5">
                <Info size={14} className="text-slate-500" />
                <h3 className="text-[11px] font-black tracking-wider text-slate-500 uppercase">
                  Inspetor de Sobreposição
                </h3>
              </div>
              <p className="text-[10px] text-slate-500 leading-snug">
                {selectedCell 
                  ? "Atualmente inspecionando cruzamento selecionado (Clique novamente para limpar)." 
                  : "Passe o cursor sobre os blocos coloridos do heatmap ou clique para fixar o cruzamento."
                }
              </p>
            </div>

            <div className="p-4">
              {activeCellDetails && (activeCat || activeTag) ? (
                <div className="space-y-4">
                  {/* Scope identifiers */}
                  <div className="space-y-2">
                    {activeCat && (
                      <div className="flex flex-col gap-1 p-2 rounded-lg border border-slate-100 bg-slate-50/50">
                        <div className="flex items-start gap-2.5">
                          <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest bg-slate-100 text-slate-650 mt-0.5 whitespace-nowrap">
                            Subcamada
                          </span>
                          <span className="text-xs font-bold text-slate-800 leading-tight">
                            {activeCat.title}
                          </span>
                        </div>
                        {activeCat.description && (
                          <span className="text-[9.5px] text-slate-400 leading-normal pl-2.5 border-l border-slate-200">
                            {activeCat.description}
                          </span>
                        )}
                      </div>
                    )}
                    {activeTag && (
                      <div className="flex items-start gap-2.5">
                        <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest bg-indigo-50 text-indigo-700 mt-0.5 whitespace-nowrap">
                          Tag / Canal
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span 
                            className="w-2 h-2 rounded-full ring-1 ring-slate-100" 
                            style={{ backgroundColor: tagIconColor(activeTag.color) }} 
                          />
                          <span className="text-xs font-bold text-slate-800 leading-tight">
                            {activeTag.name}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Systems section */}
                  <div className="pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                        Sistemas Integrados ({activeCellTools.length})
                      </span>
                    </div>

                    {activeCellTools.length === 0 ? (
                      <div className="py-6 text-center text-slate-405 text-[11px] font-medium bg-slate-50 rounded-xl border border-dashed border-slate-200">
                        Nenhum sistema atua nesta intersecção.
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                        {activeCellTools.map((tool) => {
                          const firstLetter = tool.name.charAt(0).toUpperCase();
                          return (
                            <div
                              key={tool.id}
                              onClick={() => {
                                onSelectTool(tool.id);
                              }}
                              className="group flex items-center justify-between p-2 rounded-xl border border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/45 cursor-pointer transition-all gap-2"
                            >
                              <div className="flex items-center gap-2">
                                {tool.logoUrl ? (
                                  <img 
                                    src={tool.logoUrl} 
                                    alt={tool.name} 
                                    className="w-5 h-5 rounded object-contain bg-white border border-slate-100"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <div className="w-5 h-5 rounded flex items-center justify-center text-[9px] font-black bg-indigo-500 text-white shadow-sm">
                                    {firstLetter}
                                  </div>
                                )}
                                <span className="text-[11px] font-bold text-slate-705 group-hover:text-indigo-650 transition-colors">
                                  {tool.name}
                                </span>
                              </div>
                              <ArrowUpRight size={12} className="text-slate-350 group-hover:text-indigo-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-10 px-2 text-slate-400 gap-2">
                  <div className="p-3 bg-slate-50 rounded-full border border-slate-100">
                    <Settings className="text-slate-300 animate-spin-slow" size={20} />
                  </div>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Nenhum Quadrante Focado
                  </p>
                  <p className="text-[10px] text-slate-400 leading-normal max-w-[200px]">
                    Inspecione o gráfico para filtrar sistemas na planilha de inteligência.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Convert Tailwind back-ground representations to safe text icon indicator values
function tagIconColor(colorClass?: string) {
  if (!colorClass) return "#6366f1";
  if (colorClass.includes("indigo")) return "#6366f1";
  if (colorClass.includes("blue")) return "#3b82f6";
  if (colorClass.includes("emerald") || colorClass.includes("green")) return "#10b981";
  if (colorClass.includes("purple")) return "#a855f7";
  if (colorClass.includes("amber") || colorClass.includes("yellow")) return "#f59e0b";
  if (colorClass.includes("red")) return "#ef4444";
  return "#6366f1";
}
