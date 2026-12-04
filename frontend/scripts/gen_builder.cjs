/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
const fs = require('fs');

const code = `import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  MousePointer2,
  Square,
  X,
  Save,
  PenTool,
  Trash2,
  ZoomIn,
  ZoomOut,
  Layers3,
  Settings,
  Sparkles,
} from "lucide-react";
import { cn } from "../lib/utils";

// --- Types ---
export interface C4Block {
  id: string;
  parentId?: string;
  name: string;
  description: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  technology?: string;
}

export interface C4Connection {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  technology?: string;
  style?: "solid" | "dashed";
}

interface Group {
  id: string;
  title: string;
  description?: string;
}

interface C4DiagramBuilderProps {
  initialMermaid?: string;
  initialJsonState?: string;
  existingGroups: Group[];
  onAddGroup: (group: { title: string; description?: string }) => void;
  onSaveDiagram: (mermaidCode: string, jsonState?: string) => void;
  onClose: () => void;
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

function migrateBlocks(oldBlocks: any[]): C4Block[] {
  const newBlocks: C4Block[] = [];
  const processBlock = (b: any, parentId?: string, depth: number = 1, px = 0, py = 0) => {
    // Determine size and position based on depth to ensure it renders ok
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
  oldBlocks.forEach(b => processBlock(b));
  return newBlocks;
}

export const C4DiagramBuilder: React.FC<C4DiagramBuilderProps> = ({
  initialJsonState,
  onSaveDiagram,
  onClose,
}) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [activeTool, setActiveTool] = useState<"select" | "rectangle" | "brush" | "eraser">("select");
  const [blocks, setBlocks] = useState<C4Block[]>([]);
  const [connections, setConnections] = useState<C4Connection[]>([]);
  
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [expandedBlocks, setExpandedBlocks] = useState<Set<string>>(new Set());
  
  // Dragging blocks
  const [draggingBlockId, setDraggingBlockId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Resizing blocks
  const [resizingBlockId, setResizingBlockId] = useState<string | null>(null);
  const [resizeStart, setResizeStart] = useState<{ w: number; h: number; mx: number; my: number } | null>(null);

  // Drawing new rect
  const [isDrawingRect, setIsDrawingRect] = useState(false);
  const [rectStart, setRectStart] = useState<{ x: number; y: number } | null>(null);
  const [previewRect, setPreviewRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // Connecting
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);

  // Modals
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [blockForm, setBlockForm] = useState<Partial<C4Block>>({});
  
  const [showConnectionModal, setShowConnectionModal] = useState(false);
  const [pendingConnection, setPendingConnection] = useState<{ fromId: string; toId: string } | null>(null);
  const [connectionLabel, setConnectionLabel] = useState("HTTPS / REST");

  useEffect(() => {
    if (initialJsonState) {
      try {
        const parsed = JSON.parse(initialJsonState);
        if (parsed.blocks) {
          // Flatten existing deeply nested blocks for backward compat
          const flatBlocks = parsed.blocks[0]?.parentId === undefined && parsed.blocks[0]?.subComponents 
            ? migrateBlocks(parsed.blocks) 
            : parsed.blocks;
          setBlocks(flatBlocks);
          if (parsed.connections) setConnections(parsed.connections);
        }
      } catch (e) {
        console.error("Failed to parse initialJsonState", e);
      }
    }
  }, []);

  const getCanvasCoords = (e: React.MouseEvent<HTMLDivElement> | React.MouseEvent<SVGSVGElement> | MouseEvent) => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / zoom,
      y: (e.clientY - rect.top) / zoom,
    };
  };

  const getDescendants = (parentId: string, allBlocks: C4Block[]): string[] => {
    const children = allBlocks.filter(b => b.parentId === parentId).map(b => b.id);
    let descendants = [...children];
    children.forEach(childId => {
      descendants = descendants.concat(getDescendants(childId, allBlocks));
    });
    return descendants;
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    
    // Check if clicked exactly on canvas (not on a block)
    if (e.target === canvasRef.current || (e.target as HTMLElement).tagName === "svg") {
      setSelectedBlockId(null);
      if (activeTool === "rectangle") {
        const coords = getCanvasCoords(e);
        setIsDrawingRect(true);
        setRectStart(coords);
        setPreviewRect({ x: coords.x, y: coords.y, w: 0, h: 0 });
      }
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const coords = getCanvasCoords(e);
    
    if (isDrawingRect && rectStart) {
      setPreviewRect({
        x: Math.min(coords.x, rectStart.x),
        y: Math.min(coords.y, rectStart.y),
        w: Math.abs(coords.x - rectStart.x),
        h: Math.abs(coords.y - rectStart.y),
      });
    } else if (draggingBlockId) {
      const dx = coords.x - dragOffset.x;
      const dy = coords.y - dragOffset.y;
      
      setBlocks(prev => {
        const targetBlock = prev.find(b => b.id === draggingBlockId);
        if (!targetBlock) return prev;
        
        const deltaX = dx - targetBlock.x;
        const deltaY = dy - targetBlock.y;
        const descendants = getDescendants(draggingBlockId, prev);
        const idsToMove = new Set([draggingBlockId, ...descendants]);

        return prev.map(b => {
          if (idsToMove.has(b.id)) {
            return { ...b, x: b.x + deltaX, y: b.y + deltaY };
          }
          return b;
        });
      });
    } else if (resizingBlockId && resizeStart) {
      setBlocks(prev => prev.map(b => {
        if (b.id === resizingBlockId) {
          const newW = Math.max(100, resizeStart.w + (coords.x - resizeStart.mx));
          const newH = Math.max(60, resizeStart.h + (coords.y - resizeStart.my));
          return { ...b, width: newW, height: newH };
        }
        return b;
      }));
    }
  };

  const getEnclosingExpandedBlock = (rect: {x: number, y: number, w: number, h: number}) => {
    // Find the deepest expanded block that completely encloses the rect
    let bestParent: string | undefined = undefined;
    
    const isInside = (child: {x: number, y: number, w: number, h: number}, parent: C4Block) => {
      return child.x >= parent.x && child.y >= parent.y && 
             (child.x + child.w) <= (parent.x + parent.width) && 
             (child.y + child.h) <= (parent.y + parent.height);
    };

    // Sort blocks by area (smallest first) so we find the tightest fit
    const expandedList = blocks.filter(b => expandedBlocks.has(b.id))
      .sort((a, b) => (a.width * a.height) - (b.width * b.height));

    for (const b of expandedList) {
      if (isInside(rect, b)) {
        bestParent = b.id;
        break; // found the smallest enclosing expanded block
      }
    }
    return bestParent;
  };

  const handleCanvasMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDrawingRect && previewRect) {
      if (previewRect.w > 20 && previewRect.h > 20) {
        const parentId = getEnclosingExpandedBlock(previewRect);
        
        setBlockForm({
          id: \`b_\${Date.now()}\`,
          parentId,
          name: "",
          description: "",
          type: parentId ? "component" : "layer",
          color: parentId ? "slate" : "indigo",
          x: previewRect.x,
          y: previewRect.y,
          width: previewRect.w,
          height: previewRect.h,
          technology: ""
        });
        setShowBlockModal(true);
      }
      setIsDrawingRect(false);
      setRectStart(null);
      setPreviewRect(null);
      setActiveTool("select");
    }
    
    setDraggingBlockId(null);
    setResizingBlockId(null);
    setResizeStart(null);
  };

  const handleBlockMouseDown = (e: React.MouseEvent<HTMLDivElement>, block: C4Block) => {
    e.stopPropagation();
    if (activeTool === "select") {
      setSelectedBlockId(block.id);
      const coords = getCanvasCoords(e);
      setDraggingBlockId(block.id);
      setDragOffset({ x: coords.x - block.x, y: coords.y - block.y });
    } else if (activeTool === "eraser") {
      handleDeleteBlock(block.id);
    } else if (activeTool === "brush") {
      if (!connectingFromId) {
        setConnectingFromId(block.id);
      } else {
        if (connectingFromId !== block.id) {
          setPendingConnection({ fromId: connectingFromId, toId: block.id });
          setShowConnectionModal(true);
        }
        setConnectingFromId(null);
      }
    }
  };

  const handleResizeMouseDown = (e: React.MouseEvent<HTMLDivElement>, block: C4Block) => {
    e.stopPropagation();
    if (activeTool !== "select") return;
    const coords = getCanvasCoords(e);
    setResizingBlockId(block.id);
    setResizeStart({ w: block.width, h: block.height, mx: coords.x, my: coords.y });
  };

  const handleDoubleClickBlock = (blockId: string) => {
    setExpandedBlocks(prev => {
      const next = new Set(prev);
      if (next.has(blockId)) next.delete(blockId);
      else next.add(blockId);
      return next;
    });
  };

  const handleDeleteBlock = (blockId: string) => {
    const descendants = getDescendants(blockId, blocks);
    const idsToDelete = new Set([blockId, ...descendants]);
    setBlocks(prev => prev.filter(b => !idsToDelete.has(b.id)));
    setConnections(prev => prev.filter(c => !idsToDelete.has(c.fromId) && !idsToDelete.has(c.toId)));
    if (selectedBlockId === blockId) setSelectedBlockId(null);
  };

  const saveBlock = () => {
    if (!blockForm.id) return;
    setBlocks(prev => {
      const exists = prev.find(b => b.id === blockForm.id);
      if (exists) {
        return prev.map(b => b.id === blockForm.id ? { ...b, ...blockForm } as C4Block : b);
      }
      return [...prev, blockForm as C4Block];
    });
    setShowBlockModal(false);
  };

  const saveConnection = () => {
    if (!pendingConnection) return;
    const newConn: C4Connection = {
      id: \`c_\${Date.now()}\`,
      fromId: pendingConnection.fromId,
      toId: pendingConnection.toId,
      label: connectionLabel,
      style: "solid"
    };
    setConnections(prev => [...prev, newConn]);
    setShowConnectionModal(false);
    setPendingConnection(null);
    setActiveTool("select");
  };

  const exportState = () => {
    const jsonState = JSON.stringify({ blocks, connections }, null, 2);
    // Simple mermaid generation
    let mermaid = "graph TD;\n";
    blocks.forEach(b => {
       mermaid += \`  \${b.id}["\${b.name}"]\n\`;
    });
    connections.forEach(c => {
       mermaid += \`  \${c.fromId} -->|\${c.label || ""}| \${c.toId}\n\`;
    });
    onSaveDiagram(mermaid, jsonState);
  };

  // Determine visibility based on expanded state
  // A block is visible if it has no parent, OR its parent is currently expanded
  const visibleBlocks = blocks.filter(b => !b.parentId || expandedBlocks.has(b.parentId));
  
  // Sort blocks so that children render ON TOP of parents (higher depth first? No, actually parents render first, then children on top)
  // To do this, we can sort by depth. A simple depth calculation:
  const getDepth = (b: C4Block): number => {
    if (!b.parentId) return 0;
    const parent = blocks.find(p => p.id === b.parentId);
    return parent ? 1 + getDepth(parent) : 0;
  };
  const sortedVisibleBlocks = [...visibleBlocks].sort((a, b) => getDepth(a) - getDepth(b));

  let maxX = 2500;
  let maxY = 1800;
  blocks.forEach((b) => {
    if (b.x + b.width + 100 > maxX) maxX = b.x + b.width + 100;
    if (b.y + b.height + 100 > maxY) maxY = b.y + b.height + 100;
  });

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full h-full max-w-[1600px] max-h-[900px] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
        
        {/* Toolbar */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Layers3 size={16} className="text-indigo-600" />
              Construtor C4 (Estilo Cebola)
            </h3>
            <div className="h-4 w-px bg-slate-300 mx-2" />
            
            {/* Tools */}
            <div className="flex bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
              <button onClick={() => setActiveTool("select")} className={cn("px-3 py-1.5 flex items-center gap-2 text-xs font-bold transition-colors", activeTool === "select" ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50")}>
                <MousePointer2 size={14} /> Selecionar
              </button>
              <div className="w-px bg-slate-200" />
              <button onClick={() => setActiveTool("rectangle")} className={cn("px-3 py-1.5 flex items-center gap-2 text-xs font-bold transition-colors", activeTool === "rectangle" ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50")}>
                <Square size={14} /> Bloco
              </button>
              <div className="w-px bg-slate-200" />
              <button onClick={() => setActiveTool("brush")} className={cn("px-3 py-1.5 flex items-center gap-2 text-xs font-bold transition-colors", activeTool === "brush" ? "bg-amber-50 text-amber-700" : "text-slate-600 hover:bg-slate-50")}>
                <PenTool size={14} /> Conectar
              </button>
              <div className="w-px bg-slate-200" />
              <button onClick={() => setActiveTool("eraser")} className={cn("px-3 py-1.5 flex items-center gap-2 text-xs font-bold transition-colors", activeTool === "eraser" ? "bg-rose-50 text-rose-700" : "text-slate-600 hover:bg-slate-50")}>
                <Trash2 size={14} /> Apagar
              </button>
            </div>
            
            <span className="text-[11px] text-slate-500 font-medium">
              💡 <strong>Duplo clique</strong> nos blocos para explodi-los (como uma cebola). Desenhe blocos dentro de blocos explodidos para aninhar.
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-xl shadow-sm">
              <button onClick={() => setZoom(z => Math.min(z + 0.15, 2))} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg"><ZoomIn size={14} /></button>
              <button onClick={() => setZoom(z => Math.max(z - 0.15, 0.5))} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg"><ZoomOut size={14} /></button>
              <span className="text-[10px] font-mono font-bold text-indigo-600 px-2">{Math.round(zoom * 100)}%</span>
            </div>
            <button onClick={onClose} className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-sm font-bold transition-colors">
              Cancelar
            </button>
            <button onClick={exportState} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-black transition-colors shadow-md flex items-center gap-2">
              <Save size={16} />
              Salvar Visão
            </button>
          </div>
        </div>

        {/* Canvas */}
        <div 
          className={cn(
            "flex-1 relative bg-white overflow-auto select-none",
            activeTool === "rectangle" ? "cursor-crosshair" : activeTool === "brush" ? "cursor-cell" : activeTool === "eraser" ? "cursor-pointer" : "cursor-default"
          )}
          onMouseDown={handleCanvasMouseDown}
          onMouseMove={handleCanvasMouseMove}
          onMouseUp={handleCanvasMouseUp}
          style={{
            backgroundImage: \`radial-gradient(circle, rgba(0, 0, 0, 0.05) 1.5px, transparent 1.5px)\`,
            backgroundSize: "28px 28px",
          }}
        >
          <div 
            ref={canvasRef}
            className="relative transition-all origin-top-left"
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
                const fromBlock = blocks.find((b) => b.id === conn.fromId);
                const toBlock = blocks.find((b) => b.id === conn.toId);
                if (!fromBlock || !toBlock) return null;

                // Hide connections if one of the endpoints is currently hidden inside a collapsed parent
                // (For a perfect UX, we'd route it to the parent, but hiding is okay for now)
                if (!visibleBlocks.includes(fromBlock) || !visibleBlocks.includes(toBlock)) return null;

                const toCenter = { x: toBlock.x + toBlock.width / 2, y: toBlock.y + toBlock.height / 2 };
                const fromCenter = { x: fromBlock.x + fromBlock.width / 2, y: fromBlock.y + fromBlock.height / 2 };
                const startEdge = getEdgeIntersection(fromBlock, toCenter);
                const endEdge = getEdgeIntersection(toBlock, fromCenter);
                const midX = (startEdge.x + endEdge.x) / 2;
                const midY = (startEdge.y + endEdge.y) / 2;

                return (
                  <g key={conn.id} className="pointer-events-auto cursor-pointer" onClick={() => { if(activeTool === "eraser") setConnections(prev => prev.filter(c => c.id !== conn.id)); }}>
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
            {sortedVisibleBlocks.map(block => {
              const style = COLOR_MAP[block.color] || COLOR_MAP.slate;
              const isSelected = selectedBlockId === block.id;
              const isConnecting = connectingFromId === block.id;
              const isExpanded = expandedBlocks.has(block.id);
              
              // Count direct children to show on badge if collapsed
              const childCount = blocks.filter(b => b.parentId === block.id).length;

              return (
                <div
                  key={block.id}
                  onMouseDown={(e) => handleBlockMouseDown(e, block)}
                  onDoubleClick={(e) => { e.stopPropagation(); handleDoubleClickBlock(block.id); }}
                  className={cn(
                    "absolute rounded-2xl border-2 p-4 shadow-md transition-all flex flex-col justify-between select-none group",
                    isExpanded ? "bg-slate-50/50 backdrop-blur-sm border-slate-300 border-dashed shadow-inner z-0" : cn(style.headerBg, style.border, "z-20"),
                    isSelected ? "ring-4 ring-indigo-400 shadow-xl" : "",
                    isConnecting ? "ring-4 ring-amber-400 animate-pulse" : "",
                    activeTool === "select" ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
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
                      
                      {/* Controls (edit block details) */}
                      <div className={cn(
                        "flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg p-0.5 border pointer-events-auto",
                        isExpanded ? "bg-white/90 border-slate-200" : "bg-white/20 border-white/20 backdrop-blur-sm"
                      )}>
                         <button
                           onClick={(e) => { e.stopPropagation(); setBlockForm(block); setShowBlockModal(true); }}
                           className={cn("p-1 rounded", isExpanded ? "text-slate-500 hover:text-indigo-600 hover:bg-slate-100" : "text-white/80 hover:text-white hover:bg-white/30")}
                         >
                           <Settings size={12} />
                         </button>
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

                  {/* Resize Handle */}
                  <div 
                    onMouseDown={(e) => handleResizeMouseDown(e, block)}
                    className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ background: 'linear-gradient(135deg, transparent 50%, rgba(0,0,0,0.1) 50%)' }}
                  />
                </div>
              );
            })}

            {/* Drawing Preview Rectangle */}
            {isDrawingRect && previewRect && (
              <div
                className="absolute border-2 border-indigo-500 bg-indigo-500/20 rounded-xl z-50 pointer-events-none"
                style={{ left: previewRect.x, top: previewRect.y, width: previewRect.w, height: previewRect.h }}
              />
            )}
          </div>
        </div>
      </div>
      
      {/* Block Edit Modal */}
      {showBlockModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="font-black text-slate-800 uppercase tracking-wider text-sm">
                Detalhes do Bloco
              </h3>
              <button onClick={() => setShowBlockModal(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">Nome</label>
                <input autoFocus type="text" value={blockForm.name || ""} onChange={e => setBlockForm({...blockForm, name: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Ex: API Gateway" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">Tecnologia (Opcional)</label>
                <input type="text" value={blockForm.technology || ""} onChange={e => setBlockForm({...blockForm, technology: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Ex: Node.js, REST" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">Descrição</label>
                <textarea value={blockForm.description || ""} onChange={e => setBlockForm({...blockForm, description: e.target.value})} rows={3} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none" placeholder="O que este componente faz?" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">Tipo</label>
                  <select value={blockForm.type || "layer"} onChange={e => setBlockForm({...blockForm, type: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                    <option value="layer">Layer (C1)</option>
                    <option value="system">Sistema (C1)</option>
                    <option value="container">Container (C2)</option>
                    <option value="component">Component (C3)</option>
                    <option value="class">Class (C4)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">Cor</label>
                  <select value={blockForm.color || "indigo"} onChange={e => setBlockForm({...blockForm, color: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                    {Object.keys(COLOR_MAP).map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button onClick={() => setShowBlockModal(false)} className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-200 text-sm font-bold transition-colors">Cancelar</button>
              <button onClick={saveBlock} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-black transition-colors shadow-md">Salvar Bloco</button>
            </div>
          </div>
        </div>
      )}

      {/* Connection Modal */}
      {showConnectionModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-black text-slate-800 uppercase tracking-wider text-sm">Rótulo da Conexão</h3>
            </div>
            <div className="p-6">
              <input autoFocus type="text" value={connectionLabel} onChange={e => setConnectionLabel(e.target.value)} onKeyDown={e => e.key === "Enter" && saveConnection()} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Ex: Envia requisição via REST" />
            </div>
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button onClick={() => { setShowConnectionModal(false); setPendingConnection(null); setActiveTool("select"); }} className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-200 text-sm font-bold transition-colors">Cancelar</button>
              <button onClick={saveConnection} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-black transition-colors shadow-md">Conectar</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
`

fs.writeFileSync('src/components/C4DiagramBuilder.tsx', '/**\n * @license\n * SPDX-License-Identifier: Apache-2.0\n */\n\n' + code);
