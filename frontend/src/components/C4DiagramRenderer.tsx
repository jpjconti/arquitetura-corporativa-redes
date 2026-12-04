/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from "react";
import { ZoomIn, ZoomOut, Sparkles, Crosshair, Tag } from "lucide-react";
import { 
  C4Block, 
  C4Connection, 
  BLOCK_COLOR_MAP, 
  EDGE_COLOR_MAP, 
  EDGE_STYLE_MAP, 
  EDGE_THICKNESS_MAP,
  BLOCK_BORDER_RADIUS_MAP,
  BLOCK_BORDER_STYLE_MAP,
  BLOCK_BORDER_THICKNESS_MAP,
  BLOCK_ICONS_MAP,
  renderEdgePath
} from "./C4DiagramBuilder";
import { cn } from "../lib/utils";

interface C4DiagramRendererProps {
  blocks: C4Block[];
  connections: C4Connection[];
}

function getEdgeIntersection(box: { x: number; y: number; width: number; height: number }, targetPoint: { x: number; y: number }) {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const dx = targetPoint.x - cx;
  const dy = targetPoint.y - cy;
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return { x: cx, y: cy };
  const hw = box.width / 2;
  const hh = box.height / 2;
  const rx = Math.abs(dx) > 0.001 ? hw / Math.abs(dx) : Infinity;
  const ry = Math.abs(dy) > 0.001 ? hh / Math.abs(dy) : Infinity;
  const t = Math.min(rx, ry);
  return { x: cx + dx * t, y: cy + dy * t };
}

// Layer-1 (parentless) cards must stay large enough to show their title, +N
// badge and 2-line description without clipping text. Older saved diagrams may
// store a tiny collapsed size, so bump any collapsed L1 block up to this floor.
const L1_MIN_W = 300;
const L1_MIN_H = 128;

function normalizeCollapsedSizes(list: C4Block[]): C4Block[] {
  return list.map(b => {
    if (b.parentId) return b;
    const cw = Math.max(b.collapsedWidth ?? b.width, L1_MIN_W);
    const ch = Math.max(b.collapsedHeight ?? b.height, L1_MIN_H);
    const isCollapsed = b.width <= cw && b.height <= ch + 4;
    return {
      ...b,
      collapsedWidth: cw,
      collapsedHeight: ch,
      width: isCollapsed ? Math.max(b.width, cw) : b.width,
      height: isCollapsed ? Math.max(b.height, ch) : b.height,
    };
  });
}

