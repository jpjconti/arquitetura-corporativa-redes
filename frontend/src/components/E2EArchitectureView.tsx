/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  PenTool,
  Calendar, 
  Layers, 
  Boxes, 
  Workflow, 
  Tag, 
  ChevronRight, 
  Info, 
  Edit2, 
  Eye, 
  FileText,
  Activity,
  ShieldCheck,
  Server,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  AlertCircle,
  Plus,
} from "lucide-react";
import { LandscapeData, LandscapeSettings } from "../types";
import { MermaidViewer } from "./MermaidViewer";
import { C4DiagramBuilder } from "./C4DiagramBuilder";
import { C4DiagramRenderer } from "./C4DiagramRenderer";
import { E2EMap } from "./E2EMap";
import { MapDesigner } from "./MapDesigner";
import { cn } from "../lib/utils";

interface E2EArchitectureViewProps {
  data: LandscapeData;
  onNavigateToLandscape: () => void;
  isAuthenticated: boolean;
  onOpenSettings: () => void;
  onAddGroup?: (group: { title: string; description?: string }) => void;
  onUpdateSettings?: (settings: Partial<LandscapeSettings>) => void;
  /** abre a ficha de um sistema */
  onOpenSystem?: (toolId: string) => void;
  /** editor/admin: adicionar sistema no componente selecionado */
  onAddSystem?: (categoryId: string) => void;
  /** editor do desenho (RF-150), só administrador */
  canDesign?: boolean;
  onDesignChange?: (next: LandscapeData) => void;
  onRefresh?: () => Promise<void>;
}

