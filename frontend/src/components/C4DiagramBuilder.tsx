/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from "react";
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
  Maximize2,
  Minimize2,
  Plus,
  Crosshair,
  Check,
  Sparkles,
  Link2,
  Palette,
  ArrowRight,
  ArrowLeftRight,
  MoveRight,
  Spline,
  GitCommit,
  Sliders,
  Database,
  Server,
  Globe,
  Smartphone,
  Monitor,
  Cpu,
  Cloud,
  Shield,
  Lock,
  Users,
  Code,
  Component,
  Layout,
  FileJson,
  Search,
  Tag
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
  borderRadius?: string;
  borderStyle?: string;
  borderThickness?: string;
  icon?: string;
  tags?: string[];
  collapsedWidth?: number;
  collapsedHeight?: number;
}

export interface C4Connection {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  technology?: string;
  style?: "solid" | "dashed" | "dotted" | "dashdot" | "longdash" | "denseDotted";
  thickness?: "extraThin" | "thin" | "medium" | "thick" | "extraThick" | "ultraThick";
  arrow?: "to" | "from" | "both" | "none";
  pathType?: "straight" | "curved" | "orthogonal";
  color?: string;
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

// --- Extended Block Colors ---
export const BLOCK_COLOR_MAP: Record<string, { bg: string; border: string; text: string; headerBg: string; hex: string; lightBadge: string; label: string }> = {
  indigo: { bg: "bg-indigo-50/90", border: "border-indigo-400", text: "text-indigo-950", headerBg: "bg-indigo-600", hex: "#4f46e5", lightBadge: "bg-indigo-100 text-indigo-800 border-indigo-200", label: "Índigo" },
  sky: { bg: "bg-sky-50/90", border: "border-sky-400", text: "text-sky-950", headerBg: "bg-sky-600", hex: "#0284c7", lightBadge: "bg-sky-100 text-sky-800 border-sky-200", label: "Azul Céu" },
  emerald: { bg: "bg-emerald-50/90", border: "border-emerald-400", text: "text-emerald-950", headerBg: "bg-emerald-600", hex: "#10b981", lightBadge: "bg-emerald-100 text-emerald-800 border-emerald-200", label: "Esmeralda" },
  amber: { bg: "bg-amber-50/90", border: "border-amber-400", text: "text-amber-950", headerBg: "bg-amber-600", hex: "#f59e0b", lightBadge: "bg-amber-100 text-amber-800 border-amber-200", label: "Âmbar" },
  rose: { bg: "bg-rose-50/90", border: "border-rose-400", text: "text-rose-950", headerBg: "bg-rose-600", hex: "#f43f5e", lightBadge: "bg-rose-100 text-rose-800 border-rose-200", label: "Rosa" },
  violet: { bg: "bg-violet-50/90", border: "border-violet-400", text: "text-violet-950", headerBg: "bg-violet-600", hex: "#8b5cf6", lightBadge: "bg-violet-100 text-violet-800 border-violet-200", label: "Violeta" },
  slate: { bg: "bg-slate-100/90", border: "border-slate-400", text: "text-slate-950", headerBg: "bg-slate-700", hex: "#475569", lightBadge: "bg-slate-200 text-slate-800 border-slate-300", label: "Slate" },
  teal: { bg: "bg-teal-50/90", border: "border-teal-400", text: "text-teal-950", headerBg: "bg-teal-600", hex: "#0d9488", lightBadge: "bg-teal-100 text-teal-800 border-teal-200", label: "Verde Água" },
  cyan: { bg: "bg-cyan-50/90", border: "border-cyan-400", text: "text-cyan-950", headerBg: "bg-cyan-600", hex: "#0891b2", lightBadge: "bg-cyan-100 text-cyan-800 border-cyan-200", label: "Ciano" },
  orange: { bg: "bg-orange-50/90", border: "border-orange-400", text: "text-orange-950", headerBg: "bg-orange-600", hex: "#ea580c", lightBadge: "bg-orange-100 text-orange-800 border-orange-200", label: "Laranja" },
  purple: { bg: "bg-purple-50/90", border: "border-purple-400", text: "text-purple-950", headerBg: "bg-purple-600", hex: "#9333ea", lightBadge: "bg-purple-100 text-purple-800 border-purple-200", label: "Púrpura" },
  fuchsia: { bg: "bg-fuchsia-50/90", border: "border-fuchsia-400", text: "text-fuchsia-950", headerBg: "bg-fuchsia-600", hex: "#c026d3", lightBadge: "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200", label: "Fúcsia" },
  lime: { bg: "bg-lime-50/90", border: "border-lime-400", text: "text-lime-950", headerBg: "bg-lime-600", hex: "#65a30d", lightBadge: "bg-lime-100 text-lime-800 border-lime-200", label: "Lima" },
  zinc: { bg: "bg-zinc-900/90", border: "border-zinc-700", text: "text-zinc-50", headerBg: "bg-zinc-900", hex: "#18181b", lightBadge: "bg-zinc-800 text-white border-zinc-700", label: "Preto Dark" },
  navy: { bg: "bg-blue-950/90", border: "border-blue-800", text: "text-blue-50", headerBg: "bg-blue-900", hex: "#1e3a8a", lightBadge: "bg-blue-900 text-blue-100 border-blue-800", label: "Azul Marinho" },
  crimson: { bg: "bg-red-950/90", border: "border-red-800", text: "text-red-50", headerBg: "bg-red-800", hex: "#991b1b", lightBadge: "bg-red-900 text-red-100 border-red-800", label: "Carmim" },
  gold: { bg: "bg-amber-100/90", border: "border-amber-500", text: "text-amber-950", headerBg: "bg-amber-600", hex: "#d97706", lightBadge: "bg-amber-200 text-amber-900 border-amber-300", label: "Dourado" },
  c4blue: { bg: "bg-blue-600/95", border: "border-blue-700", text: "text-white", headerBg: "bg-blue-600", hex: "#2563eb", lightBadge: "bg-blue-700 text-white border-blue-800", label: "Azul C4 (Sólido)" },
  c4green: { bg: "bg-emerald-600/95", border: "border-emerald-700", text: "text-white", headerBg: "bg-emerald-600", hex: "#059669", lightBadge: "bg-emerald-700 text-white border-emerald-800", label: "Verde C4 (Sólido)" },
  c4gray: { bg: "bg-gray-500/95", border: "border-gray-600", text: "text-white", headerBg: "bg-gray-500", hex: "#6b7280", lightBadge: "bg-gray-600 text-white border-gray-700", label: "Cinza C4 (Sólido)" },
};

// --- Extended Block Formatting ---
export const BLOCK_BORDER_RADIUS_MAP: Record<string, { className: string; label: string }> = {
  none: { className: "rounded-none", label: "Reto (0px)" },
  sm: { className: "rounded-md", label: "Pequeno (6px)" },
  md: { className: "rounded-xl", label: "Médio (12px) - Padrão" },
  lg: { className: "rounded-2xl", label: "Grande (16px)" },
  full: { className: "rounded-full", label: "Pílula" },
};

export const BLOCK_BORDER_STYLE_MAP: Record<string, { className: string; label: string }> = {
  solid: { className: "border-solid", label: "Sólida" },
  dashed: { className: "border-dashed", label: "Tracejada" },
  dotted: { className: "border-dotted", label: "Pontilhada" },
};

export const BLOCK_BORDER_THICKNESS_MAP: Record<string, { className: string; label: string }> = {
  none: { className: "border-0", label: "Sem Borda" },
  thin: { className: "border", label: "Fina (1px)" },
  medium: { className: "border-2", label: "Média (2px) - Padrão" },
  thick: { className: "border-4", label: "Grossa (4px)" },
};

export const BLOCK_ICONS_MAP: Record<string, any> = {
  Database, Server, Globe, Smartphone, Monitor, Cpu, Cloud, Shield, Lock, Users, Code, Component, Layout, FileJson, Search, Layers3, Zap: Sparkles
};

// --- Extended Edge Colors ---
export const EDGE_COLOR_MAP: Record<string, { hex: string; name: string }> = {
  indigo: { hex: "#4f46e5", name: "Índigo" },
  sky: { hex: "#0284c7", name: "Azul Céu" },
  emerald: { hex: "#10b981", name: "Esmeralda" },
  amber: { hex: "#f59e0b", name: "Âmbar / Amarelo" },
  rose: { hex: "#f43f5e", name: "Rosa" },
  violet: { hex: "#8b5cf6", name: "Violeta" },
  slate: { hex: "#475569", name: "Cinza Slate" },
  teal: { hex: "#0d9488", name: "Verde Água" },
  cyan: { hex: "#0891b2", name: "Ciano" },
  orange: { hex: "#ea580c", name: "Laranja" },
  purple: { hex: "#9333ea", name: "Púrpura" },
  fuchsia: { hex: "#c026d3", name: "Fúcsia" },
  lime: { hex: "#65a30d", name: "Verde Lima" },
  red: { hex: "#dc2626", name: "Vermelho" },
  blue: { hex: "#2563eb", name: "Azul Royal" },
  black: { hex: "#0f172a", name: "Preto Dark" },
  gold: { hex: "#d97706", name: "Dourado" },
  gray: { hex: "#6b7280", name: "Cinza C4" },
};

// --- Extended Edge Line Styles ---
export const EDGE_STYLE_MAP: Record<string, { dasharray: string; label: string; previewPattern: string }> = {
  solid: { dasharray: "none", label: "Sólida (—)", previewPattern: "Sólida Contínua" },
  dashed: { dasharray: "8,6", label: "Tracejada (- -)", previewPattern: "Tracejada Clássica" },
  dotted: { dasharray: "3,5", label: "Pontilhada (••)", previewPattern: "Pontilhada Fina" },
  dashdot: { dasharray: "10,4,2,4", label: "Traço-Ponto (- • -)", previewPattern: "Traço e Ponto" },
  longdash: { dasharray: "16,6", label: "Tracejado Longo (— —)", previewPattern: "Tracejado Espaçado" },
  denseDotted: { dasharray: "1.5,3", label: "Pontilhado Denso (····)", previewPattern: "Pontilhado Denso" },
};

// --- Extended Edge Thicknesses ---
export const EDGE_THICKNESS_MAP: Record<string, { width: number; label: string; px: string }> = {
  extraThin: { width: 1.0, label: "Muito Fina", px: "1px" },
  thin: { width: 1.8, label: "Fina", px: "1.8px" },
  medium: { width: 2.8, label: "Média (Normal)", px: "2.8px" },
  thick: { width: 4.8, label: "Grossa", px: "4.8px" },
  extraThick: { width: 7.0, label: "Muito Grossa", px: "7px" },
  ultraThick: { width: 9.5, label: "Ultra Grossa", px: "9.5px" },
};

// --- Extended Arrow Directions ---
export const EDGE_ARROW_MAP: Record<string, { label: string; symbol: string; desc: string }> = {
  to: { label: "Unidirecional", symbol: "➔", desc: "Seta aponta para o destino (A ➔ B)" },
  from: { label: "Inversa", symbol: "⬅", desc: "Seta aponta para a origem (A ⬅ B)" },
  both: { label: "Bidirecional", symbol: "⬅➔", desc: "Setas em ambas as extremidades (A ⬅➔ B)" },
  none: { label: "Sem Seta", symbol: "──", desc: "Linha contínua sem pontas de seta" },
};

// --- Extended Path Shapes ---
export const EDGE_PATH_MAP: Record<string, { label: string; desc: string }> = {
  straight: { label: "Reta Direta", desc: "Linha reta direta entre os blocos" },
  curved: { label: "Curvada Suave", desc: "Arco curvo suave estilo Bezier" },
  orthogonal: { label: "Ortogonal (90°)", desc: "Segmentos em ângulo reto (L / Z)" },
};

export function getEdgeIntersection(box: { x: number; y: number; width: number; height: number }, targetPoint: { x: number; y: number }) {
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

export function renderEdgePath(
  startPoint: { x: number; y: number },
  endPoint: { x: number; y: number },
  pathType: string = "straight"
): { pathD: string; midX: number; midY: number } {
  const { x: x1, y: y1 } = startPoint;
  const { x: x2, y: y2 } = endPoint;

  if (pathType === "curved") {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const cx = (x1 + x2) / 2 - dy * 0.2;
    const cy = (y1 + y2) / 2 + dx * 0.2;
    const midX = 0.25 * x1 + 0.5 * cx + 0.25 * x2;
    const midY = 0.25 * y1 + 0.5 * cy + 0.25 * y2;
    return {
      pathD: `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`,
      midX,
      midY,
    };
  }

  if (pathType === "orthogonal") {
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2;
    return {
      pathD: `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`,
      midX,
      midY,
    };
  }

  // Default straight line
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;
  return {
    pathD: `M ${x1} ${y1} L ${x2} ${y2}`,
    midX,
    midY,
  };
}

// Minimum "proposed" collapsed size for Layer-1 (parentless) cards. A collapsed
// L1 block must stay large enough to show its title, +N badge and 2-line
// description without clipping text.
export const L1_MIN_W = 300;
export const L1_MIN_H = 128;

// Ensure every parentless block has a collapsed ("proposed") size at least as
// large as the floor, and grow any block currently shown collapsed so its text
// is never swallowed. Blocks that are expanded (bigger than their collapsed
// size) are left untouched.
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

function migrateBlocks(oldBlocks: any[]): C4Block[] {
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
      // Remember the authored size as the collapsed ("proposed") size so a
      // collapse always returns to it instead of shrinking to a tiny card.
      collapsedWidth: w,
      collapsedHeight: h,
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
  oldBlocks.forEach(b => processBlock(b));
  return newBlocks;
}

export const C4DiagramBuilder: React.FC<C4DiagramBuilderProps> = ({
  initialJsonState,
  onSaveDiagram,
  onClose,
}) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  // Stores pre-expansion positions of pushed siblings keyed by expanding block id
  const expansionSnapshotsRef = useRef<Map<string, Map<string, { x: number; y: number }>>>(new Map());
  const [zoom, setZoom] = useState(1);
  const [activeTool, setActiveTool] = useState<"select" | "rectangle" | "brush" | "eraser">("select");
  const [blocks, setBlocks] = useState<C4Block[]>([]);
  const [connections, setConnections] = useState<C4Connection[]>([]);
  
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  const [expandedBlocks, setExpandedBlocks] = useState<Set<string>>(new Set());
  const [showInspector, setShowInspector] = useState(true);

  const [draggingBlockId, setDraggingBlockId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const [resizingBlockId, setResizingBlockId] = useState<string | null>(null);
  const [resizeStart, setResizeStart] = useState<{ w: number; h: number; mx: number; my: number } | null>(null);

  const [isDrawingRect, setIsDrawingRect] = useState(false);
  const [rectStart, setRectStart] = useState<{ x: number; y: number } | null>(null);
  const [previewRect, setPreviewRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);

  const [showBlockModal, setShowBlockModal] = useState(false);
  const [blockForm, setBlockForm] = useState<Partial<C4Block>>({});
  
  // Connection Modal state
  const [showConnectionModal, setShowConnectionModal] = useState(false);
  const [editingConnectionId, setEditingConnectionId] = useState<string | null>(null);
  const [pendingConnection, setPendingConnection] = useState<{ fromId: string; toId: string } | null>(null);
  const [connectionForm, setConnectionForm] = useState<{
    label: string;
    style: "solid" | "dashed" | "dotted" | "dashdot" | "longdash" | "denseDotted";
    thickness: "extraThin" | "thin" | "medium" | "thick" | "extraThick" | "ultraThick";
    arrow: "to" | "from" | "both" | "none";
    pathType: "straight" | "curved" | "orthogonal";
    color: string;
  }>({
    label: "HTTPS / REST",
    style: "dashed",
    thickness: "medium",
    arrow: "to",
    pathType: "straight",
    color: "gray"
  });

  useEffect(() => {
    if (initialJsonState) {
      try {
        const parsed = JSON.parse(initialJsonState);
        if (parsed.blocks) {
          const flatBlocks = parsed.blocks[0]?.parentId === undefined && parsed.blocks[0]?.subComponents
            ? migrateBlocks(parsed.blocks)
            : parsed.blocks;
          setBlocks(normalizeCollapsedSizes(flatBlocks));
          if (parsed.connections) setConnections(parsed.connections);
        }
      } catch (e) {
        console.error("Failed to parse initialJsonState", e);
      }
    }
  }, [initialJsonState]);

  const visibleBlocks = blocks.filter(b => !b.parentId || expandedBlocks.has(b.parentId));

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
    }, 150);
    return () => clearTimeout(timer);
  }, [blocks.length, centerDiagram]);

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
    
    if (e.target === canvasRef.current || (e.target as HTMLElement).tagName === "svg") {
      setSelectedBlockId(null);
      setSelectedConnectionId(null);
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
          const newW = Math.max(60, resizeStart.w + (coords.x - resizeStart.mx));
          const newH = Math.max(36, resizeStart.h + (coords.y - resizeStart.my));
          return { ...b, width: newW, height: newH };
        }
        return b;
      }));
    }
  };

  const getEnclosingExpandedBlock = (rect: {x: number, y: number, w: number, h: number}) => {
    let bestParent: string | undefined = undefined;
    
    const isInside = (child: {x: number, y: number, w: number, h: number}, parent: C4Block) => {
      return child.x >= parent.x && child.y >= parent.y && 
             (child.x + child.w) <= (parent.x + parent.width) && 
             (child.y + child.h) <= (parent.y + parent.height);
    };

    const expandedList = blocks.filter(b => expandedBlocks.has(b.id))
      .sort((a, b) => (a.width * a.height) - (b.width * b.height));

    for (const b of expandedList) {
      if (isInside(rect, b)) {
        bestParent = b.id;
        break;
      }
    }
    return bestParent;
  };

  const handleCanvasMouseUp = () => {
    if (isDrawingRect && previewRect) {
      if (previewRect.w >= 15 && previewRect.h >= 15) {
        const parentId = getEnclosingExpandedBlock(previewRect);

        let newType = "system";
        let color = "indigo";
        if (parentId) {
           const parentBlock = blocks.find(b => b.id === parentId);
           if (parentBlock) {
             if (parentBlock.type === "system") { newType = "container"; color = "sky"; }
             else if (parentBlock.type === "container") { newType = "component"; color = "emerald"; }
             else if (parentBlock.type === "component") { newType = "class"; color = "slate"; }
             else { newType = "class"; color = "slate"; }
           }
        }

        // Layer 1 blocks (no parent) start collapsed at a readable card size.
        // Respect the drawn ("proposed") size but never shrink below a floor that
        // fits the title, +N badge and 2-line description without clipping text.
        const isL1 = !parentId;
        const blockWidth = isL1 ? Math.max(previewRect.w, L1_MIN_W) : previewRect.w;
        const blockHeight = isL1 ? Math.max(previewRect.h, L1_MIN_H) : previewRect.h;

        setBlockForm({
          id: `b_${Date.now()}`,
          parentId,
          name: "",
          description: "",
          type: newType,
          color,
          x: previewRect.x,
          y: previewRect.y,
          width: blockWidth,
          height: blockHeight,
          collapsedWidth: blockWidth,
          collapsedHeight: blockHeight,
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
      setSelectedConnectionId(null);
      setShowInspector(true);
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
          setEditingConnectionId(null);
          setPendingConnection({ fromId: connectingFromId, toId: block.id });
          setConnectionForm({
            label: "HTTPS / REST",
            style: "dashed",
            thickness: "medium",
            arrow: "to",
            pathType: "straight",
            color: "gray"
          });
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

  const toggleExpand = (blockId: string) => {
    const isCurrentlyExpanded = expandedBlocks.has(blockId);

    setBlocks(prev => {
      let blocks = prev.map(b => ({ ...b }));

      const getAllDesc = (pId: string): string[] => {
        const ch = blocks.filter(b => b.parentId === pId).map(b => b.id);
        return [...ch, ...ch.flatMap(cId => getAllDesc(cId))];
      };

      const block = blocks.find(b => b.id === blockId);
      if (!block) return prev;

      const collapsedW = !block.parentId
        ? Math.max(block.collapsedWidth ?? L1_MIN_W, L1_MIN_W)
        : (block.collapsedWidth ?? 160);
      const collapsedH = !block.parentId
        ? Math.max(block.collapsedHeight ?? L1_MIN_H, L1_MIN_H)
        : (block.collapsedHeight ?? 56);
      const refCx = block.x + collapsedW / 2;
      const refCy = block.y + collapsedH / 2;

      if (!isCurrentlyExpanded) {
        // ── EXPANDING ──
        const PADDING = 20, HEADER = 42, GAP = 16;
        const children = blocks.filter(b => b.parentId === blockId);
        let newW = block.width, newH = block.height;
        let offX = 0, offY = 0;

        if (children.length > 0) {
          const minCX = Math.min(...children.map(c => c.x));
          const minCY = Math.min(...children.map(c => c.y));
          const maxCX = Math.max(...children.map(c => c.x + c.width));
          const maxCY = Math.max(...children.map(c => c.y + c.height));
          offX = minCX < block.x + PADDING ? block.x + PADDING - minCX : 0;
          offY = minCY < block.y + HEADER ? block.y + HEADER - minCY : 0;
          newW = Math.max(collapsedW, maxCX + offX - block.x + PADDING);
          newH = Math.max(collapsedH, maxCY + offY - block.y + PADDING);
        } else {
          newW = Math.max(collapsedW, 360);
          newH = Math.max(collapsedH, 220);
        }

        const expRight = block.x + newW;
        const expBottom = block.y + newH;
        const allDesc = new Set(getAllDesc(blockId));

        // 1. Resize block; move children inside if needed
        blocks = blocks.map(b => {
          if (b.id === blockId) return { ...b, width: newW, height: newH };
          if (allDesc.has(b.id) && (offX > 0 || offY > 0)) return { ...b, x: b.x + offX, y: b.y + offY };
          return b;
        });

        // 2. Push siblings enough to guarantee no overlap with the expanded block
        const snapshot = new Map<string, { x: number; y: number }>();
        blocks = blocks.map(b => {
          if (b.id === blockId || b.parentId !== block.parentId || allDesc.has(b.id)) return b;
          const cx = b.x + b.width / 2;
          const cy = b.y + b.height / 2;
          const dx = cx > refCx ? Math.max(0, expRight + GAP - b.x) : 0;
          const dy = cy > refCy ? Math.max(0, expBottom + GAP - b.y) : 0;
          if (dx === 0 && dy === 0) return b;
          snapshot.set(b.id, { x: b.x, y: b.y });
          return { ...b, x: b.x + dx, y: b.y + dy };
        });
        expansionSnapshotsRef.current.set(blockId, snapshot);

        // 3. Propagate up: grow parent if children no longer fit
        if (block.parentId) {
          const parent = blocks.find(b => b.id === block.parentId);
          if (parent) {
            const parChildren = blocks.filter(b => b.parentId === block.parentId);
            const maxCX = Math.max(...parChildren.map(c => c.x + c.width));
            const maxCY = Math.max(...parChildren.map(c => c.y + c.height));
            const newPW = Math.max(parent.width, maxCX - parent.x + PADDING);
            const newPH = Math.max(parent.height, maxCY - parent.y + PADDING);
            if (newPW > parent.width || newPH > parent.height) {
              const pExpRight = parent.x + newPW;
              const pExpBottom = parent.y + newPH;
              const pCW = !parent.parentId
                ? Math.max(parent.collapsedWidth ?? L1_MIN_W, L1_MIN_W)
                : (parent.collapsedWidth ?? 160);
              const pCH = !parent.parentId
                ? Math.max(parent.collapsedHeight ?? L1_MIN_H, L1_MIN_H)
                : (parent.collapsedHeight ?? 56);
              const pRefCx = parent.x + pCW / 2;
              const pRefCy = parent.y + pCH / 2;
              const pSnap = expansionSnapshotsRef.current.get(parent.id) ?? new Map<string, { x: number; y: number }>();
              blocks = blocks.map(b => {
                if (b.id === parent.id) return { ...b, width: newPW, height: newPH };
                if (b.parentId !== parent.parentId || b.id === parent.id) return b;
                const cx = b.x + b.width / 2;
                const cy = b.y + b.height / 2;
                const dx = cx > pRefCx ? Math.max(0, pExpRight + GAP - b.x) : 0;
                const dy = cy > pRefCy ? Math.max(0, pExpBottom + GAP - b.y) : 0;
                if (dx === 0 && dy === 0) return b;
                if (!pSnap.has(b.id)) pSnap.set(b.id, { x: b.x, y: b.y });
                return { ...b, x: b.x + dx, y: b.y + dy };
              });
              if (pSnap.size > 0) expansionSnapshotsRef.current.set(parent.id, pSnap);
            }
          }
        }

      } else {
        // ── COLLAPSING ──
        // 1. Restore pushed siblings from snapshot (exact reversal)
        const snapshot = expansionSnapshotsRef.current.get(blockId);
        blocks = blocks.map(b => {
          if (b.id === blockId) return { ...b, width: collapsedW, height: collapsedH };
          const saved = snapshot?.get(b.id);
          return saved ? { ...b, x: saved.x, y: saved.y } : b;
        });
        if (snapshot) expansionSnapshotsRef.current.delete(blockId);

        // 2. Propagate up: refit parent to its now-smaller children
        if (block.parentId) {
          const parent = blocks.find(b => b.id === block.parentId);
          if (parent) {
            const pCW = !parent.parentId
              ? Math.max(parent.collapsedWidth ?? L1_MIN_W, L1_MIN_W)
              : (parent.collapsedWidth ?? 160);
            const pCH = !parent.parentId
              ? Math.max(parent.collapsedHeight ?? L1_MIN_H, L1_MIN_H)
              : (parent.collapsedHeight ?? 56);
            const PADDING = 20;
            const parChildren = blocks.filter(b => b.parentId === block.parentId);
            if (parChildren.length > 0) {
              const maxCX = Math.max(...parChildren.map(c => c.x + c.width));
              const maxCY = Math.max(...parChildren.map(c => c.y + c.height));
              const newPW = Math.max(pCW, maxCX - parent.x + PADDING);
              const newPH = Math.max(pCH, maxCY - parent.y + PADDING);
              if (newPW < parent.width || newPH < parent.height) {
                blocks = blocks.map(b => b.id === parent.id ? { ...b, width: newPW, height: newPH } : b);
                const pSnap = expansionSnapshotsRef.current.get(parent.id);
                if (pSnap) {
                  blocks = blocks.map(b => { const s = pSnap.get(b.id); return s ? { ...b, x: s.x, y: s.y } : b; });
                  expansionSnapshotsRef.current.delete(parent.id);
                }
              }
            }
          }
        }
      }

      return blocks;
    });

    setExpandedBlocks(prev => {
      const next = new Set(prev);
      if (next.has(blockId)) next.delete(blockId);
      else next.add(blockId);
      return next;
    });
  };

  const handleAddChild = (e: React.MouseEvent, parentId: string) => {
    e.stopPropagation();
    const parentBlock = blocks.find(b => b.id === parentId);
    if (!parentBlock) return;
    
    setExpandedBlocks(prev => {
      const next = new Set(prev);
      next.add(parentId);
      return next;
    });
    
    let newType = "system";
    let color = "sky";
    if (parentBlock.type === "system") { newType = "container"; color = "sky"; }
    else if (parentBlock.type === "container") { newType = "component"; color = "emerald"; }
    else if (parentBlock.type === "component") { newType = "class"; color = "slate"; }
    else { newType = "class"; color = "slate"; }

    const childCount = blocks.filter(b => b.parentId === parentId).length;
    
    setBlockForm({
      id: `b_${Date.now()}`,
      parentId,
      name: `Novo Bloco`,
      description: "",
      type: newType,
      color,
      x: parentBlock.x + 16 + ((childCount % 3) * 150),
      y: parentBlock.y + 36 + (Math.floor(childCount / 3) * 80),
      width: 140,
      height: 70,
      technology: ""
    });
    setShowBlockModal(true);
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

  const openEditConnection = (conn: C4Connection) => {
    setEditingConnectionId(conn.id);
    setSelectedConnectionId(conn.id);
    setSelectedBlockId(null);
    setPendingConnection({ fromId: conn.fromId, toId: conn.toId });
    setConnectionForm({
      label: conn.label || "",
      style: conn.style || "solid",
      thickness: conn.thickness || "medium",
      arrow: conn.arrow || "to",
      pathType: conn.pathType || "straight",
      color: conn.color || "indigo"
    });
    setShowConnectionModal(true);
  };

  const saveConnection = () => {
    if (editingConnectionId) {
      setConnections(prev => prev.map(c => {
        if (c.id === editingConnectionId) {
          return {
            ...c,
            label: connectionForm.label,
            style: connectionForm.style,
            thickness: connectionForm.thickness,
            arrow: connectionForm.arrow,
            pathType: connectionForm.pathType,
            color: connectionForm.color
          };
        }
        return c;
      }));
    } else if (pendingConnection) {
      const newConn: C4Connection = {
        id: `c_${Date.now()}`,
        fromId: pendingConnection.fromId,
        toId: pendingConnection.toId,
        label: connectionForm.label,
        style: connectionForm.style,
        thickness: connectionForm.thickness,
        arrow: connectionForm.arrow,
        pathType: connectionForm.pathType,
        color: connectionForm.color
      };
      setConnections(prev => [...prev, newConn]);
    }
    setShowConnectionModal(false);
    setEditingConnectionId(null);
    setPendingConnection(null);
    setActiveTool("select");
  };

  const deleteConnection = () => {
    if (editingConnectionId) {
      setConnections(prev => prev.filter(c => c.id !== editingConnectionId));
      setShowConnectionModal(false);
      setEditingConnectionId(null);
      setPendingConnection(null);
      if (selectedConnectionId === editingConnectionId) setSelectedConnectionId(null);
    }
  };

  const updateSelectedConnectionDirectly = (updates: Partial<C4Connection>) => {
    if (!selectedConnectionId) return;
    setConnections(prev => prev.map(c => c.id === selectedConnectionId ? { ...c, ...updates } : c));
  };

  const updateSelectedBlockDirectly = (updates: Partial<C4Block>) => {
    if (!selectedBlockId) return;
    setBlocks(prev => prev.map(b => b.id === selectedBlockId ? { ...b, ...updates } : b));
  };

  const exportState = () => {
    const jsonState = JSON.stringify({ blocks, connections });
    let mermaid = "graph TD\n";
    blocks.forEach(b => {
       mermaid += `  ${b.id}["${b.name}"]\n`;
    });
    connections.forEach(c => {
       mermaid += `  ${c.fromId} -->|${c.label || ""}| ${c.toId}\n`;
    });
    
    onSaveDiagram(mermaid, jsonState);
    onClose();
  };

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

  const activeSelectedConn = connections.find(c => c.id === selectedConnectionId);
  const activeSelectedBlock = blocks.find(b => b.id === selectedBlockId);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 animate-fade-in">
      <div className="bg-white w-full h-full max-w-[1600px] max-h-[92vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
        
        {/* Toolbar */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 z-30">
          <div className="flex items-center gap-3">
            <h3 className="text-xs sm:text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Layers3 size={16} className="text-indigo-600 shrink-0" />
              <span>Construtor C4</span>
            </h3>
            <div className="h-4 w-px bg-slate-300 hidden sm:block mx-1" />
            
            {/* Tools */}
            <div className="flex bg-white rounded-xl shadow-xs border border-slate-200 p-0.5 overflow-hidden">
              <button 
                onClick={() => setActiveTool("select")} 
                className={cn(
                  "px-3 py-1.5 flex items-center gap-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer", 
                  activeTool === "select" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600 hover:bg-slate-100"
                )}
                title="Mover, Selecionar e Ajustar Estilos"
              >
                <MousePointer2 size={14} /> <span className="hidden md:inline">Selecionar</span>
              </button>
              <button 
                onClick={() => setActiveTool("rectangle")} 
                className={cn(
                  "px-3 py-1.5 flex items-center gap-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer", 
                  activeTool === "rectangle" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600 hover:bg-slate-100"
                )}
                title="Clique e arraste no canvas para desenhar um bloco"
              >
                <Square size={14} /> <span className="hidden md:inline">Desenhar Bloco</span>
              </button>
              <button 
                onClick={() => setActiveTool("brush")} 
                className={cn(
                  "px-3 py-1.5 flex items-center gap-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer", 
                  activeTool === "brush" ? "bg-amber-600 text-white shadow-xs" : "text-slate-600 hover:bg-slate-100"
                )}
                title="Clique em dois blocos para criar uma linha de conexão"
              >
                <PenTool size={14} /> <span className="hidden md:inline">Conectar</span>
              </button>
              <button 
                onClick={() => setActiveTool("eraser")} 
                className={cn(
                  "px-3 py-1.5 flex items-center gap-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer", 
                  activeTool === "eraser" ? "bg-rose-600 text-white shadow-xs" : "text-slate-600 hover:bg-slate-100"
                )}
                title="Clique em blocos ou linhas para apagar"
              >
                <Trash2 size={14} /> <span className="hidden md:inline">Apagar</span>
              </button>
            </div>

            <button 
              onClick={centerDiagram} 
              className="p-1.5 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold px-2.5 flex items-center gap-1.5 border border-slate-200 bg-white shadow-xs cursor-pointer" 
              title="Centralizar visualização"
            >
              <Crosshair size={14} className="text-indigo-600" />
              <span className="hidden sm:inline">Centralizar</span>
            </button>

            <button 
              onClick={() => setShowInspector(prev => !prev)} 
              className={cn(
                "p-1.5 rounded-xl text-xs font-extrabold px-3 flex items-center gap-1.5 border shadow-xs transition-all cursor-pointer",
                showInspector ? "bg-indigo-50 border-indigo-200 text-indigo-700" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              )}
              title="Mostrar / Ocultar Painel de Formatação de Arestas e Cores"
            >
              <Palette size={14} className="text-indigo-600" />
              <span className="hidden sm:inline">Estilos & Arestas</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-xl shadow-xs">
              <button onClick={() => setZoom(z => Math.min(z + 0.15, 2))} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg cursor-pointer"><ZoomIn size={14} /></button>
              <button onClick={() => setZoom(z => Math.max(z - 0.15, 0.5))} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg cursor-pointer"><ZoomOut size={14} /></button>
              <span className="text-[10px] font-mono font-bold text-indigo-600 px-2">{Math.round(zoom * 100)}%</span>
            </div>
            
            <button 
              onClick={onClose} 
              className="px-3.5 py-2 rounded-xl text-slate-600 hover:bg-slate-200/80 text-xs font-bold transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button 
              onClick={exportState} 
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black transition-all shadow-md hover:shadow-indigo-500/20 flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Save size={15} />
              <span>Salvar Visão</span>
            </button>
          </div>
        </div>

        {/* Main Body with Canvas and Inspector */}
        <div className="flex-1 flex overflow-hidden relative">
          
          {/* Canvas Viewport */}
          <div 
            ref={scrollContainerRef}
            className={cn(
              "flex-1 relative bg-white overflow-auto select-none",
              activeTool === "rectangle" ? "cursor-crosshair" : activeTool === "brush" ? "cursor-cell" : activeTool === "eraser" ? "cursor-pointer" : "cursor-default"
            )}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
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
                      <marker id={`arrow-end-builder-${key}`} markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto">
                        <polygon points="0 0, 10 4, 0 8" fill={item.hex} />
                      </marker>
                      <marker id={`arrow-start-builder-${key}`} markerWidth="10" markerHeight="8" refX="1" refY="4" orient="auto-start-reverse">
                        <polygon points="0 0, 10 4, 0 8" fill={item.hex} />
                      </marker>
                    </React.Fragment>
                  ))}
                </defs>
                {connections.map((conn) => {
                  const fromBlock = blocks.find((b) => b.id === conn.fromId);
                  const toBlock = blocks.find((b) => b.id === conn.toId);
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
                  const markerEnd = (arrowMode === "to" || arrowMode === "both") ? `url(#arrow-end-builder-${colorKey})` : undefined;
                  const markerStart = (arrowMode === "from" || arrowMode === "both") ? `url(#arrow-start-builder-${colorKey})` : undefined;

                  const isSelectedConn = selectedConnectionId === conn.id;

                  return (
                    <g 
                      key={conn.id} 
                      className="pointer-events-auto cursor-pointer group/line" 
                      onClick={(e) => {
                        e.stopPropagation();
                        if (activeTool === "eraser") {
                          setConnections(prev => prev.filter(c => c.id !== conn.id)); 
                        } else {
                          setSelectedConnectionId(conn.id);
                          setSelectedBlockId(null);
                          setShowInspector(true);
                        }
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        openEditConnection(conn);
                      }}
                    >
                      {/* Invisible wider hit area line for easy clicking */}
                      <path
                        d={pathD}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={Math.max(16, thicknessObj.width * 2)}
                      />

                      {/* Main connection line */}
                      <path
                        d={pathD}
                        fill="none"
                        stroke={colorObj.hex} 
                        strokeWidth={thicknessObj.width} 
                        strokeDasharray={styleObj.dasharray}
                        markerEnd={markerEnd}
                        markerStart={markerStart}
                        className={cn(
                          "transition-all group-hover/line:opacity-100",
                          isSelectedConn ? "stroke-indigo-600 drop-shadow-md ring-2 ring-indigo-400" : ""
                        )}
                      />

                      {/* Label badge at midpoint */}
                      <g transform={`translate(${midX}, ${midY})`}>
                        <rect 
                          x="-54" y="-12" width="108" height="24" rx="4" 
                          fill={isSelectedConn ? "#4f46e5" : "#475569"} 
                          stroke="none" 
                          className="shadow-sm transition-colors" 
                        />
                        <text x="0" y="3" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="500" className="font-sans select-none pointer-events-none">
                          {conn.label || "Integração"}
                        </text>
                      </g>
                    </g>
                  );
                })}
              </svg>

              {/* Blocks */}
              {sortedVisibleBlocks.map(block => {
                const style = BLOCK_COLOR_MAP[block.color] || BLOCK_COLOR_MAP.indigo;
                const isSelected = selectedBlockId === block.id;
                const isConnecting = connectingFromId === block.id;
                const isExpanded = expandedBlocks.has(block.id);
                
                const childCount = blocks.filter(b => b.parentId === block.id).length;

                return (
                  <div
                    key={block.id}
                    onMouseDown={(e) => handleBlockMouseDown(e, block)}
                    onDoubleClick={(e) => { e.stopPropagation(); toggleExpand(block.id); }}
                    className={cn(
                      "absolute p-2.5 shadow-sm transition-all flex flex-col justify-between select-none group",
                      isExpanded ? "shadow-inner z-0" : cn(style.headerBg, "z-20"),
                      isSelected ? "ring-2 ring-indigo-500 shadow-md scale-[1.01]" : "",
                      isConnecting ? "ring-2 ring-amber-400 animate-pulse" : "",
                      activeTool === "select" ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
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

                        {/* Controls */}
                        <div className={cn(
                          "flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity rounded-md p-0.5 border pointer-events-auto shrink-0",
                          isExpanded ? "bg-white/90 border-slate-200 shadow-xs" : "bg-black/30 border-white/20 text-white"
                        )}>
                           <button
                             onClick={(e) => handleAddChild(e, block.id)}
                             className={cn("p-0.5 rounded flex items-center text-[10px]", isExpanded ? "text-slate-600 hover:text-indigo-600 hover:bg-indigo-50" : "text-white/80 hover:text-white hover:bg-white/20")}
                             title="Adicionar sub-bloco"
                           >
                             <Plus size={11} />
                           </button>
                           <button
                             onClick={(e) => { e.stopPropagation(); toggleExpand(block.id); }}
                             className={cn("p-0.5 rounded", isExpanded ? "text-slate-500 hover:text-indigo-600 hover:bg-slate-100" : "text-white/80 hover:text-white hover:bg-white/20")}
                             title={isExpanded ? "Colapsar" : "Explodir"}
                           >
                             {isExpanded ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
                           </button>
                           <button
                             onClick={(e) => { e.stopPropagation(); setBlockForm(block); setShowBlockModal(true); }}
                             className={cn("p-0.5 rounded", isExpanded ? "text-slate-500 hover:text-indigo-600 hover:bg-slate-100" : "text-white/80 hover:text-white hover:bg-white/20")}
                             title="Editar Detalhes"
                           >
                             <Settings size={11} />
                           </button>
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

                    {/* Resize Handle */}
                    <div 
                      onMouseDown={(e) => handleResizeMouseDown(e, block)}
                      className="absolute bottom-0 right-0 w-3.5 h-3.5 cursor-nwse-resize opacity-0 group-hover:opacity-100 transition-opacity"
                      style={{ background: 'linear-gradient(135deg, transparent 50%, rgba(0,0,0,0.2) 50%)' }}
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

          {/* Persistent Inspector Panel for Edges & Blocks */}
          {showInspector && (
            <div className="w-80 bg-slate-50 border-l border-slate-200 flex flex-col shrink-0 overflow-y-auto p-4 z-20 shadow-lg">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
                <div className="flex items-center gap-2">
                  <Sliders size={16} className="text-indigo-600" />
                  <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                    Formatação & Arestas
                  </h4>
                </div>
                <button 
                  onClick={() => setShowInspector(false)}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                  title="Fechar Painel"
                >
                  <X size={16} />
                </button>
              </div>

              {activeSelectedConn ? (
                /* Connection Formatting Inspector */
                <div className="space-y-4 animate-fade-in">
                  <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-3 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-black uppercase text-indigo-700 tracking-wider">Aresta Selecionada</span>
                      <p className="text-xs font-bold text-slate-800 truncate max-w-[180px]">{activeSelectedConn.label || "Integração"}</p>
                    </div>
                    <button
                      onClick={() => openEditConnection(activeSelectedConn)}
                      className="p-1.5 bg-white border border-indigo-200 rounded-lg text-indigo-600 hover:bg-indigo-100 text-xs font-bold"
                      title="Editar em Modal Detalhado"
                    >
                      <Settings size={14} />
                    </button>
                  </div>

                  {/* Label Input */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1">Rótulo / Texto</label>
                    <input 
                      type="text" 
                      value={activeSelectedConn.label || ""} 
                      onChange={e => updateSelectedConnectionDirectly({ label: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  {/* Line Style Selector */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1.5">Estilo da Linha (Aresta)</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {Object.entries(EDGE_STYLE_MAP).map(([sKey, sObj]) => {
                        const isSelected = (activeSelectedConn.style || "solid") === sKey;
                        return (
                          <button
                            key={sKey}
                            onClick={() => updateSelectedConnectionDirectly({ style: sKey as any })}
                            className={cn(
                              "px-2.5 py-1.5 rounded-lg border text-[10px] font-extrabold flex items-center justify-between transition-all cursor-pointer",
                              isSelected ? "bg-indigo-600 text-white border-indigo-600 shadow-xs" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            <span>{sObj.label.split(" ")[0]}</span>
                            <span className="font-mono text-[9px] opacity-80">{sObj.previewPattern}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Thickness Selector */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1.5">Espessura do Traçado</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {Object.entries(EDGE_THICKNESS_MAP).map(([tKey, tObj]) => {
                        const isSelected = (activeSelectedConn.thickness || "medium") === tKey;
                        return (
                          <button
                            key={tKey}
                            onClick={() => updateSelectedConnectionDirectly({ thickness: tKey as any })}
                            className={cn(
                              "py-1.5 px-2 rounded-lg border text-[10px] font-extrabold text-center transition-all cursor-pointer flex flex-col items-center gap-0.5",
                              isSelected ? "bg-indigo-600 text-white border-indigo-600 shadow-xs" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            <span>{tObj.label}</span>
                            <span className="text-[9px] opacity-75">{tObj.px}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Arrow Direction Selector */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1.5">Pontas de Seta</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {Object.entries(EDGE_ARROW_MAP).map(([aKey, aObj]) => {
                        const isSelected = (activeSelectedConn.arrow || "to") === aKey;
                        return (
                          <button
                            key={aKey}
                            onClick={() => updateSelectedConnectionDirectly({ arrow: aKey as any })}
                            className={cn(
                              "px-2.5 py-1.5 rounded-lg border text-[10px] font-extrabold flex items-center justify-between transition-all cursor-pointer",
                              isSelected ? "bg-indigo-600 text-white border-indigo-600 shadow-xs" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            <span>{aObj.label}</span>
                            <span className="font-mono text-xs">{aObj.symbol}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Path Shape Selector */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1.5">Formato Curvatura / Ângulo</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {Object.entries(EDGE_PATH_MAP).map(([pKey, pObj]) => {
                        const isSelected = (activeSelectedConn.pathType || "straight") === pKey;
                        return (
                          <button
                            key={pKey}
                            onClick={() => updateSelectedConnectionDirectly({ pathType: pKey as any })}
                            className={cn(
                              "py-1.5 px-2 rounded-lg border text-[10px] font-extrabold text-center transition-all cursor-pointer",
                              isSelected ? "bg-indigo-600 text-white border-indigo-600 shadow-xs" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            <span>{pObj.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Color Palette Choice */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1.5">Cor da Aresta ({Object.keys(EDGE_COLOR_MAP).length} Cores)</label>
                    <div className="grid grid-cols-6 gap-1.5">
                      {Object.entries(EDGE_COLOR_MAP).map(([cKey, cObj]) => {
                        const isSelected = (activeSelectedConn.color || "indigo") === cKey;
                        return (
                          <button
                            key={cKey}
                            onClick={() => updateSelectedConnectionDirectly({ color: cKey })}
                            className={cn(
                              "h-7 rounded-lg border flex items-center justify-center transition-all cursor-pointer relative",
                              isSelected ? "border-slate-900 ring-2 ring-indigo-500 scale-105" : "border-transparent opacity-85 hover:opacity-100"
                            )}
                            style={{ backgroundColor: cObj.hex }}
                            title={cObj.name}
                          >
                            {isSelected && <Check size={12} className="text-white drop-shadow-sm" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setConnections(prev => prev.filter(c => c.id !== activeSelectedConn.id));
                      setSelectedConnectionId(null);
                    }}
                    className="w-full py-2 rounded-xl text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Trash2 size={14} />
                    <span>Excluir Aresta</span>
                  </button>
                </div>
              ) : activeSelectedBlock ? (
                /* Block Formatting Inspector */
                <div className="space-y-4 animate-fade-in">
                  <div className="bg-slate-100 border border-slate-200 rounded-xl p-3 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Bloco Selecionado</span>
                      <p className="text-xs font-bold text-slate-800 truncate max-w-[180px]">{activeSelectedBlock.name}</p>
                    </div>
                    <button
                      onClick={() => { setBlockForm(activeSelectedBlock); setShowBlockModal(true); }}
                      className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-100 text-xs font-bold"
                    >
                      <Settings size={14} />
                    </button>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1">Nome do Bloco</label>
                    <input 
                      type="text" 
                      value={activeSelectedBlock.name} 
                      onChange={e => updateSelectedBlockDirectly({ name: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1">Tecnologia</label>
                    <input 
                      type="text" 
                      value={activeSelectedBlock.technology || ""} 
                      onChange={e => updateSelectedBlockDirectly({ technology: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500"
                      placeholder="Ex: Node.js, Spring Boot"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1">Tags (separadas por vírgula)</label>
                    <input 
                      type="text" 
                      value={activeSelectedBlock.tags?.join(", ") || ""} 
                      onChange={e => {
                        const val = e.target.value;
                        const tags = val.split(",").map(t => t.trim()).filter(t => t.length > 0);
                        updateSelectedBlockDirectly({ tags: val === "" ? [] : tags });
                      }}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500"
                      placeholder="Ex: API, Backend, Core"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1.5">Ícone do Bloco</label>
                    <div className="grid grid-cols-6 gap-1.5 max-h-32 overflow-y-auto p-1 bg-white border border-slate-200 rounded-lg">
                      <button
                        onClick={() => updateSelectedBlockDirectly({ icon: undefined })}
                        className={cn(
                          "h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer border",
                          !activeSelectedBlock.icon ? "bg-indigo-100 border-indigo-400 text-indigo-700" : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
                        )}
                        title="Sem Ícone"
                      >
                        <X size={14} />
                      </button>
                      {Object.keys(BLOCK_ICONS_MAP).map((iKey) => {
                        const IconComponent = BLOCK_ICONS_MAP[iKey];
                        const isSelected = activeSelectedBlock.icon === iKey;
                        return (
                          <button
                            key={iKey}
                            onClick={() => updateSelectedBlockDirectly({ icon: iKey })}
                            className={cn(
                              "h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer border",
                              isSelected ? "bg-indigo-100 border-indigo-400 text-indigo-700" : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
                            )}
                            title={iKey}
                          >
                            <IconComponent size={14} />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1.5">Arredondamento da Borda</label>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(BLOCK_BORDER_RADIUS_MAP).map(([rKey, rObj]) => {
                        const isSelected = (activeSelectedBlock.borderRadius || "md") === rKey;
                        return (
                          <button
                            key={rKey}
                            onClick={() => updateSelectedBlockDirectly({ borderRadius: rKey })}
                            className={cn(
                              "px-2 py-1 rounded-md border text-[10px] font-bold transition-all",
                              isSelected ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            {rObj.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1.5">Estilo da Borda</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {Object.entries(BLOCK_BORDER_STYLE_MAP).map(([sKey, sObj]) => {
                        const isSelected = (activeSelectedBlock.borderStyle || "solid") === sKey;
                        return (
                          <button
                            key={sKey}
                            onClick={() => updateSelectedBlockDirectly({ borderStyle: sKey })}
                            className={cn(
                              "py-1.5 rounded-md border text-[10px] font-bold text-center transition-all",
                              isSelected ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            {sObj.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1.5">Espessura da Borda</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {Object.entries(BLOCK_BORDER_THICKNESS_MAP).map(([tKey, tObj]) => {
                        const isSelected = (activeSelectedBlock.borderThickness || "medium") === tKey;
                        return (
                          <button
                            key={tKey}
                            onClick={() => updateSelectedBlockDirectly({ borderThickness: tKey })}
                            className={cn(
                              "py-1.5 rounded-md border text-[10px] font-bold text-center transition-all",
                              isSelected ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            {tObj.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-600 uppercase mb-1.5">Cor do Bloco ({Object.keys(BLOCK_COLOR_MAP).length} Cores)</label>
                    <div className="grid grid-cols-6 gap-1.5">
                      {Object.entries(BLOCK_COLOR_MAP).map(([bKey, bObj]) => {
                        const isSelected = activeSelectedBlock.color === bKey;
                        return (
                          <button
                            key={bKey}
                            onClick={() => updateSelectedBlockDirectly({ color: bKey })}
                            className={cn(
                              "h-7 rounded-lg border flex items-center justify-center transition-all cursor-pointer relative",
                              bObj.headerBg,
                              isSelected ? "border-slate-900 ring-2 ring-indigo-500 scale-105" : "border-transparent opacity-85 hover:opacity-100"
                            )}
                            title={bObj.label}
                          >
                            {isSelected && <Check size={12} className="text-white drop-shadow-sm" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    onClick={() => handleDeleteBlock(activeSelectedBlock.id)}
                    className="w-full py-2 rounded-xl text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Trash2 size={14} />
                    <span>Excluir Bloco</span>
                  </button>

                  <div className="mt-6 p-3 bg-indigo-50/50 border border-indigo-100 rounded-xl">
                    <p className="text-[10px] text-indigo-800 leading-relaxed font-medium">
                      <strong className="block text-[11px] mb-1">Dica: Configurar Arestas</strong>
                      Para estilizar as conexões (linhas, setas e texto), <strong>clique diretamente na linha</strong> no diagrama, ou use a ferramenta <strong>Conectar</strong> para criar uma nova.
                    </p>
                  </div>
                </div>
              ) : (
                /* Empty Inspector State */
                <div className="py-8 px-2 text-center text-slate-500 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto border border-indigo-100">
                    <PenTool size={22} />
                  </div>
                  <h5 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                    Estilos de Arestas & Cores
                  </h5>
                  <p className="text-[11px] text-slate-500 leading-relaxed font-medium">
                    Clique em qualquer <strong>linha de conexão</strong> ou <strong>bloco</strong> no desenho para ajustar estilo (pontilhado, traço-ponto), espessura (fina, grossa), setas e paleta de cores.
                  </p>
                  <div className="pt-2 border-t border-slate-200/80 text-left space-y-2 text-[10px] text-slate-600">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-indigo-500" />
                      <span><strong>Arestas:</strong> 6 Estilos + 6 Espessuras + 17 Cores</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span><strong>Setas:</strong> Direta, Inversa, Bidirecional, Sem Seta</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      <span><strong>Formato:</strong> Reta, Curvada ou Ortogonal 90°</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      
      {/* Block Edit Modal */}
      {showBlockModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="font-black text-slate-800 uppercase tracking-wider text-xs sm:text-sm flex items-center gap-2">
                <Square size={16} className="text-indigo-600" />
                <span>Detalhes do Bloco</span>
              </h3>
              <button onClick={() => setShowBlockModal(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-200/60"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">Nome do Componente / Sistema</label>
                <input 
                  autoFocus 
                  type="text" 
                  value={blockForm.name || ""} 
                  onChange={e => setBlockForm({...blockForm, name: e.target.value})} 
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500" 
                  placeholder="Ex: API Gateway, 3SCALE, Exposed" 
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">Tecnologia (Opcional)</label>
                <input 
                  type="text" 
                  value={blockForm.technology || ""} 
                  onChange={e => setBlockForm({...blockForm, technology: e.target.value})} 
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500" 
                  placeholder="Ex: Node.js, REST, Java, Kafka" 
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">Descrição</label>
                <textarea 
                  value={blockForm.description || ""} 
                  onChange={e => setBlockForm({...blockForm, description: e.target.value})} 
                  rows={2} 
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none" 
                  placeholder="O que este elemento faz?" 
                />
              </div>

              {/* Color Palette Choice */}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-2 uppercase">Cor do Bloco ({Object.keys(BLOCK_COLOR_MAP).length} Cores)</label>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {Object.entries(BLOCK_COLOR_MAP).map(([key, colorObj]) => {
                    const isSelected = (blockForm.color || "indigo") === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setBlockForm({...blockForm, color: key})}
                        className={cn(
                          "h-10 rounded-xl border-2 flex items-center justify-center transition-all cursor-pointer relative",
                          colorObj.headerBg,
                          isSelected ? "border-slate-900 ring-2 ring-indigo-500 scale-105 shadow-md z-10" : "border-transparent opacity-85 hover:opacity-100 hover:scale-100"
                        )}
                        title={colorObj.label}
                      >
                        {isSelected && <Check size={16} className="text-white drop-shadow-md" />}
                      </button>
                    );
                  })}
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

      {/* Connection / Edge Modal */}
      {showConnectionModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="font-black text-slate-800 uppercase tracking-wider text-xs sm:text-sm flex items-center gap-2">
                <Link2 size={16} className="text-indigo-600" />
                <span>{editingConnectionId ? "Editar Conexão & Aresta" : "Configurar Nova Conexão"}</span>
              </h3>
              <button onClick={() => { setShowConnectionModal(false); setEditingConnectionId(null); setPendingConnection(null); }} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"><X size={18} /></button>
            </div>
            
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Live Preview Box */}
              <div className="bg-slate-900 rounded-xl p-4 flex flex-col items-center justify-center relative overflow-hidden border border-slate-800">
                <span className="text-[9px] font-black uppercase text-indigo-400 tracking-wider mb-2">Pré-Visualização da Aresta</span>
                <div className="w-full h-12 flex items-center justify-center relative">
                  <svg className="w-full h-12">
                    <defs>
                      <marker id="preview-arrow-end" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto">
                        <polygon points="0 0, 10 4, 0 8" fill={EDGE_COLOR_MAP[connectionForm.color]?.hex || "#4f46e5"} />
                      </marker>
                      <marker id="preview-arrow-start" markerWidth="10" markerHeight="8" refX="1" refY="4" orient="auto-start-reverse">
                        <polygon points="0 0, 10 4, 0 8" fill={EDGE_COLOR_MAP[connectionForm.color]?.hex || "#4f46e5"} />
                      </marker>
                    </defs>
                    <path
                      d="M 20 24 L 380 24"
                      fill="none"
                      stroke={EDGE_COLOR_MAP[connectionForm.color]?.hex || "#4f46e5"}
                      strokeWidth={EDGE_THICKNESS_MAP[connectionForm.thickness]?.width || 2.8}
                      strokeDasharray={EDGE_STYLE_MAP[connectionForm.style]?.dasharray}
                      markerEnd={(connectionForm.arrow === "to" || connectionForm.arrow === "both") ? "url(#preview-arrow-end)" : undefined}
                      markerStart={(connectionForm.arrow === "from" || connectionForm.arrow === "both") ? "url(#preview-arrow-start)" : undefined}
                    />
                  </svg>
                  <span className="absolute bg-white px-2.5 py-0.5 rounded-md border border-slate-300 text-[10px] font-bold text-slate-900 shadow-xs">
                    {connectionForm.label || "Integração"}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">Rótulo / Descrição da Conexão</label>
                <input 
                  autoFocus 
                  type="text" 
                  value={connectionForm.label} 
                  onChange={e => setConnectionForm({...connectionForm, label: e.target.value})} 
                  onKeyDown={e => e.key === "Enter" && saveConnection()} 
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500" 
                  placeholder="Ex: REST API, gRPC, PubSub Kafka, Kafka Event" 
                />
              </div>

              {/* Line Style Options */}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">Estilo da Linha (Aresta)</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Object.entries(EDGE_STYLE_MAP).map(([styleKey, styleObj]) => {
                    const isSelected = connectionForm.style === styleKey;
                    return (
                      <button
                        key={styleKey}
                        type="button"
                        onClick={() => setConnectionForm({...connectionForm, style: styleKey as any})}
                        className={cn(
                          "py-2 px-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-0.5 transition-all cursor-pointer",
                          isSelected ? "bg-indigo-50 border-indigo-500 text-indigo-700 shadow-xs" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        )}
                      >
                        <span>{styleObj.label}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{styleObj.previewPattern}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Thickness Options */}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">Espessura da Aresta</label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {Object.entries(EDGE_THICKNESS_MAP).map(([thickKey, thickObj]) => {
                    const isSelected = connectionForm.thickness === thickKey;
                    return (
                      <button
                        key={thickKey}
                        type="button"
                        onClick={() => setConnectionForm({...connectionForm, thickness: thickKey as any})}
                        className={cn(
                          "py-2 px-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center transition-all cursor-pointer",
                          isSelected ? "bg-indigo-50 border-indigo-500 text-indigo-700 shadow-xs" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        )}
                      >
                        <span className="text-[11px]">{thickObj.label}</span>
                        <span className="text-[9px] text-slate-400 font-mono">{thickObj.px}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Arrow Directions */}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">Pontas de Seta</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {Object.entries(EDGE_ARROW_MAP).map(([arrowKey, arrowObj]) => {
                    const isSelected = connectionForm.arrow === arrowKey;
                    return (
                      <button
                        key={arrowKey}
                        type="button"
                        onClick={() => setConnectionForm({...connectionForm, arrow: arrowKey as any})}
                        className={cn(
                          "py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer",
                          isSelected ? "bg-indigo-50 border-indigo-500 text-indigo-700 shadow-xs" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        )}
                      >
                        <span>{arrowObj.label}</span>
                        <span className="text-sm font-mono">{arrowObj.symbol}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Path Shape */}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">Formato Curvatura / Traçado</label>
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(EDGE_PATH_MAP).map(([pKey, pObj]) => {
                    const isSelected = connectionForm.pathType === pKey;
                    return (
                      <button
                        key={pKey}
                        type="button"
                        onClick={() => setConnectionForm({...connectionForm, pathType: pKey as any})}
                        className={cn(
                          "py-2 px-3 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer",
                          isSelected ? "bg-indigo-50 border-indigo-500 text-indigo-700 shadow-xs" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        )}
                      >
                        <span>{pObj.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Edge Color Options */}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase">Cor da Conexão ({Object.keys(EDGE_COLOR_MAP).length} Cores)</label>
                <div className="grid grid-cols-6 sm:grid-cols-9 gap-2">
                  {Object.entries(EDGE_COLOR_MAP).map(([colorKey, colorObj]) => {
                    const isSelected = connectionForm.color === colorKey;
                    return (
                      <button
                        key={colorKey}
                        type="button"
                        onClick={() => setConnectionForm({...connectionForm, color: colorKey})}
                        className={cn(
                          "h-8 rounded-lg border-2 flex items-center justify-center transition-all cursor-pointer relative",
                          isSelected ? "border-slate-900 ring-2 ring-indigo-500 scale-105" : "border-transparent opacity-85 hover:opacity-100"
                        )}
                        style={{ backgroundColor: colorObj.hex }}
                        title={colorObj.name}
                      >
                        {isSelected && <Check size={14} className="text-white drop-shadow-sm" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
              {editingConnectionId ? (
                <button 
                  onClick={deleteConnection} 
                  className="px-3.5 py-2 rounded-xl text-rose-600 hover:bg-rose-50 border border-rose-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 size={14} />
                  <span>Excluir</span>
                </button>
              ) : <div />}

              <div className="flex items-center gap-2">
                <button 
                  onClick={() => { setShowConnectionModal(false); setEditingConnectionId(null); setPendingConnection(null); }} 
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-200 text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button 
                  onClick={saveConnection} 
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black transition-colors shadow-md cursor-pointer"
                >
                  {editingConnectionId ? "Atualizar Aresta" : "Conectar Aresta"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