export const C4DiagramRenderer: React.FC<C4DiagramRendererProps> = ({ blocks, connections }) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [expandedBlocks, setExpandedBlocks] = useState<Set<string>>(new Set());
  const [flatBlocks, setFlatBlocks] = useState<C4Block[]>([]);

  useEffect(() => {
    let needsMigration = false;
    for (const b of blocks) {
      if ((b as any).subComponents) {
        needsMigration = true;
        break;
      }
    }
    
    if (needsMigration) {
      const newBlocks: C4Block[] = [];
      const processBlock = (b: any, parentId?: string, depth: number = 1, px = 0, py = 0) => {
        let x = b.x !== undefined ? b.x : px + 20;
        let y = b.y !== undefined ? b.y : py + 36;
        let w = b.width || (depth === 1 ? 340 : depth === 2 ? 160 : 100);
        let h = b.height || (depth === 1 ? 200 : depth === 2 ? 90 : 55);

        const block: C4Block = {
          id: b.id,
          parentId: parentId,
          name: b.name || "Novo Bloco",
          description: b.description || "",
          type: depth === 1 ? "system" : depth === 2 ? "container" : "component",
          x, y, width: w, height: h,
          color: b.color || (depth === 1 ? "indigo" : depth === 2 ? "sky" : "slate"),
          technology: b.technology || "",
        };
        newBlocks.push(block);
        
        if (b.subComponents) {
          b.subComponents.forEach((sub: any, i: number) => {
             processBlock({
               ...sub,
               x: block.x + 16 + ((i % 2) * 160),
               y: block.y + 36 + (Math.floor(i / 2) * 85),
               width: 140,
               height: 75,
               color: "sky"
             }, block.id, depth + 1, block.x, block.y);
          });
        }
        if (b.c3Items) {
          b.c3Items.forEach((c3: any, i: number) => {
             processBlock({
               ...c3,
               x: block.x + 12 + ((i % 2) * 110),
               y: block.y + 30 + (Math.floor(i / 2) * 65),
               width: 100,
               height: 55,
               color: "emerald"
             }, block.id, depth + 1, block.x, block.y);
          });
        }
      };
      blocks.forEach(b => processBlock(b));
      setFlatBlocks(normalizeCollapsedSizes(newBlocks));
    } else {
      setFlatBlocks(normalizeCollapsedSizes(blocks));
    }
  }, [blocks]);

  const visibleBlocks = flatBlocks.filter(b => !b.parentId || expandedBlocks.has(b.parentId));

  const centerDiagram = useCallback(() => {
    if (!scrollContainerRef.current || visibleBlocks.length === 0) return;
    const container = scrollContainerRef.current;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    visibleBlocks.forEach((b) => {
      if (b.x < minX) minX = b.x;
      if (b.x + b.width > maxX) maxX = b.x + b.width;
      if (b.y < minY) minY = b.y;
      if (b.y + b.height > maxY) maxY = b.y + b.height;
    });

    if (minX === Infinity) return;

    const contentCenterX = minX + (maxX - minX) / 2;
    const contentCenterY = minY + (maxY - minY) / 2;

    const viewportWidth = container.clientWidth;
    const viewportHeight = container.clientHeight;

    const targetScrollLeft = (contentCenterX * zoom) - (viewportWidth / 2);
    const targetScrollTop = (contentCenterY * zoom) - (viewportHeight / 2);

    container.scrollTo({
      left: Math.max(0, targetScrollLeft),
      top: Math.max(0, targetScrollTop),
      behavior: "smooth"
    });
  }, [visibleBlocks, zoom]);

  useEffect(() => {
    const timer = setTimeout(() => {
      centerDiagram();
    }, 120);
    return () => clearTimeout(timer);
  }, [flatBlocks.length, expandedBlocks.size, centerDiagram]);

  const handleDoubleClickBlock = (blockId: string) => {
    setExpandedBlocks(prev => {
      const next = new Set(prev);
      if (next.has(blockId)) next.delete(blockId);
      else next.add(blockId);
      return next;
    });
  };

  const handleExplodeAll = () => {
    const parentIds = new Set(flatBlocks.filter(b => b.parentId).map(b => b.parentId!));
    if (expandedBlocks.size === parentIds.size && parentIds.size > 0) {
      setExpandedBlocks(new Set());
    } else {
      setExpandedBlocks(parentIds);
    }
  };

  const getDepth = (b: C4Block): number => {
    if (!b.parentId) return 0;
    const parent = flatBlocks.find(p => p.id === b.parentId);
    return parent ? 1 + getDepth(parent) : 0;
  };
  const sortedVisibleBlocks = [...visibleBlocks].sort((a, b) => getDepth(a) - getDepth(b));

  let maxX = 2500;
  let maxY = 1800;
  flatBlocks.forEach((b) => {
    if (b.x + b.width + 100 > maxX) maxX = b.x + b.width + 100;
    if (b.y + b.height + 100 > maxY) maxY = b.y + b.height + 100;
  });

  return (
    <div className="w-full h-full flex flex-col bg-white">
      {/* Toolbar */}
      <div className="bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 z-30 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-3 h-3 rounded-full bg-indigo-500 animate-pulse shadow-xs" />
          <span className="text-xs font-black tracking-wide text-slate-800 uppercase">
            Visão C4 (Arquitetura)
          </span>
          <span className="hidden lg:inline text-[11px] text-slate-500 font-medium">
            | 💡 <strong>Duplo clique</strong> nos blocos para explodir/colapsar os níveis internos.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={centerDiagram}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs shadow-xs transition-all cursor-pointer flex items-center gap-1.5 border border-slate-200"
            title="Centralizar no centro do diagrama"
          >
            <Crosshair size={14} />
            <span>Centralizar</span>
          </button>

          <button
            onClick={handleExplodeAll}
            className="px-3.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-black text-xs shadow-sm transition-all cursor-pointer flex items-center gap-2 border border-indigo-200"
          >
            <Sparkles size={14} />
            <span>Explodir Camadas</span>
          </button>
          
          <div className="h-4 w-px bg-slate-200 mx-1" />
          
          <div className="flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-xl shadow-sm">
            <button onClick={() => setZoom(z => Math.min(z + 0.15, 2))} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg"><ZoomIn size={14} /></button>
            <button onClick={() => setZoom(z => Math.max(z - 0.15, 0.5))} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg"><ZoomOut size={14} /></button>
            <button onClick={() => setZoom(1)} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg text-[10px] font-bold px-2">100%</button>
            <span className="text-[10px] font-mono font-bold text-indigo-600 px-1 border-l border-slate-200">{Math.round(zoom * 100)}%</span>
          </div>
        </div>
      </div>

      {/* Canvas */}
      <div 
        ref={scrollContainerRef}
        className="flex-1 overflow-auto relative bg-white select-none"
        style={{
          backgroundImage: `radial-gradient(circle, rgba(0, 0, 0, 0.05) 1.5px, transparent 1.5px)`,
          backgroundSize: "28px 28px",
        }}
      >
        <div 
          ref={canvasRef}
          className="relative transition-all origin-top-left p-8"
          style={{ width: `${maxX}px`, height: `${maxY}px`, transform: `scale(${zoom})` }}
        >
          {/* Connections SVG */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
            <defs>
              {Object.entries(EDGE_COLOR_MAP).map(([key, item]) => (
                <React.Fragment key={key}>
                  <marker id={`arrowhead-render-${key}`} markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto">
                    <polygon points="0 0, 10 4, 0 8" fill={item.hex} />
                  </marker>
                  <marker id={`arrowhead-start-render-${key}`} markerWidth="10" markerHeight="8" refX="1" refY="4" orient="auto-start-reverse">
                    <polygon points="0 0, 10 4, 0 8" fill={item.hex} />
                  </marker>
                </React.Fragment>
              ))}
            </defs>
            {connections.map((conn) => {
              const fromBlock = flatBlocks.find((b) => b.id === conn.fromId);
              const toBlock = flatBlocks.find((b) => b.id === conn.toId);
              if (!fromBlock || !toBlock) return null;

              if (!visibleBlocks.includes(fromBlock) || !visibleBlocks.includes(toBlock)) return null;

              const toCenter = { x: toBlock.x + toBlock.width / 2, y: toBlock.y + toBlock.height / 2 };
              const fromCenter = { x: fromBlock.x + fromBlock.width / 2, y: fromBlock.y + fromBlock.height / 2 };
              const startEdge = getEdgeIntersection(fromBlock, toCenter);
              const endEdge = getEdgeIntersection(toBlock, fromCenter);
              
              const { pathD, midX, midY } = renderEdgePath(startEdge, endEdge, conn.pathType || "straight");

              const styleObj = EDGE_STYLE_MAP[conn.style || "solid"] || EDGE_STYLE_MAP.solid;
              const thicknessObj = EDGE_THICKNESS_MAP[conn.thickness || "medium"] || EDGE_THICKNESS_MAP.medium;
              const colorObj = EDGE_COLOR_MAP[conn.color || "indigo"] || EDGE_COLOR_MAP.indigo;

              const arrowMode = conn.arrow || "to";
              const colorKey = conn.color || "indigo";
              const markerEnd = (arrowMode === "to" || arrowMode === "both") ? `url(#arrowhead-render-${colorKey})` : undefined;
              const markerStart = (arrowMode === "from" || arrowMode === "both") ? `url(#arrowhead-start-render-${colorKey})` : undefined;

              return (
                <g key={conn.id} className="pointer-events-auto">
                  <path
                    d={pathD}
                    fill="none"
                    stroke={colorObj.hex}
                    strokeWidth={thicknessObj.width}
                    strokeDasharray={styleObj.dasharray}
                    markerEnd={markerEnd}
                    markerStart={markerStart}
                    className="transition-all hover:opacity-80"
                  />
                  <g transform={`translate(${midX}, ${midY})`}>
                    <rect x="-54" y="-12" width="108" height="24" rx="4" fill="#475569" stroke="none" className="shadow-sm" />
                    <text x="0" y="3" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="500" className="font-sans select-none">{conn.label || "Integração"}</text>
                  </g>
                </g>
              );
            })}
          </svg>

          {/* Blocks */}
          <div className="absolute inset-0 z-20 pointer-events-none">
            {sortedVisibleBlocks.map(block => {
              const style = BLOCK_COLOR_MAP[block.color] || BLOCK_COLOR_MAP.indigo;
              const isExpanded = expandedBlocks.has(block.id);
              const childCount = flatBlocks.filter(b => b.parentId === block.id).length;

              return (
                <div
                  key={block.id}
                  onDoubleClick={(e) => { e.stopPropagation(); handleDoubleClickBlock(block.id); }}
                  className={cn(
                    "absolute p-2.5 shadow-sm transition-all flex flex-col justify-between select-none group pointer-events-auto cursor-pointer",
                    isExpanded ? "shadow-inner z-0" : cn(style.headerBg, "z-20 hover:scale-[1.01] hover:shadow-md hover:ring-2 hover:ring-indigo-300"),
                    block.borderRadius ? BLOCK_BORDER_RADIUS_MAP[block.borderRadius]?.className : "rounded-xl",
                    block.borderStyle ? BLOCK_BORDER_STYLE_MAP[block.borderStyle]?.className : (isExpanded ? "border-dashed" : "border-solid"),
                    block.borderThickness ? BLOCK_BORDER_THICKNESS_MAP[block.borderThickness]?.className : "border-2"
                  )}
                  style={{
                    left: block.x,
                    top: block.y,
                    width: block.width,
                    height: block.height,
                    backgroundColor: isExpanded ? style.hex + "15" : undefined,
                    borderColor: style.hex + (isExpanded ? "60" : ""),
                  }}
                >
                  <div className="min-w-0 flex-1 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-1">
                      <div className="min-w-0 flex-1 flex flex-wrap items-center gap-1">
                        {block.icon && BLOCK_ICONS_MAP[block.icon] && React.createElement(BLOCK_ICONS_MAP[block.icon], { size: 14, className: isExpanded ? "text-slate-800" : "text-white" })}
                        <h4 className={cn("text-xs font-black tracking-tight leading-tight truncate", isExpanded ? "text-slate-800" : "text-white")}>
                          {block.name}
                        </h4>
                        {block.technology && (
                          <span className={cn(
                            "text-[9px] font-bold px-1.5 py-0.2 rounded shrink-0 truncate max-w-[100px] border",
                            isExpanded ? "text-slate-600 bg-white border-slate-200" : "text-white bg-black/20 border-white/20"
                          )}>
                            {block.technology}
                          </span>
                        )}
                        {!isExpanded && childCount > 0 && (
                          <span className="text-[9px] font-bold text-white bg-black/20 border border-white/20 px-1 rounded shrink-0">
                            +{childCount}
                          </span>
                        )}
                      </div>
                    </div>

                    {!isExpanded && block.description && (
                      <p className="text-[10px] text-white/85 leading-tight line-clamp-2 mt-1 font-medium">{block.description}</p>
                    )}
                    
                    {!isExpanded && block.tags && block.tags.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {block.tags.map(tag => (
                           <span key={tag} className={cn(
                             "text-[8px] font-bold px-1.5 py-0.5 rounded-full shrink-0 flex items-center gap-0.5 border",
                             isExpanded ? "bg-white/50 text-slate-700 border-slate-300" : "bg-black/20 text-white/90 border-white/20"
                           )}>
                             <Tag size={8} /> {tag}
                           </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
