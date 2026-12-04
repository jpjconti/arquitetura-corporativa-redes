/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Category, Tool, Tag } from "../types";
import { motion, AnimatePresence } from "motion/react";
import { ExternalLink, ArrowRight } from "lucide-react";
import { cn } from "../lib/utils";

interface SankeyChartProps {
  category: Category;
  tools: Tool[];
  allTags: Tag[];
  onSelectTool: (toolId: string) => void;
}

interface GroupedTool {
  id: string;
  name: string;
  logoUrl?: string;
  website?: string;
  description?: string;
  toolIds: string[];
  tagIds: string[];
}

export function SankeyChart({
  category,
  tools,
  allTags,
  onSelectTool,
}: SankeyChartProps) {
  // States to hold the active hovered elements
  const [hoveredTagId, setHoveredTagId] = useState<string | null>(null);
  const [hoveredToolId, setHoveredToolId] = useState<string | null>(null);
  const [hoveredLinkId, setHoveredLinkId] = useState<string | null>(null);

  // Group tools by name to treat duplicate names as a single node
  const groupedTools: GroupedTool[] = [];
  tools.forEach((tool) => {
    const existing = groupedTools.find(
      (gt) => gt.name.trim().toLowerCase() === tool.name.trim().toLowerCase()
    );
    if (existing) {
      existing.toolIds.push(tool.id);
      if (tool.tagIds) {
        tool.tagIds.forEach((tId) => {
          if (!existing.tagIds.includes(tId)) {
            existing.tagIds.push(tId);
          }
        });
      }
      if (!existing.logoUrl) existing.logoUrl = tool.logoUrl;
      if (!existing.website) existing.website = tool.website;
      if (!existing.description) existing.description = tool.description;
    } else {
      groupedTools.push({
        id: tool.id,
        name: tool.name,
        logoUrl: tool.logoUrl,
        website: tool.website,
        description: tool.description,
        toolIds: [tool.id],
        tagIds: tool.tagIds ? [...tool.tagIds] : [],
      });
    }
  });

  const activeTools = groupedTools;

  // Filter tags active in the systems of this category to keep the chart clean and relevant
  const activeTags = allTags.filter((tag) =>
    activeTools.some((tool) => tool.tagIds.includes(tag.id))
  );

  if (activeTools.length === 0) {
    return (
      <div className="p-8 text-center bg-slate-50/50 flex flex-col items-center justify-center">
        <p className="text-slate-400 text-xs font-semibold">
          Nenhum sistema cadastrado nesta camada.
        </p>
      </div>
    );
  }

  if (activeTags.length === 0) {
    return (
      <div className="p-8 text-center bg-slate-50/50 flex flex-col items-center justify-center">
        <p className="text-slate-400 text-xs font-semibold">
          Cadastre subdomínios (tags) nos sistemas desta camada para habilitar o gráfico de fluxo.
        </p>
      </div>
    );
  }

  // Set view dimensions
  const colLeftX = 180; // Left column edge
  const colRightX = 620; // Right column edge
  const nodeWidth = 8;
  const nodeHeight = 24;
  const paddingY = 24;

  // Let the height build automatically based on elements size to prevent squeezing tags or systems
  const maxElementsCount = Math.max(activeTags.length, activeTools.length);
  const viewBoxHeight = Math.max(260, maxElementsCount * 48 + 40);
  const viewBoxWidth = 800;

  // Map tag IDs to their vertical positions
  const tagPositions: Record<string, number> = {};
  activeTags.forEach((tag, idx) => {
    let y = 0;
    if (activeTags.length === 1) {
      y = viewBoxHeight / 2;
    } else {
      const step = (viewBoxHeight - 2 * paddingY) / (activeTags.length - 1);
      y = paddingY + idx * step;
    }
    tagPositions[tag.id] = y;
  });

  // Map tool IDs to their vertical positions
  const toolPositions: Record<string, number> = {};
  activeTools.forEach((tool, idx) => {
    let y = 0;
    if (activeTools.length === 1) {
      y = viewBoxHeight / 2;
    } else {
      const step = (viewBoxHeight - 2 * paddingY) / (activeTools.length - 1);
      y = paddingY + idx * step;
    }
    toolPositions[tool.id] = y;
  });

  // Create list of links between Tags and Tools
  const links: { tagId: string; toolId: string; id: string }[] = [];
  activeTools.forEach((tool) => {
    activeTags.forEach((tag) => {
      const isLinked = tool.tagIds?.includes(tag.id);
      if (isLinked) {
        links.push({
          tagId: tag.id,
          toolId: tool.id,
          id: `${tag.id}->${tool.id}`,
        });
      }
    });
  });

  // Convert custom tailwind bg classes to direct web hex colors for pure SVG gradients
  const getHexColor = (colorClass?: string) => {
    if (!colorClass) return "#6366f1"; // default indigo
    if (colorClass.includes("indigo-300")) return "#a5b4fc";
    if (colorClass.includes("indigo-400")) return "#818cf8";
    if (colorClass.includes("indigo-500")) return "#6366f1";
    if (colorClass.includes("indigo-600")) return "#4f46e5";
    if (colorClass.includes("indigo-700")) return "#4338ca";
    if (colorClass.includes("blue")) return "#3b82f6";
    if (colorClass.includes("emerald") || colorClass.includes("green")) return "#10b981";
    if (colorClass.includes("purple")) return "#a855f7";
    if (colorClass.includes("amber") || colorClass.includes("yellow")) return "#f59e0b";
    if (colorClass.includes("red")) return "#ef4444";
    return "#6366f1";
  };

  // Helper to check if any hover is active
  const isAnyHovered = hoveredTagId !== null || hoveredToolId !== null || hoveredLinkId !== null;

  const toolColors = [
    "#3b82f6", // Blue
    "#8b5cf6", // Violet/Purple
    "#f43f5e", // Rose/Pink
    "#10b981", // Emerald
    "#f97316", // Orange
    "#06b6d4", // Cyan
    "#f59e0b", // Amber/Yellow
    "#fb7185", // Soft Rose
    "#2dd4bf", // Teal
    "#14b8a6", // Teal strong
    "#6366f1", // Indigo
    "#ec4899", // Pink
  ];

  const getToolColor = (toolId: string) => {
    const idx = activeTools.findIndex((t) => t.id === toolId);
    return toolColors[idx >= 0 ? idx % toolColors.length : 0];
  };

  // Helper to determine if a specific path is highlighted
  const isLinkHighlighted = (link: typeof links[0]) => {
    if (hoveredLinkId === link.id) return true;
    if (hoveredTagId === link.tagId) return true;
    if (hoveredToolId === link.toolId) return true;
    return false;
  };

  return (
    <div className="p-4 bg-slate-50/40 rounded-b-xl border-t border-slate-100 flex flex-col">
      {/* Header explanation / Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-2 border-b border-slate-100 gap-2">
        <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-500">
          <span className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-100 text-indigo-600 font-bold uppercase tracking-wide">
            Subdomínios (Esquerda)
          </span>
          <ArrowRight size={12} className="text-slate-400" />
          <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600 font-bold uppercase tracking-wide">
            Sistemas Atuantes (Direita)
          </span>
        </div>
        <div className="text-[10px] text-slate-400 italic">
          Passe o cursor sobre os nós ou fluxos para destacar as conexões.
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="relative w-full overflow-x-auto select-none">
        <svg
          viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
          width="100%"
          height={viewBoxHeight}
          className="min-w-[650px] transition-all duration-300"
        >
          {/* Define Color Gradients */}
          <defs>
            {links.map((link) => {
              const tag = activeTags.find((t) => t.id === link.tagId);
              const tagColor = getHexColor(tag?.color);
              const toolColor = getToolColor(link.toolId);
              const gradId = `grad-${link.tagId}-${link.toolId}`;
              return (
                <linearGradient key={gradId} id={gradId} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor={tagColor} />
                  <stop offset="100%" stopColor={toolColor} />
                </linearGradient>
              );
            })}
          </defs>

          {/* Render Flow Links (Bézier curves) */}
          <g>
            {links.map((link) => {
              const y1 = tagPositions[link.tagId];
              const y2 = toolPositions[link.toolId];
              const dx = (colRightX - colLeftX) / 2;
              const pathData = `M ${colLeftX + nodeWidth} ${y1} C ${colLeftX + dx} ${y1}, ${colRightX - dx} ${y2}, ${colRightX} ${y2}`;

              const highlighted = isLinkHighlighted(link);
              const opacity = isAnyHovered ? (highlighted ? 0.8 : 0.05) : 0.3;
              const strokeWidth = highlighted ? 5 : 2.5;

              return (
                <path
                  key={link.id}
                  d={pathData}
                  fill="none"
                  stroke={`url(#grad-${link.tagId}-${link.toolId})`}
                  strokeWidth={strokeWidth}
                  strokeOpacity={opacity}
                  onMouseEnter={() => setHoveredLinkId(link.id)}
                  onMouseLeave={() => setHoveredLinkId(null)}
                  className="transition-all duration-200 cursor-pointer"
                />
              );
            })}
          </g>

          {/* Left Column: Subdomain Nodes & Text Labels */}
          <g>
            {activeTags.map((tag) => {
              const y = tagPositions[tag.id];
              const linkedTools = activeTools.filter((t) => t.tagIds?.includes(tag.id));
              const count = linkedTools.length;

              const isTagHovered = hoveredTagId === tag.id;
              const isAnotherHovered = isAnyHovered && !isTagHovered &&
                !linkedTools.some((t) => hoveredToolId === t.id) &&
                !(hoveredLinkId && hoveredLinkId.startsWith(`${tag.id}->`));

              const nodeColor = getHexColor(tag.color);

              return (
                <g
                  key={tag.id}
                  onMouseEnter={() => setHoveredTagId(tag.id)}
                  onMouseLeave={() => setHoveredTagId(null)}
                  className="transition-all duration-200"
                  opacity={isAnotherHovered ? 0.25 : 1}
                >
                  {/* Left Pill Node */}
                  <rect
                    x={colLeftX}
                    y={y - nodeHeight / 2}
                    width={nodeWidth}
                    height={nodeHeight}
                    rx={3}
                    fill={nodeColor}
                  />

                  {/* Subdomain Text Alignment Point */}
                  <text
                    x={colLeftX - 12}
                    y={y - 2}
                    textAnchor="end"
                    className="text-[11px] font-bold fill-slate-700 uppercase tracking-wide"
                  >
                    {tag.name}
                  </text>
                  <text
                    x={colLeftX - 12}
                    y={y + 8}
                    textAnchor="end"
                    className="text-[9px] font-semibold fill-slate-400"
                  >
                    {count} {count === 1 ? "sistema" : "sistemas"}
                  </text>

                  {/* Interactivity box to expand hover targets */}
                  <rect
                    x={0}
                    y={y - nodeHeight / 2 - 4}
                    width={colLeftX + nodeWidth + 10}
                    height={nodeHeight + 8}
                    fill="transparent"
                    className="cursor-pointer"
                  />
                </g>
              );
            })}
          </g>

          {/* Right Column: Systems/Tools Nodes, Logos & Labels */}
          <g>
            {activeTools.map((tool) => {
              const y = toolPositions[tool.id];
              const linkedTags = activeTags.filter((tag) => tool.tagIds?.includes(tag.id));

              const isToolHovered = hoveredToolId === tool.id;
              const isAnotherHovered = isAnyHovered && !isToolHovered &&
                !linkedTags.some((tag) => hoveredTagId === tag.id) &&
                !(hoveredLinkId && hoveredLinkId.endsWith(`->${tool.id}`));

              // Check if logo exists
              const firstLetter = tool.name.charAt(0).toUpperCase();

              return (
                <g
                  key={tool.id}
                  onMouseEnter={() => setHoveredToolId(tool.id)}
                  onMouseLeave={() => setHoveredToolId(null)}
                  onClick={() => onSelectTool(tool.id)}
                  className="transition-all duration-200 cursor-pointer"
                  opacity={isAnotherHovered ? 0.25 : 1}
                >
                  {/* Right Node Bar */}
                  <rect
                    x={colRightX - nodeWidth}
                    y={y - nodeHeight / 2}
                    width={nodeWidth}
                    height={nodeHeight}
                    rx={3}
                    fill={getToolColor(tool.id)}
                  />

                  {/* Tool Logo placeholder or URL */}
                  {tool.logoUrl ? (
                    <g>
                      <clipPath id={`clip-${tool.id}`}>
                        <rect x={colRightX + 12} y={y - 11} width={22} height={22} rx={4} />
                      </clipPath>
                      <rect x={colRightX + 12} y={y - 11} width={22} height={22} rx={4} className="fill-white stroke-slate-200 stroke-[1]" />
                      <image
                         href={tool.logoUrl}
                        x={colRightX + 13}
                        y={y - 10}
                        width={20}
                        height={20}
                        clipPath={`url(#clip-${tool.id})`}
                      />
                    </g>
                  ) : (
                    <g>
                      <rect x={colRightX + 12} y={y - 11} width={22} height={22} rx={4} fill={getToolColor(tool.id)} />
                      <text
                        x={colRightX + 23}
                        y={y + 4}
                        textAnchor="middle"
                        className="text-[10px] font-black fill-white"
                      >
                        {firstLetter}
                      </text>
                    </g>
                  )}

                  {/* System Labels */}
                  <text
                    x={colRightX + 40}
                    y={y - 1}
                    textAnchor="start"
                    className="text-[11.5px] font-bold fill-slate-700 hover:fill-indigo-600 transition-colors"
                  >
                    {tool.name}
                  </text>
                  <text
                    x={colRightX + 40}
                    y={y + 9}
                    textAnchor="start"
                    className="text-[8.5px] font-semibold fill-slate-400"
                  >
                    Ver detalhes de atuação
                  </text>

                  {/* Interactivity box to expand click targets */}
                  <rect
                    x={colRightX - nodeWidth - 10}
                    y={y - nodeHeight / 2 - 4}
                    width={viewBoxWidth - colRightX + nodeWidth + 10}
                    height={nodeHeight + 8}
                    fill="transparent"
                  />
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
}
