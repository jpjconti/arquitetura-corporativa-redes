/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
const fs = require('fs');

const code = `import React, { useState, useRef, useEffect } from "react";
import { ZoomIn, ZoomOut, Layers3, Sparkles } from "lucide-react";
import { C4Block, C4Connection } from "./C4DiagramBuilder";
import { cn } from "../lib/utils";

interface C4DiagramRendererProps {
  blocks: C4Block[];
  connections: C4Connection[];
}

const COLOR_MAP: Record<string, { bg: string; border: string; text: string; headerBg: string; hex: string; lightBadge: string }> = {
  indigo: { bg: "bg-indigo-50/90", border: "border-indigo-400", text: "text-indigo-950", headerBg: "bg-indigo-600", hex: "#4f46e5", lightBadge: "bg-indigo-100 text-indigo-800 border-indigo-200" },
  sky: { bg: "bg-sky-50/90", border: "border-sky-400", text: "text-sky-950", headerBg: "bg-sky-600", hex: "#0284c7", lightBadge: "bg-sky-100 text-sky-800 border-sky-200" },
  emerald: { bg: "bg-emerald-50/90", border: "border-emerald-400", text: "text-emerald-950", headerBg: "bg-emerald-600", hex: "#10b981", lightBadge: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  amber: { bg: "bg-amber-50/90", border: "border-amber-400", text: "text-amber-950", headerBg: "bg-amber-600", hex: "#f59e0b", lightBadge: "bg-amber-100 text-amber-800 border-amber-200" },
  rose: { bg: "bg-rose-50/90", border: "border-rose-400", text: "text-rose-950", headerBg: "bg-rose-600", hex: "#f43f5e", lightBadge: "bg-rose-100 text-rose-800 border-rose-200" },
  violet: { bg: "bg-violet-50/90", border: "border-violet-400", text: "text-violet-950", headerBg: "bg-violet-600", hex: "#8b5cf6", lightBadge: "bg-violet-100 text-violet-800 border-violet-200" },
  slate: { bg: "bg-slate-100/90", border: "border-slate-400", text: "text-slate-950", headerBg: "bg-slate-700", hex: "#475569", lightBadge: "bg-slate-200 text-slate-800 border-slate-300" },
};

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

export const C4DiagramRenderer: React.FC<C4DiagramRendererProps> = ({ blocks, connections }) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [expandedBlocks, setExpandedBlocks] = useState<Set<string>>(new Set());

  // Migrate blocks on the fly if they are old format
  const [flatBlocks, setFlatBlocks] = useState<C4Block[]>([]);

  useEffect(() => {
    // If the blocks have subComponents, we migrate them.
    // If they already have parentId, we just use them.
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
        let x = b.x !== undefined ? b.x : px + 24;
        let y = b.y !== undefined ? b.y : py + 60;
        let w = b.width || (depth === 1 ? 400 : depth === 2 ? 200 : 120);
        let h = b.height || (depth === 1 ? 300 : depth === 2 ? 150 : 80);

        const block: C4Block = {
          id: b.id,
          parentId: parentId,
          name: b.name || "Novo Bloco",
          description: b.description || "",
          type: depth === 1 ? "layer" : depth === 2 ? "container" : "component",
          x, y, width: w, height: h,
          color: b.color || (depth === 1 ? "indigo" : depth === 2 ? "sky" : "slate"),
          technology: b.technology || "",
        };
        newBlocks.push(block);
        
        if (b.subComponents) {
          b.subComponents.forEach((sub: any, i: number) => {
             processBlock({
               ...sub,
               x: block.x + 24 + (i * 220),
               y: block.y + 70,
               width: 200,
               height: 150,
               color: "slate"
             }, block.id, depth + 1, block.x, block.y);
          });
        }
        if (b.c3Items) {
          b.c3Items.forEach((c3: any, i: number) => {
             processBlock({
               ...c3,
               x: block.x + 12 + (i * 130),
               y: block.y + 40,
               width: 120,
               height: 80,
               color: "emerald"
             }, block.id, depth + 1, block.x, block.y);
          });
        }
      };
      blocks.forEach(b => processBlock(b));
      setFlatBlocks(newBlocks);
    } else {
      setFlatBlocks(blocks);
    }
  }, [blocks]);

  const handleDoubleClickBlock = (blockId: string) => {
    setExpandedBlocks(prev => {
      const next = new Set(prev);
      if (next.has(blockId)) next.delete(blockId);
      else next.add(blockId);
      return next;
    });
  };

  const handleExplodeAll = () => {
    // Only explode blocks that have children
    const parentIds = new Set(flatBlocks.filter(b => b.parentId).map(b => b.parentId!));
    if (expandedBlocks.size === parentIds.size && parentIds.size > 0) {
      setExpandedBlocks(new Set());
    } else {
      setExpandedBlocks(parentIds);
    }
  };

  const visibleBlocks = flatBlocks.filter(b => !b.parentId || expandedBlocks.has(b.parentId));
  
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
        className="flex-1 overflow-auto relative bg-white select-none"
        style={{
          backgroundImage: \`radial-gradient(circle, rgba(0, 0, 0, 0.05) 1.5px, transparent 1.5px)\`,
          backgroundSize: "28px 28px",
        }}
      >
        <div 
          ref={canvasRef}
          className="relative transition-all origin-top-left p-8"
          style={{ width: \`\${maxX}px\`, height: \`\${maxY}px\`, transform: \`scale(\${zoom})\` }}
        >
          {/* Connections SVG */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
            <defs>
              <marker id="arrowhead-render" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                <polygon points="0 0, 10 3.5, 0 7" fill="#4f46e5" />
              </marker>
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
              const midX = (startEdge.x + endEdge.x) / 2;
              const midY = (startEdge.y + endEdge.y) / 2;

              return (
                <g key={conn.id} className="pointer-events-auto">
                  <line
                    x1={startEdge.x} y1={startEdge.y} x2={endEdge.x} y2={endEdge.y}
                    stroke="#4f46e5" strokeWidth="2.5" strokeDasharray={conn.style === "dashed" ? "6,6" : "none"}
                    markerEnd="url(#arrowhead-render)"
                    className="transition-all hover:stroke-indigo-700 hover:stroke-[3.5]"
                  />
                  <g transform={\`translate(\${midX}, \${midY})\`}>
                    <rect x="-55" y="-12" width="110" height="24" rx="8" fill="#ffffff" stroke="#818cf8" strokeWidth="1.5" className="shadow-sm" />
                    <text x="0" y="3" textAnchor="middle" fill="#1e1b4b" fontSize="10" fontWeight="bold" className="font-sans select-none">{conn.label || "Integração"}</text>
                  </g>
                </g>
              );
            })}
          </svg>

          {/* Blocks */}
          <div className="absolute inset-0 z-20 pointer-events-none">
            {sortedVisibleBlocks.map(block => {
              const style = COLOR_MAP[block.color] || COLOR_MAP.slate;
              const isExpanded = expandedBlocks.has(block.id);
              const childCount = flatBlocks.filter(b => b.parentId === block.id).length;

              return (
                <div
                  key={block.id}
                  onDoubleClick={(e) => { e.stopPropagation(); handleDoubleClickBlock(block.id); }}
                  className={cn(
                    "absolute rounded-2xl border-2 p-4 shadow-md transition-all flex flex-col justify-between select-none group pointer-events-auto cursor-pointer",
                    isExpanded ? "bg-slate-50/50 backdrop-blur-sm border-slate-300 border-dashed shadow-inner z-0" : cn(style.headerBg, style.border, "z-20 hover:scale-[1.01] hover:shadow-xl hover:ring-2 hover:ring-indigo-300")
                  )}
                  style={{
                    left: block.x,
                    top: block.y,
                    width: block.width,
                    height: block.height,
                  }}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={cn(
                          "px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider shadow-xs shrink-0",
                          isExpanded ? style.headerBg + " text-white" : "bg-white/20 text-white"
                        )}>
                          {block.type}
                        </span>
                        {block.technology && (
                          <span className={cn(
                            "text-[9px] font-bold px-1.5 py-0.5 rounded-md truncate max-w-[120px] border",
                            isExpanded ? "text-slate-600 bg-white border-slate-200" : "text-white bg-white/10 border-white/20"
                          )}>
                            {block.technology}
                          </span>
                        )}
                        {!isExpanded && childCount > 0 && (
                          <span className="text-[9px] font-black text-white bg-white/20 border border-white/30 px-1.5 py-0.5 rounded-md">
                            +{childCount} Subs
                          </span>
                        )}
                      </div>
                    </div>

                    <h4 className={cn("text-sm font-black tracking-tight leading-snug mt-1", isExpanded ? "text-slate-800" : "text-white")}>
                      {block.name}
                    </h4>
                    {!isExpanded && block.description && (
                      <p className="text-[10px] text-white/80 leading-snug mt-1 line-clamp-2">{block.description}</p>
                    )}
                  </div>

                  <div className={cn("pt-2 flex items-center justify-between text-[9px] font-bold uppercase tracking-wider mt-auto", isExpanded ? "border-t border-slate-200 text-slate-400" : "border-t border-white/20 text-white/70")}>
                    <span className="truncate">{block.description || "Camada C4"}</span>
                    <span className="opacity-50 font-mono">#{block.id.slice(-4)}</span>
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
`

fs.writeFileSync('src/components/C4DiagramRenderer.tsx', '/**\n * @license\n * SPDX-License-Identifier: Apache-2.0\n */\n\n' + code);