export const E2EArchitectureView: React.FC<E2EArchitectureViewProps> = ({
  data,
  onNavigateToLandscape,
  isAuthenticated,
  onOpenSettings,
  onAddGroup,
  onUpdateSettings,
  onOpenSystem,
  onAddSystem,
  canDesign,
  onDesignChange,
  onRefresh,
}) => {
  const [selectedComponent, setSelectedComponent] = React.useState<string | null>(null);
  const selectedCat = data.categories.find((c) => c.id === selectedComponent);
  const { projectName, projectDescription, version, lastUpdated, themeColor, e2eMermaid, e2eDiagramJson, e2eImageUrl, internalStatus } = data.settings;
  const [imageError, setImageError] = React.useState(false);
  const [isC4BuilderOpen, setIsC4BuilderOpen] = React.useState(false);
  const [showLegacy, setShowLegacy] = React.useState(false);
  const [designing, setDesigning] = React.useState(false);
  
  const parsedDiagram = React.useMemo(() => {
    if (e2eDiagramJson) {
      try {
        const obj = JSON.parse(e2eDiagramJson);
        if (obj.blocks && Array.isArray(obj.blocks)) {
          return obj;
        }
      } catch (e) {
        console.error("Error parsing e2eDiagramJson", e);
      }
    }
    return null;
  }, [e2eDiagramJson]);
  
  const hasValidImage = !!e2eImageUrl && 
    e2eImageUrl.trim() !== "" && 
    e2eImageUrl !== "undefined" && 
    e2eImageUrl !== "null" && 
    (e2eImageUrl.startsWith("http://") || e2eImageUrl.startsWith("https://") || e2eImageUrl.startsWith("data:image/")) &&
    !imageError;

  const isImageLoading = !!e2eImageUrl && e2eImageUrl.startsWith("ref:");

  const currentStatus = internalStatus || "Homologado";
  
  // Decide badge/dot color based on status text
  const getStatusColorClasses = (status: string) => {
    const norm = status.toLowerCase().trim();
    if (norm.includes("homologado") || norm.includes("concluido") || norm.includes("concluído") || norm.includes("ativo") || norm.includes("active") || norm.includes("pronto")) {
      return {
        dot: "bg-emerald-500",
        text: "text-emerald-600",
      };
    }
    if (norm.includes("desenvolvimento") || norm.includes("progresso") || norm.includes("planejamento") || norm.includes("construção") || norm.includes("building") || norm.includes("draft") || norm.includes("rascunho")) {
      return {
        dot: "bg-amber-500",
        text: "text-amber-600",
      };
    }
    if (norm.includes("pendente") || norm.includes("revisao") || norm.includes("revisão") || norm.includes("analise") || norm.includes("análise")) {
      return {
        dot: "bg-indigo-500",
        text: "text-indigo-600",
      };
    }
    if (norm.includes("obsoleto") || norm.includes("descontinuado") || norm.includes("inativo") || norm.includes("parado") || norm.includes("erro") || norm.includes("bloqueado")) {
      return {
        dot: "bg-rose-500",
        text: "text-rose-600",
      };
    }
    // Default fallback
    return {
      dot: "bg-indigo-500",
      text: "text-indigo-600",
    };
  };

  const statusColors = getStatusColorClasses(currentStatus);

  const [activeViewTab, setActiveViewTab] = React.useState<"mermaid" | "image">("mermaid");

  // Zoom & Pan State for active image
  const [scale, setScale] = React.useState(1);
  const [position, setPosition] = React.useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = React.useState(false);
  const [dragStart, setDragStart] = React.useState({ x: 0, y: 0 });

  // Exploded Fullscreen states
  const [isExploded, setIsExploded] = React.useState(false);
  const [explodedScale, setExplodedScale] = React.useState(1);
  const [explodedPosition, setExplodedPosition] = React.useState({ x: 0, y: 0 });
  const [isExplodedDragging, setIsExplodedDragging] = React.useState(false);
  const [explodedDragStart, setExplodedDragStart] = React.useState({ x: 0, y: 0 });

  const handleExplodedZoomIn = () => {
    setExplodedScale(prev => Math.min(prev + 0.3, 6));
  };

  const handleExplodedZoomOut = () => {
    setExplodedScale(prev => {
      const next = Math.max(prev - 0.3, 0.5);
      if (next <= 1) {
        setExplodedPosition({ x: 0, y: 0 });
      }
      return next;
    });
  };

  const handleExplodedResetZoom = () => {
    setExplodedScale(1);
    setExplodedPosition({ x: 0, y: 0 });
  };

  const handleExplodedMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (explodedScale <= 1) return;
    setIsExplodedDragging(true);
    setExplodedDragStart({ x: e.clientX - explodedPosition.x, y: e.clientY - explodedPosition.y });
  };

  const handleExplodedMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isExplodedDragging || explodedScale <= 1) return;
    setExplodedPosition({
      x: e.clientX - explodedDragStart.x,
      y: e.clientY - explodedDragStart.y
    });
  };

  const handleExplodedMouseUpOrLeave = () => {
    setIsExplodedDragging(false);
  };

  const handleExplodedTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (explodedScale <= 1 || e.touches.length !== 1) return;
    const touch = e.touches[0];
    setIsExplodedDragging(true);
    setExplodedDragStart({ x: touch.clientX - explodedPosition.x, y: touch.clientY - explodedPosition.y });
  };

  const handleExplodedTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isExplodedDragging || explodedScale <= 1 || e.touches.length !== 1) return;
    const touch = e.touches[0];
    setExplodedPosition({
      x: touch.clientX - explodedDragStart.x,
      y: touch.clientY - explodedDragStart.y
    });
  };

  React.useEffect(() => {
    const isImageLoading = e2eImageUrl && e2eImageUrl.startsWith("ref:");
    if (hasValidImage || isImageLoading) {
      setActiveViewTab("image");
    } else {
      setActiveViewTab("mermaid");
    }
  }, [e2eImageUrl, imageError]);

  React.useEffect(() => {
    // Reset zoom on view/tab changes or image changes
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, [activeViewTab, e2eImageUrl]);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsExploded(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleZoomIn = () => {
    setScale(prev => Math.min(prev + 0.25, 4));
  };

  const handleZoomOut = () => {
    setScale(prev => {
      const next = Math.max(prev - 0.25, 0.5);
      if (next <= 1) {
        setPosition({ x: 0, y: 0 });
      }
      return next;
    });
  };

  const handleResetZoom = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (scale <= 1) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging || scale <= 1) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUpOrLeave = () => {
    setIsDragging(false);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (scale <= 1 || e.touches.length !== 1) return;
    const touch = e.touches[0];
    setIsDragging(true);
    setDragStart({ x: touch.clientX - position.x, y: touch.clientY - position.y });
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isDragging || scale <= 1 || e.touches.length !== 1) return;
    const touch = e.touches[0];
    setPosition({
      x: touch.clientX - dragStart.x,
      y: touch.clientY - dragStart.y
    });
  };

  // Calculate dynamic stats
  const totalGroups = data.groups.length;
  const totalCategories = data.categories.length;
  const totalTools = data.tools.length;
  const totalTags = data.tags.length;

  return (
    <div className="max-w-[1850px] mx-auto space-y-6 pb-12 animate-fade-in">
      {/* 1. Cabeçalho do projeto */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 md:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-3 max-w-3xl">
          <div className="flex items-center gap-2">
            <span className={cn(
              "px-2.5 py-0.5 rounded-full text-[8.5px] font-bold uppercase tracking-widest text-white shadow-sm flex items-center justify-center gap-1",
              themeColor || "bg-[#4f46e5]"
            )}>
              <span className="w-1 h-1 rounded-full bg-white/70 animate-pulse shrink-0" />
              Visão geral
            </span>
            {data.settings.environmentLabel && (
              <span className="bg-slate-50 border border-slate-200/80 px-2.5 py-0.5 rounded-full text-[8.5px] font-medium text-slate-500 uppercase tracking-widest flex items-center justify-center">
                {data.settings.environmentLabel}
              </span>
            )}
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-800 tracking-tight leading-none">
            {projectName}
          </h1>
          <p className="text-sm text-slate-500 leading-relaxed max-w-xl">
            {projectDescription || "Mapa estrutural completo de ponta a ponta integrando a jornada de canais digitais, de exposição corporativa, microsserviços core e bancos de persistência."}
          </p>
        </div>

        {/* Status & Version Dashboard Card */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 md:p-5 flex flex-col sm:flex-row gap-6 shrink-0 lg:max-w-md w-full sm:w-auto shadow-inner">
          <div className="space-y-1 sm:border-r border-slate-200 sm:pr-6">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Última Versão</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-sm font-black text-slate-800 bg-white border border-slate-200/80 px-2 py-0.5 rounded-lg shadow-sm">
                {version || "v1.3.0"}
              </span>
            </div>
          </div>
          <div className="space-y-1 sm:border-r border-slate-200 sm:pr-6">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Atualização</span>
            <div className="flex items-center gap-1.5 mt-1 text-slate-700 font-bold text-xs">
              <Calendar size={13} className="text-indigo-500" />
              <span>{lastUpdated || "01/06/2026"}</span>
            </div>
          </div>
          <div className="space-y-1">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Status Interno</span>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className={cn("w-2 h-2 rounded-full animate-pulse", statusColors.dot)} />
              <span className={cn("text-[10px] font-black uppercase tracking-wider", statusColors.text)}>{currentStatus}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Mapa (modo Auto) ou Modo desenho (admin) */}
      {designing && onDesignChange ? (
        <MapDesigner data={data} onChange={onDesignChange} onExit={() => setDesigning(false)}
          onOpenSystem={(id) => onOpenSystem?.(id)} onAddSystem={(id) => onAddSystem?.(id)}
          onRefresh={onRefresh || (async () => undefined)} />
      ) : (
      <E2EMap
        actions={canDesign && onDesignChange ? (
          <button onClick={() => setDesigning(true)} title="Desenhar camadas, módulos, sistemas, textos e conexões"
            className="h-[38px] px-3 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-extrabold flex items-center gap-1.5 whitespace-nowrap">
            <PenTool size={14} /> Modo desenho
          </button>
        ) : null}
        data={data}
        onSystem={onOpenSystem}
        onSelectComponent={setSelectedComponent}
        overlay={isAuthenticated && onAddSystem && selectedCat ? (
          <button onClick={() => onAddSystem(selectedCat.id)}
            className="h-10 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold shadow-lg shadow-indigo-200 flex items-center gap-1.5 max-w-[260px]">
            <Plus size={14} className="shrink-0" /> <span className="truncate">Adicionar sistema em {selectedCat.title}</span>
          </button>
        ) : null}
      />
      )}

      {/* 3. Diagrama legado (imagem / Mermaid / C4 builder), mantido para consulta */}
      <details className="group" open={showLegacy} onToggle={(e) => setShowLegacy((e.target as HTMLDetailsElement).open)}>
        <summary className="cursor-pointer list-none flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-indigo-600 px-1">
          <span className="inline-block transition-transform group-open:rotate-90">›</span> Diagrama legado (imagem, Mermaid e construtor C4)
        </summary>
        <div className="mt-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-6 md:p-8 shadow-sm space-y-4 sm:space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4 sm:pb-5">
          <div className="space-y-1">
            <h2 className="text-sm sm:text-base font-extrabold text-slate-850 flex items-center gap-2">
              <Workflow size={15} className="text-indigo-600 shrink-0" />
              {projectName || "Arquitetura"} · diagrama
            </h2>
            <p className="text-[10px] sm:text-xs text-slate-400 font-semibold border-0">
              Fluxo integrado de representação técnica. Clique no botão de visualização por camadas para ver os sistemas.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
            {e2eMermaid && hasValidImage && (
              <div className="flex bg-slate-100 p-1 rounded-xl w-full sm:w-auto justify-center">
                <button
                  type="button"
                  onClick={() => setActiveViewTab("image")}
                  className={cn(
                    "py-1 px-3 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex-1 sm:flex-initial text-center",
                    activeViewTab === "image"
                      ? "bg-white text-slate-800 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  Imagem
                </button>
                <button
                  type="button"
                  onClick={() => setActiveViewTab("mermaid")}
                  className={cn(
                    "py-1 px-3 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex-1 sm:flex-initial text-center",
                    activeViewTab === "mermaid"
                      ? "bg-white text-slate-800 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  Mermaid
                </button>
              </div>
            )}

            <div className="flex flex-col xs:flex-row items-center gap-2 w-full sm:w-auto">
              <button
                onClick={() => setIsC4BuilderOpen(true)}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-extrabold text-[10px] sm:text-xs shadow-xs transition-all w-full xs:w-auto shrink-0 cursor-pointer"
                title="Construir ou Editar Diagrama C4"
              >
                <Edit2 size={13} className="text-indigo-600" />
                <span>Editar Diagrama C4</span>
              </button>

              {activeViewTab === "image" && hasValidImage && (
                <button
                  onClick={() => {
                    setExplodedScale(1.1);
                    setExplodedPosition({ x: 0, y: 0 });
                    setIsExploded(true);
                  }}
                  className="flex items-center justify-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/80 font-bold text-[10px] sm:text-xs transition-all w-full xs:w-auto shrink-0"
                  title="Expandir Diagrama para Tela Inteira (Explodir)"
                >
                  <Maximize2 size={11} className="sm:size-[12px] text-slate-500" />
                  <span>Explodir Diagrama</span>
                </button>
              )}

              <button
                onClick={onNavigateToLandscape}
                className="flex items-center justify-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 font-bold text-[10px] sm:text-xs shadow-sm transition-all w-full xs:w-auto shrink-0"
              >
                <Eye size={11} className="sm:size-[12px]" />
                <span>Ver Visão por Camadas</span>
                <ChevronRight size={11} className="sm:size-[12px]" />
              </button>
            </div>
          </div>
        </div>

        {/* Dynamic Image or Mermaid Diagram */}
        <div className="relative rounded-2xl bg-white p-0 sm:p-2 md:p-4 flex items-center justify-center border-0 sm:border border-slate-200 overflow-hidden">
          {activeViewTab === "image" && isImageLoading ? (
            <div className="w-full py-20 px-8 text-center bg-slate-50/50 border border-slate-200 border-dashed rounded-2xl flex flex-col items-center justify-center gap-4 min-h-[300px] select-none">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-500">
                <svg className="animate-spin h-5 w-5 text-indigo-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              </div>
              <div className="space-y-1 text-center animate-pulse">
                <h3 className="text-slate-700 text-xs font-black uppercase tracking-widest font-sans">
                  Carregando Diagrama Principal
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-relaxed">
                  Buscando imagem da arquitetura na nuvem...
                </p>
              </div>
            </div>
          ) : (activeViewTab === "image" || !e2eMermaid) && hasValidImage ? (
            <div className="w-full flex flex-col items-center bg-white rounded-xl relative select-none">
              
              {/* Zoom Controls Overlay */}
              <div className="absolute top-2 right-2 sm:top-4 sm:right-4 z-10 flex items-center gap-1 sm:gap-2 bg-white/95 backdrop-blur border border-slate-250 p-1 sm:p-1.5 rounded-lg sm:rounded-xl shadow-md">
                <button
                  type="button"
                  title="Diminuir Zoom"
                  onClick={handleZoomOut}
                  disabled={scale <= 0.5}
                  className="p-1 sm:p-1.5 hover:bg-slate-100 rounded-md sm:rounded-lg text-slate-600 disabled:opacity-40 transition-colors"
                >
                  <ZoomOut size={12} className="sm:size-[15px]" />
                </button>
                <span className="text-[9px] sm:text-[10px] font-black font-mono text-slate-500 min-w-[30px] sm:min-w-[36px] text-center">
                  {Math.round(scale * 100)}%
                </span>
                <button
                  type="button"
                  title="Aproximar Zoom"
                  onClick={handleZoomIn}
                  disabled={scale >= 4}
                  className="p-1 sm:p-1.5 hover:bg-slate-100 rounded-md sm:rounded-lg text-slate-600 disabled:opacity-40 transition-colors"
                >
                  <ZoomIn size={12} className="sm:size-[15px]" />
                </button>
                <div className="w-px h-3.5 bg-slate-200" />
                <button
                  type="button"
                  title="Resetar Enquadramento"
                  onClick={handleResetZoom}
                  className="p-1 sm:p-1.5 hover:bg-slate-100 rounded-md sm:rounded-lg text-indigo-605 transition-colors"
                >
                  <Maximize2 size={12} className="sm:size-[15px]" />
                </button>
              </div>

              {/* Instructions badge showing if zoom is active and how to pan */}
              {scale > 1 && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 bg-slate-50/90 text-slate-800 text-[9px] sm:text-[10px] font-bold px-3 py-1.5 rounded-full shadow-md flex items-center gap-1.5 pointer-events-none transition-all">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
                  <span>Arraste para navegar no mapa</span>
                </div>
              )}

              {/* Image viewport with grab hands cursor */}
              <div 
                className={cn(
                  "w-full relative overflow-hidden rounded-lg bg-white select-none flex items-center justify-center min-h-[160px] sm:min-h-[300px] md:min-h-[450px]",
                  scale > 1 ? (isDragging ? "cursor-grabbing" : "cursor-grab") : ""
                )}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUpOrLeave}
                onMouseLeave={handleMouseUpOrLeave}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleMouseUpOrLeave}
              >
                <div 
                   className="relative flex items-center justify-center animate-fade-in w-full"
                  style={{
                    transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
                    transformOrigin: "center center",
                    transition: isDragging ? "none" : "transform 150ms cubic-bezier(0.16, 1, 0.3, 1)"
                  }}
                >
                  <img
                    src={e2eImageUrl}
                    alt="Diagrama de Arquitetura E2E"
                    className="max-w-full w-full h-auto max-h-[75vh] object-contain select-none pointer-events-none rounded-lg"
                    referrerPolicy="no-referrer"
                    onError={() => setImageError(true)}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              {parsedDiagram ? (
                <C4DiagramRenderer
                  blocks={parsedDiagram.blocks}
                  connections={parsedDiagram.connections || []}
                />
              ) : e2eMermaid ? (
                <MermaidViewer 
                  chart={e2eMermaid || ""} 
                  className="w-full min-h-[500px] md:min-h-[600px] lg:min-h-[700px] shadow-sm border-0 bg-white" 
                />
              ) : (
                <div className="w-full py-16 px-8 text-center bg-slate-50 border border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shadow-sm">
                    <Boxes size={28} />
                  </div>
                  <div className="space-y-1.5 max-w-md mx-auto">
                    <h3 className="text-slate-800 text-base font-black uppercase tracking-wider font-sans">
                      Nenhum Diagrama Principal Cadastrado
                    </h3>
                    <p className="text-xs text-slate-500 font-medium leading-relaxed font-sans">
                      Construa interativamente um desenho de blocos semelhante ao C4 Model com ferramentas de retângulos, pincel de conexões e cadastro automático de camadas no menu à esquerda.
                    </p>
                  </div>
                  <button
                    onClick={() => setIsC4BuilderOpen(true)}
                    className="mt-2 flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-md transition-all cursor-pointer"
                  >
                    <Edit2 size={14} />
                    <span>Construir / Editar Diagrama C4</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

        </div>
      </details>

      {/* 4. Textos do projeto (configurações): só aparecem se preenchidos */}
      {(data.settings.guidelines || data.settings.contactInfo) && (
        <div className={cn("grid grid-cols-1 gap-6", data.settings.guidelines && data.settings.contactInfo && "md:grid-cols-3")}>
          {data.settings.guidelines && (
            <div className={cn("bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3", data.settings.contactInfo && "md:col-span-2")}>
              <h3 className="text-xs font-black uppercase text-slate-400 tracking-widest flex items-center gap-1.5">
                <Info size={14} className="text-slate-400" /> Diretrizes de leitura
              </h3>
              <p className="text-slate-500 text-[12px] leading-relaxed whitespace-pre-line">{data.settings.guidelines}</p>
            </div>
          )}
          {data.settings.contactInfo && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="text-xs font-black uppercase text-slate-400 tracking-widest flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-slate-400" /> Contato e governança
              </h3>
              <p className="text-slate-500 text-[12px] leading-relaxed whitespace-pre-line break-words">{data.settings.contactInfo}</p>
            </div>
          )}
        </div>
      )}

      {/* Exploded Immersive Modal */}
      <AnimatePresence>
        {isExploded && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9000] bg-slate-50 backdrop-blur-md flex flex-col overflow-hidden select-none"
          >
            {/* Header Overlay */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between px-3 sm:px-6 py-2.5 sm:py-3.5 border-b border-slate-200 shrink-0 bg-slate-50 text-slate-800 z-50 gap-2">
              <div className="space-y-0.5 sm:space-y-1 text-center sm:text-left">
                <div className="flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2">
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-sky-600 text-white">
                    Modo Imersivo
                  </span>
                  <h2 className="text-xs sm:text-sm font-extrabold tracking-tight">
                    {projectName || "Arquitetura"} · diagrama
                  </h2>
                </div>
                <p className="hidden sm:block text-[10px] text-slate-400">
                  Explodido em tela inteira • Arraste com o mouse/toque para navegar • Use a barra lateral ou os botões de zoom para ampliar
                </p>
              </div>

              {/* Top Bar Actions */}
              <div className="flex items-center justify-between sm:justify-end gap-2.5 w-full sm:w-auto">
                {/* Zoom Controls Overlay */}
                <div className="flex items-center gap-1.5 bg-slate-800/90 border border-slate-200 p-0.5 sm:p-1 rounded-lg sm:rounded-xl shadow-md">
                  <button
                    type="button"
                    title="Diminuir Zoom"
                    onClick={handleExplodedZoomOut}
                    disabled={explodedScale <= 0.5}
                    className="p-1 sm:p-1.5 hover:bg-slate-705 rounded-md text-slate-600 disabled:opacity-40 transition-colors"
                  >
                    <ZoomOut size={14} className="sm:w-4 sm:h-4" />
                  </button>
                  <span className="text-[10px] sm:text-[11px] font-black font-mono text-slate-355 min-w-[36px] sm:min-w-[42px] text-center">
                    {Math.round(explodedScale * 100)}%
                  </span>
                  <button
                    type="button"
                    title="Aproximar Zoom"
                    onClick={handleExplodedZoomIn}
                    disabled={explodedScale >= 6}
                    className="p-1 sm:p-1.5 hover:bg-slate-705 rounded-md text-slate-600 disabled:opacity-40 transition-colors"
                  >
                    <ZoomIn size={14} className="sm:w-4 sm:h-4" />
                  </button>
                  <div className="w-px h-3.5 bg-slate-700" />
                  <button
                    type="button"
                    title="Resetar Enquadramento"
                    onClick={handleExplodedResetZoom}
                    className="p-1 sm:p-1.5 hover:bg-slate-705 rounded-md text-sky-400 transition-colors"
                  >
                    <Maximize2 size={13} className="sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>

                <div className="hidden sm:block h-6 w-px bg-slate-200" />

                <button
                  onClick={() => setIsExploded(false)}
                  className="flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 hover:bg-rose-600/20 text-rose-400 hover:text-white border border-rose-500/20 hover:border-rose-500 rounded-lg sm:rounded-xl font-bold text-[10px] sm:text-xs transition-colors cursor-pointer"
                  title="Fechar Modo Imersivo (Esc)"
                >
                  <Minimize2 size={12} className="sm:w-3.5 sm:h-3.5" />
                  <span>Sair</span>
                </button>
              </div>
            </div>

            {/* Exploded Canvas / Viewport */}
            <div 
              className={cn(
                "flex-1 w-full bg-slate-100 relative overflow-hidden flex items-center justify-center p-3 sm:p-8",
                explodedScale > 1 ? (isExplodedDragging ? "cursor-grabbing" : "cursor-grab") : ""
              )}
              onMouseDown={handleExplodedMouseDown}
              onMouseMove={handleExplodedMouseMove}
              onMouseUp={handleExplodedMouseUpOrLeave}
              onMouseLeave={handleExplodedMouseUpOrLeave}
              onTouchStart={handleExplodedTouchStart}
              onTouchMove={handleExplodedTouchMove}
              onTouchEnd={handleExplodedMouseUpOrLeave}
            >
              {/* Scale Indicator Badge - Slim glassmorphism positioned non-obstructively at bottom */}
              {explodedScale > 1 && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 bg-slate-50/85 backdrop-blur border border-slate-200 text-slate-600 text-[9px] font-bold px-3.5 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 pointer-events-none transition-all">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0284c7] animate-ping" />
                  <span>Arraste para explorar o mapa</span>
                </div>
              )}

              <div 
                className="w-full h-full flex items-center justify-center transition-all duration-75"
                style={{
                  transform: `translate(${explodedPosition.x}px, ${explodedPosition.y}px) scale(${explodedScale})`,
                  transformOrigin: "center center",
                  transition: isExplodedDragging ? "none" : "transform 150ms cubic-bezier(0.16, 1, 0.3, 1)"
                }}
              >
                {(activeViewTab === "image" || !e2eMermaid) && hasValidImage ? (
                  <img
                    src={e2eImageUrl}
                    alt="Diagrama de Arquitetura E2E Espandido"
                    className="max-w-[95vw] max-h-[85vh] object-contain select-none pointer-events-none rounded-xl bg-white p-2 shadow-2xl border border-slate-200"
                    referrerPolicy="no-referrer"
                  />
                ) : parsedDiagram ? (
                  <div className="bg-white rounded-2xl shadow-2xl border border-slate-200/80 w-[95vw] h-[85vh] overflow-hidden flex flex-col">
                    <C4DiagramRenderer
                      blocks={parsedDiagram.blocks}
                      connections={parsedDiagram.connections || []}
                    />
                  </div>
                ) : (
                  <div className="bg-white p-8 rounded-2xl shadow-2xl border border-slate-200/80 max-w-[95vw] max-h-[85vh] overflow-auto [&>svg]:max-w-full [&>svg]:h-auto">
                    <MermaidViewer 
                      chart={e2eMermaid || ""} 
                      className="w-[1200px] shadow-none border-0 min-h-[600px]" 
                    />
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* C4 Diagram Builder Modal */}
      {isC4BuilderOpen && (
        <C4DiagramBuilder
          initialMermaid={e2eMermaid}
          initialJsonState={e2eDiagramJson}
          existingGroups={data.groups}
          onAddGroup={(newGroup) => {
            if (onAddGroup) {
              onAddGroup(newGroup);
            }
          }}
          onSaveDiagram={(mermaidCode, jsonState) => {
            if (onUpdateSettings) {
              onUpdateSettings({
                e2eMermaid: mermaidCode,
                e2eDiagramJson: jsonState,
              });
            }
            setIsC4BuilderOpen(false);
          }}
          onClose={() => setIsC4BuilderOpen(false)}
        />
      )}
    </div>
  );
};
