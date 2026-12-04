/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { motion } from "motion/react";
import { Tool, Category, Group, Tag } from "../types";
import { ExternalLink, Layers } from "lucide-react";
import { cn } from "../lib/utils";

interface GroupComponentsProps {
  group: Group;
  categories: Category[];
  tools: Tool[];
  allTags: Tag[];
  onSelectTool?: (toolId: string) => void;
  onSelectTag?: (tagId: string) => void;
}

export const GroupComponents: React.FC<GroupComponentsProps> = ({
  group,
  categories,
  tools,
  allTags,
  onSelectTool,
  onSelectTag,
}) => {
  const [localSearch, setLocalSearch] = useState("");

  // Get active categories that have tools belonging to them
  const toolsByCategory = categories
    .map((cat) => {
      const catTools = tools.filter(
        (t) =>
          t.categoryId === cat.id &&
          (t.name.toLowerCase().includes(localSearch.toLowerCase()) ||
            t.description.toLowerCase().includes(localSearch.toLowerCase()))
      );
      return {
        category: cat,
        tools: catTools,
      };
    })
    .filter((item) => item.tools.length > 0);

  const totalTools = tools.length;

  // Helper, get stable color scheme based on item title for fallback logo initials
  const getAccentColor = (str: string) => {
    const colors = [
      { text: "text-blue-600", bg: "bg-blue-50 border-blue-100", border: "border-blue-100" },
      { text: "text-indigo-600", bg: "bg-indigo-50 border-indigo-100", border: "border-indigo-100" },
      { text: "text-purple-600", bg: "bg-purple-50 border-purple-100", border: "border-purple-100" },
      { text: "text-pink-600", bg: "bg-pink-50 border-pink-100", border: "border-pink-100" },
      { text: "text-rose-600", bg: "bg-rose-50 border-rose-100", border: "border-rose-100" },
      { text: "text-emerald-600", bg: "bg-emerald-50 border-emerald-100", border: "border-emerald-100" },
      { text: "text-teal-600", bg: "bg-teal-50 border-teal-100", border: "border-teal-100" },
      { text: "text-orange-600", bg: "bg-orange-50 border-orange-100", border: "border-orange-100" },
    ];
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const idx = Math.abs(hash) % colors.length;
    return colors[idx];
  };

  if (totalTools === 0) {
    return (
      <div className="p-8 text-center bg-slate-50/50 rounded-xl border border-slate-200 mt-2 flex flex-col items-center justify-center gap-2">
        <Layers size={24} className="text-slate-300" />
        <p className="text-slate-400 text-xs font-semibold">
          Nenhum componente cadastrado para este grupo.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-2 w-full bg-slate-50/20 rounded-xl p-4 border border-slate-100">
      {/* Super compact header row - verbose informational panel removed as requested */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
        <div>
          <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-400">
            Subcamadas e Sistemas de <span className="text-slate-700">{group.title}</span>
          </h4>
        </div>
        <input
          type="text"
          placeholder="Filtrar sistemas..."
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
          className="w-full sm:w-60 px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:outline-none transition-all shadow-sm"
        />
      </div>

      {/* Grid of Subdomains side-by-side using responsive layout columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {toolsByCategory.map(({ category, tools: catTools }) => (
          <div
            key={category.id}
            className="bg-white rounded-xl border border-slate-200/80 overflow-hidden shadow-sm flex flex-col h-full hover:shadow-md transition-shadow duration-200"
          >
            {/* Subdomain (Category/Sublayer) Section Header */}
            <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-150 flex flex-col gap-0.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                  <h4 className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider truncate">
                    {category.title}
                  </h4>
                </div>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200/60 text-slate-500 whitespace-nowrap shrink-0">
                  {catTools.length} {catTools.length === 1 ? "sistema" : "sistemas"}
                </span>
              </div>
              {category.description && (
                <p className="text-[9px] text-slate-400 font-medium leading-snug">
                  {category.description}
                </p>
              )}
            </div>

            {/* List of systems belonging to this subdomain */}
            <div className="p-2.5 flex flex-col gap-2 flex-grow bg-slate-50/15">
              {catTools.map((tool) => {
                const colors = getAccentColor(tool.name);
                return (
                  <motion.div
                    key={tool.id}
                    whileHover={{ scale: 1.01 }}
                    onClick={() => onSelectTool?.(tool.id)}
                    className="p-2.5 rounded-lg border border-slate-200/70 hover:border-indigo-200 bg-white hover:bg-slate-50/20 active:bg-slate-50/50 transition-all cursor-pointer flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {/* Compact Logo */}
                        {tool.logoUrl ? (
                          <div className="w-6 h-6 rounded-md overflow-hidden border border-slate-100 flex items-center justify-center bg-white shrink-0">
                            <img
                              src={tool.logoUrl}
                              alt={tool.name}
                              referrerPolicy="no-referrer"
                              className="object-contain w-4.5 h-4.5"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = "none";
                              }}
                            />
                          </div>
                        ) : (
                          <div
                            className={cn(
                              "w-6 h-6 rounded-md flex items-center justify-center font-black text-[9px] uppercase shrink-0 shadow-sm border",
                              colors.bg,
                              colors.text
                            )}
                          >
                            {tool.name.slice(0, 2)}
                          </div>
                        )}
                        <span className="text-[11px] font-bold text-slate-800 truncate">
                          {tool.name}
                        </span>
                      </div>

                      {tool.website && (
                        <a
                          href={tool.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-1 rounded text-slate-300 hover:text-indigo-600 hover:bg-slate-50 transition-colors shrink-0"
                          title="Acessar Site"
                        >
                          <ExternalLink size={10} />
                        </a>
                      )}
                    </div>

                    {/* Highly compact description */}
                    {tool.description && (
                      <p className="text-[10px] text-slate-500 leading-snug line-clamp-2">
                        {tool.description}
                      </p>
                    )}

                    {/* Mini Tag Badges */}
                    {tool.tagIds && tool.tagIds.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-0.5 pt-1.5 border-t border-slate-100">
                        {tool.tagIds.slice(0, 2).map((tagId) => {
                          const tag = allTags.find((t) => t.id === tagId);
                          if (!tag) return null;
                          return (
                            <span
                              key={tag.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectTag?.(tag.id);
                              }}
                              className="px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider rounded bg-indigo-50/50 hover:bg-indigo-100 text-indigo-600 border border-indigo-100/35 transition-colors cursor-pointer"
                              title={`Filtrar resumo por: ${tag.name}`}
                            >
                              {tag.name}
                            </span>
                          );
                        })}
                        {tool.tagIds.length > 2 && (
                          <span className="text-[8px] text-slate-400 font-bold bg-slate-100 px-1 py-0.5 rounded border border-slate-200/50">
                            +{tool.tagIds.length - 2}
                          </span>
                        )}
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
