/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Category, Tool, Tag } from "../types";
import { ArrowRight, Workflow, Layers, Settings, Tag as TagIcon } from "lucide-react";
import { cn } from "../lib/utils";

interface GroupSankeyChartProps {
  groupId: string;
  groupTitle: string;
  categories: Category[];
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
  categoryIds: string[];
  tagIds: string[];
}

export function GroupSankeyChart({
  groupId,
  groupTitle,
  categories,
  tools,
  allTags,
  onSelectTool,
}: GroupSankeyChartProps) {
  const [hoveredNode, setHoveredNode] = useState<{ type: "category" | "tool" | "tag"; id: string } | null>(null);
  const [hoveredLink, setHoveredLink] = useState<{ sourceId: string; targetId: string; type: "cat-tool" | "tool-tag" } | null>(null);

  // Group tools by name to treat duplicate names as a single node
  const groupedTools: GroupedTool[] = [];
  tools.forEach((tool) => {
    const existing = groupedTools.find(
      (gt) => gt.name.trim().toLowerCase() === tool.name.trim().toLowerCase()
    );
    if (existing) {
      existing.toolIds.push(tool.id);
      if (tool.categoryId && !existing.categoryIds.includes(tool.categoryId)) {
        existing.categoryIds.push(tool.categoryId);
      }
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
        categoryIds: tool.categoryId ? [tool.categoryId] : [],
        tagIds: tool.tagIds ? [...tool.tagIds] : [],
      });
    }
  });

  // 1. Get all active items in this flow map
  const activeTools = groupedTools;

  const activeCategories = categories.filter((cat) =>
    activeTools.some((gt) => gt.categoryIds.includes(cat.id))
  );

  const activeTags = allTags.filter((tag) =>
    activeTools.some((gt) => gt.tagIds.includes(tag.id))
  );

  if (activeTools.length === 0) {
    return (
      <div className="p-12 text-center bg-slate-50/50 rounded-b-xl border border-slate-200 mt-2 flex flex-col items-center justify-center">
        <Layers size={32} className="text-slate-300 mb-2" />
        <p className="text-slate-400 text-xs font-semibold">
          Nenhum sistema cadastrado nas subcamadas deste grupo para exibir o fluxo.
        </p>
      </div>
    );
  }

  const categoryColors = [
    "bg-indigo-500",
    "bg-purple-500",
    "bg-blue-500",
    "bg-emerald-500",
    "bg-amber-500",
    "bg-red-500",
    "bg-pink-500",
    "bg-teal-500",
  ];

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

  // 2. Define coordinate system
  const col1X = 160; // Categories
  const col2X = 370; // Systems start
  const col2Width = 150; // Systems pill width
  const col3X = 700; // Tags

  const tagNodeWidth = 8;
  const nodeHeight = 24;
  const paddingY = 28;

  const maxCount = Math.max(activeCategories.length, activeTools.length, activeTags.length);
  const viewBoxHeight = Math.max(340, maxCount * 44 + 40);
  const viewBoxWidth = 880;

  // Vertical position maps
  const catYPos: Record<string, number> = {};
  activeCategories.forEach((cat, idx) => {
    let y = 0;
    if (activeCategories.length === 1) {
      y = viewBoxHeight / 2;
    } else {
      const step = (viewBoxHeight - 2 * paddingY) / (activeCategories.length - 1);
      y = paddingY + idx * step;
    }
    catYPos[cat.id] = y;
  });

  const toolYPos: Record<string, number> = {};
  activeTools.forEach((tool, idx) => {
    let y = 0;
    if (activeTools.length === 1) {
      y = viewBoxHeight / 2;
    } else {
      const step = (viewBoxHeight - 2 * paddingY) / (activeTools.length - 1);
      y = paddingY + idx * step;
    }
    toolYPos[tool.id] = y;
  });

  const tagYPos: Record<string, number> = {};
  activeTags.forEach((tag, idx) => {
    let y = 0;
    if (activeTags.length === 1) {
      y = viewBoxHeight / 2;
    } else {
      const step = (viewBoxHeight - 2 * paddingY) / (activeTags.length - 1);
      y = paddingY + idx * step;
    }
    tagYPos[tag.id] = y;
  });

  // Calculate connections (Links)
  const catToToolLinks: { catId: string; toolId: string }[] = [];
  const toolToTagLinks: { toolId: string; tagId: string }[] = [];

  activeTools.forEach((tool) => {
    // Category -> Tool Link
    tool.categoryIds.forEach((catId) => {
      if (activeCategories.some((c) => c.id === catId)) {
        catToToolLinks.push({ catId, toolId: tool.id });
      }
    });

    // Tool -> Tag Links
    activeTags.forEach((tag) => {
      if (tool.tagIds.includes(tag.id)) {
        toolToTagLinks.push({ toolId: tool.id, tagId: tag.id });
      }
    });
  });

  // Highlight rules
  const isNodeHighlighted = (type: "category" | "tool" | "tag", id: string) => {
    if (!hoveredNode && !hoveredLink) return false;

    if (hoveredNode) {
      if (hoveredNode.type === type && hoveredNode.id === id) return true;

      // Category hover -> highlights its tools and tags
      if (hoveredNode.type === "category") {
        if (type === "tool") {
          return catToToolLinks.some((l) => l.catId === hoveredNode.id && l.toolId === id);
        }
        if (type === "tag") {
          return activeTools.some(
            (t) => t.categoryIds.includes(hoveredNode.id) && t.tagIds.includes(id)
          );
        }
      }

      // Tool hover -> highlights its category and tags
      if (hoveredNode.type === "tool") {
        if (type === "category") {
          const tool = activeTools.find((t) => t.id === hoveredNode.id);
          return tool?.categoryIds.includes(id) || false;
        }
        if (type === "tag") {
          const tool = activeTools.find((t) => t.id === hoveredNode.id);
          return tool?.tagIds.includes(id) || false;
        }
      }

      // Tag hover -> highlights its tools and categories
      if (hoveredNode.type === "tag") {
        if (type === "tool") {
          return toolToTagLinks.some((l) => l.tagId === hoveredNode.id && l.toolId === id);
        }
        if (type === "category") {
          return activeTools.some(
            (t) => t.tagIds.includes(hoveredNode.id) && t.categoryIds.includes(id)
          );
        }
      }
    }

    if (hoveredLink) {
      if (hoveredLink.type === "cat-tool") {
        if (type === "category" && id === hoveredLink.sourceId) return true;
        if (type === "tool" && id === hoveredLink.targetId) return true;
      }
      if (hoveredLink.type === "tool-tag") {
        if (type === "tool" && id === hoveredLink.sourceId) return true;
        if (type === "tag" && id === hoveredLink.targetId) return true;
      }
    }

    return false;
  };

  const isLinkActive = (
    sourceId: string,
    targetId: string,
    type: "cat-tool" | "tool-tag"
  ) => {
    if (!hoveredNode && !hoveredLink) return true; // Default subtle state

    if (hoveredLink) {
      return hoveredLink.sourceId === sourceId && hoveredLink.targetId === targetId && hoveredLink.type === type;
    }

    if (hoveredNode) {
      if (hoveredNode.type === "category") {
        if (type === "cat-tool") {
          return sourceId === hoveredNode.id;
        }
        if (type === "tool-tag") {
          const tool = activeTools.find((t) => t.id === sourceId);
          return tool?.categoryIds.includes(hoveredNode.id) || false;
        }
      }

      if (hoveredNode.type === "tool") {
        if (type === "cat-tool") {
          return targetId === hoveredNode.id;
        }
        if (type === "tool-tag") {
          return sourceId === hoveredNode.id;
        }
      }

      if (hoveredNode.type === "tag") {
        if (type === "cat-tool") {
          const tool = activeTools.find((t) => t.id === targetId);
          return tool?.tagIds.includes(hoveredNode.id) || false;
        }
        if (type === "tool-tag") {
          return targetId === hoveredNode.id;
        }
      }
    }

    return false;
  };

  const hasAnyHover = hoveredNode !== null || hoveredLink !== null;

  // Convert tailwind color class to HEX representation for SVG linearGradients
  const getHexColor = (colorClass?: string) => {
    if (!colorClass) return "#6366f1";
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

  return (
    <div className="p-4 bg-slate-50/20 border-t border-slate-100 flex flex-col w-full overflow-hidden">
      {/* Visual Guide Header / Flow Indicators */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-slate-100 gap-2">
        <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-bold">
          <span className="flex items-center gap-1.5 px-2 py-1 rounded bg-slate-100 border border-slate-200 text-slate-600 uppercase tracking-widest text-[9px]">
            <Layers size={11} className="text-slate-500" /> Subcamadas / Subdomínios (Esquerda)
          </span>
          <ArrowRight size={12} className="text-slate-400" />
          <span className="flex items-center gap-1.5 px-2 py-1 rounded bg-indigo-50 border border-indigo-100 text-indigo-700 uppercase tracking-widest text-[9px]">
            <Settings size={11} className="text-indigo-500" /> Sistemas Ativos (Centro)
          </span>
          <ArrowRight size={12} className="text-slate-400" />
          <span className="flex items-center gap-1.5 px-2 py-1 rounded bg-emerald-50 border border-emerald-100 text-emerald-800 uppercase tracking-widest text-[9px]">
            <TagIcon size={11} className="text-emerald-600" /> Tags / Componentes (Direita)
          </span>
        </div>
        <div className="text-[10px] text-slate-400 italic font-medium">
          Passe o mouse por cima de qualquer elemento para destacar o fluxo operacional.
        </div>
      </div>

      <div className="relative w-full overflow-x-auto select-none bg-white border border-slate-100 rounded-xl p-4 md:p-6 shadow-inner">
        <svg
          viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
          width="100%"
          height={viewBoxHeight}
          className="min-w-[800px] transition-all duration-300"
        >
          {/* Gradients definition for flowing links */}
          <defs>
            {/* Left to Middle Gradients (Category -> Tool) */}
            {catToToolLinks.map((link) => {
              const catIdx = activeCategories.findIndex((c) => c.id === link.catId);
              const colorStart = getHexColor(categoryColors[catIdx >= 0 ? catIdx % categoryColors.length : 0]);
              const colorEnd = getToolColor(link.toolId);
              const gradId = `group-grad-c-t-${link.catId}-${link.toolId}`;
              return (
                <linearGradient key={gradId} id={gradId} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor={colorStart} />
                  <stop offset="100%" stopColor={colorEnd} />
                </linearGradient>
              );
            })}

            {/* Middle to Right Gradients (Tool -> Tag) */}
            {toolToTagLinks.map((link) => {
              const colorStart = getToolColor(link.toolId);
              const tag = activeTags.find((t) => t.id === link.tagId);
              const colorEnd = getHexColor(tag?.color);
              const gradId = `group-grad-t-t-${link.toolId}-${link.tagId}`;
              return (
                <linearGradient key={gradId} id={gradId} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor={colorStart} />
                  <stop offset="100%" stopColor={colorEnd} />
                </linearGradient>
              );
            })}
          </defs>

          {/* 1. Draw flows from Category -> Systems */}
          <g>
            {catToToolLinks.map((link) => {
              const y1 = catYPos[link.catId];
              const y2 = toolYPos[link.toolId];
              const ctrlPtX = (col2X - col1X) / 2;
              const pathData = `M ${col1X + tagNodeWidth} ${y1} C ${col1X + ctrlPtX} ${y1}, ${col2X - ctrlPtX} ${y2}, ${col2X} ${y2}`;

              const active = isLinkActive(link.catId, link.toolId, "cat-tool");
              const strokeWidth = active && hasAnyHover ? 5 : 2;
              const opacity = hasAnyHover ? (active ? 0.8 : 0.05) : 0.25;

              return (
                <path
                  key={`link-ct-${link.catId}-${link.toolId}`}
                  d={pathData}
                  fill="none"
                  stroke={`url(#group-grad-c-t-${link.catId}-${link.toolId})`}
                  strokeWidth={strokeWidth}
                  strokeOpacity={opacity}
                  onMouseEnter={() => setHoveredLink({ sourceId: link.catId, targetId: link.toolId, type: "cat-tool" })}
                  onMouseLeave={() => setHoveredLink(null)}
                  className="transition-all duration-200 cursor-pointer"
                />
              );
            })}
          </g>

          {/* 2. Draw flows from Systems -> Tags */}
          <g>
            {toolToTagLinks.map((link) => {
              const y1 = toolYPos[link.toolId];
              const y2 = tagYPos[link.tagId];
              const ctrlPtX = (col3X - (col2X + col2Width)) / 2;
              const pathData = `M ${col2X + col2Width} ${y1} C ${col2X + col2Width + ctrlPtX} ${y1}, ${col3X - ctrlPtX} ${y2}, ${col3X} ${y2}`;

              const active = isLinkActive(link.toolId, link.tagId, "tool-tag");
              const strokeWidth = active && hasAnyHover ? 5 : 2;
              const opacity = hasAnyHover ? (active ? 0.8 : 0.05) : 0.25;

              return (
                <path
                  key={`link-tt-${link.toolId}-${link.tagId}`}
                  d={pathData}
                  fill="none"
                  stroke={`url(#group-grad-t-t-${link.toolId}-${link.tagId})`}
                  strokeWidth={strokeWidth}
                  strokeOpacity={opacity}
                  onMouseEnter={() => setHoveredLink({ sourceId: link.toolId, targetId: link.tagId, type: "tool-tag" })}
                  onMouseLeave={() => setHoveredLink(null)}
                  className="transition-all duration-200 cursor-pointer"
                />
              );
            })}
          </g>

          {/* 3. Left Column: Categories */}
          <g>
            {activeCategories.map((cat, idx) => {
              const y = catYPos[cat.id];
              const linkedTools = activeTools.filter((t) => t.categoryIds.includes(cat.id));
              const count = linkedTools.length;

              const highlighted = isNodeHighlighted("category", cat.id);
              const opacity = hasAnyHover && !highlighted ? 0.35 : 1;
              const catColor = getHexColor(categoryColors[idx % categoryColors.length]);

              return (
                <g
                  key={`node-cat-${cat.id}`}
                  onMouseEnter={() => setHoveredNode({ type: "category", id: cat.id })}
                  onMouseLeave={() => setHoveredNode(null)}
                  className="transition-all duration-200"
                  opacity={opacity}
                >
                  <rect
                    x={col1X}
                    y={y - nodeHeight / 2}
                    width={tagNodeWidth}
                    height={nodeHeight}
                    rx={3}
                    fill={catColor}
                  />
                  <text
                    x={col1X - 12}
                    y={y - 2}
                    textAnchor="end"
                    className="text-[10.5px] font-extrabold fill-slate-700 tracking-tight"
                  >
                    {cat.title}
                  </text>
                  <text
                    x={col1X - 12}
                    y={y + 8}
                    textAnchor="end"
                    className="text-[8.5px] font-bold fill-slate-400"
                  >
                    {count} {count === 1 ? "sistema" : "sistemas"}
                  </text>

                  {/* Interactivity expander */}
                  <rect
                    x={0}
                    y={y - nodeHeight / 2 - 4}
                    width={col1X + tagNodeWidth + 10}
                    height={nodeHeight + 8}
                    fill="transparent"
                    className="cursor-pointer"
                  />
                </g>
              );
            })}
          </g>

          {/* 4. Middle Column: System Pills (Interactive clickable buttons inside SVG) */}
          <g>
            {activeTools.map((tool) => {
              const y = toolYPos[tool.id];
              const firstLetter = tool.name.charAt(0).toUpperCase();

              const highlighted = isNodeHighlighted("tool", tool.id);
              const opacity = hasAnyHover && !highlighted ? 0.35 : 1;

              return (
                <g
                  key={`node-tool-${tool.id}`}
                  onMouseEnter={() => setHoveredNode({ type: "tool", id: tool.id })}
                  onMouseLeave={() => setHoveredNode(null)}
                  onClick={() => onSelectTool(tool.id)}
                  className="transition-all duration-200 cursor-pointer"
                  opacity={opacity}
                >
                  {/* Outer container pill representation */}
                  <rect
                    x={col2X}
                    y={y - 13}
                    width={col2Width}
                    height={26}
                    rx={13}
                    className="transition-all stroke-[1.5]"
                    stroke={highlighted ? getToolColor(tool.id) : "#e2e8f0"}
                    fill={highlighted ? `${getToolColor(tool.id)}12` : "#ffffff"}
                  />

                  {/* Leading system icon placeholder inside pill */}
                  {tool.logoUrl ? (
                    <g>
                      <clipPath id={`clip-${tool.id}`}>
                        <rect x={col2X + 4} y={y - 9} width={18} height={18} rx={9} />
                      </clipPath>
                      <rect x={col2X + 4} y={y - 9} width={18} height={18} rx={9} className="fill-white stroke-slate-200" />
                      <image
                        href={tool.logoUrl}
                        x={col2X + 4}
                        y={y - 9}
                        width={18}
                        height={18}
                        clipPath={`url(#clip-${tool.id})`}
                      />
                    </g>
                  ) : (
                    <g>
                      <circle cx={col2X + 13} cy={y} r={9} fill={getToolColor(tool.id)} />
                      <text
                        x={col2X + 13}
                        y={y + 3}
                        textAnchor="middle"
                        className="text-[9px] font-black fill-white"
                      >
                        {firstLetter}
                      </text>
                    </g>
                  )}

                  {/* System/Tool Text label inside pill */}
                  <text
                    x={col2X + 27}
                    y={y + 3}
                    textAnchor="start"
                    className="text-[10px] font-extrabold fill-slate-700 tracking-tight"
                  >
                    {tool.name.length > 18 ? `${tool.name.slice(0, 16)}...` : tool.name}
                  </text>
                </g>
              );
            })}
          </g>

          {/* 5. Right Column: Tags */}
          <g>
            {activeTags.map((tag) => {
              const y = tagYPos[tag.id];
              const linkedTools = activeTools.filter((t) => t.tagIds?.includes(tag.id));
              const count = linkedTools.length;

              const highlighted = isNodeHighlighted("tag", tag.id);
              const opacity = hasAnyHover && !highlighted ? 0.35 : 1;
              const tagColor = getHexColor(tag.color);

              return (
                <g
                  key={`node-tag-${tag.id}`}
                  onMouseEnter={() => setHoveredNode({ type: "tag", id: tag.id })}
                  onMouseLeave={() => setHoveredNode(null)}
                  className="transition-all duration-200"
                  opacity={opacity}
                >
                  <rect
                    x={col3X}
                    y={y - nodeHeight / 2}
                    width={tagNodeWidth}
                    height={nodeHeight}
                    rx={3}
                    fill={tagColor}
                  />
                  <text
                    x={col3X + 16}
                    y={y - 1}
                    textAnchor="start"
                    className="text-[10px] font-black fill-slate-700 uppercase tracking-wider"
                  >
                    {tag.name}
                  </text>
                  <text
                    x={col3X + 16}
                    y={y + 9}
                    textAnchor="start"
                    className="text-[8.5px] font-bold fill-slate-400"
                  >
                    {count} {count === 1 ? "sistema" : "sistemas"}
                  </text>

                  {/* Interactivity boundary expander */}
                  <rect
                    x={col3X - 10}
                    y={y - nodeHeight / 2 - 4}
                    width={viewBoxWidth - col3X + 10}
                    height={nodeHeight + 8}
                    fill="transparent"
                    className="cursor-pointer"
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
