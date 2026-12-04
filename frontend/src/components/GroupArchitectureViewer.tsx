/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Image, 
  Code, 
  AlertCircle, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  Minimize2 
} from "lucide-react";
import { Group } from "../types";
import { MermaidViewer } from "./MermaidViewer";
import { cn } from "../lib/utils";
import { fetchImageByRef } from "../services/api";

interface GroupArchitectureViewerProps {
  group: Group;
  onLoadImage?: (groupId: string, dataUrl: string) => void;
}

export const GroupArchitectureViewer: React.FC<GroupArchitectureViewerProps> = ({ group, onLoadImage }) => {
  const hasImage = !!group.imageUrl;
  const isImageLoading = !!group.imageUrl && group.imageUrl.startsWith("ref:");
  const hasMermaid = !!group.mermaidCode;
  
  const [imageError, setImageError] = useState(false);
  const [localImageUrl, setLocalImageUrl] = useState<string>("");
  const [loadingImage, setLoadingImage] = useState(false);

  useEffect(() => {
    if (group.imageUrl && group.imageUrl.startsWith("ref:group_")) {
      const refId = group.imageUrl.replace("ref:", "");
      setLoadingImage(true);
      fetchImageByRef(refId).then((url) => {
        if (url) {
          setLocalImageUrl(url);
          if (onLoadImage) {
            onLoadImage(group.id, url);
          }
        }
        setLoadingImage(false);
      }).catch(err => {
        console.error("Failed to load group image:", err);
        setLoadingImage(false);
      });
    } else {
      setLocalImageUrl(group.imageUrl || "");
      setLoadingImage(false);
    }
  }, [group.imageUrl, group.id]);

  const hasValidImage = hasImage && 
    !!localImageUrl && 
    localImageUrl.trim() !== "" && 
    localImageUrl !== "undefined" && 
    localImageUrl !== "null" && 
    (localImageUrl.startsWith("http://") || localImageUrl.startsWith("https://") || localImageUrl.startsWith("data:image/")) &&
    !imageError;

  const [activeTab, setActiveTab] = useState<"image" | "mermaid">(hasImage && (hasValidImage || isImageLoading) ? "image" : "mermaid");

  // Zoom & Pan State for active image
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Exploded Fullscreen states
  const [isExploded, setIsExploded] = useState(false);
  const [explodedScale, setExplodedScale] = useState(1);
  const [explodedPosition, setExplodedPosition] = useState({ x: 0, y: 0 });
  const [isExplodedDragging, setIsExplodedDragging] = useState(false);
  const [explodedDragStart, setExplodedDragStart] = useState({ x: 0, y: 0 });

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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsExploded(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    setImageError(false);
  }, [group.id, localImageUrl]);

  useEffect(() => {
    // Reset zoom on tab/group changes
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, [activeTab, group.id, localImageUrl]);

  useEffect(() => {
    const isRef = group.imageUrl && group.imageUrl.startsWith("ref:");
    if (hasImage && !hasValidImage && !isRef && hasMermaid) {
      setActiveTab("mermaid");
    } else if (hasImage && (hasValidImage || isRef)) {
      setActiveTab("image");
    } else if (hasMermaid) {
      setActiveTab("mermaid");
    }
  }, [group.id, group.imageUrl, hasValidImage, hasMermaid]);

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

  if (!hasImage && !hasMermaid) {
    return (
      <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-2 mt-2 font-sans">
        <AlertCircle size={24} className="text-slate-350" />
        <p className="text-slate-500 text-xs font-bold font-sans">
          Nenhum diagrama de arquitetura cadastrado para esta camada.
        </p>
        <p className="text-[10px] text-slate-400 font-semibold font-sans">
          Faça login em "Editar" para cadastrar o código Mermaid ou fazer upload de uma imagem representativa.
        </p>
      </div>
    );
  }

  if (hasImage && !hasValidImage && !hasMermaid) {
    return (
      <div className="p-8 text-center bg-amber-50/50 border border-amber-200 rounded-2xl flex flex-col items-center justify-center gap-2.5 mt-2 max-w-full font-sans">
        <AlertCircle size={24} className="text-amber-500 animate-pulse" />
        <div className="space-y-1">
          <p className="text-amber-800 text-xs font-bold font-sans">
            Não foi possível carregar a imagem do diagrama desta camada.
          </p>
          <p className="text-[10px] text-amber-655 font-semibold font-sans max-w-md mx-auto leading-relaxed">
            O endereço do diagrama de arquitetura está quebrado ou inacessível. 
            Faça login em "Editar" no menu do topo para ajustar a URL ou fazer o upload de uma imagem representativa.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 mt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {hasImage && hasMermaid && (
          <div className="flex bg-slate-100 p-1 rounded-xl max-w-xs">
            <button
              type="button"
              onClick={() => setActiveTab("image")}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all",
                activeTab === "image"
                  ? "bg-white text-slate-800 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <Image size={11} />
              <span>Imagem</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("mermaid")}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all",
                activeTab === "mermaid"
                  ? "bg-white text-slate-800 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <Code size={11} />
              <span>Mermaid</span>
            </button>
          </div>
        )}

        {/* Subtle Explode button for this macro diagram */}
        {((activeTab === "image" || !hasMermaid) && hasImage && hasValidImage) && (
          <button
            type="button"
            onClick={() => {
              setExplodedScale(1.1);
              setExplodedPosition({ x: 0, y: 0 });
              setIsExploded(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/80 font-bold text-[10px] transition-all hover:scale-[1.01]"
            title="Expandir Diagrama para Tela Inteira (Explodir)"
          >
            <Maximize2 size={11} />
            <span>Explodir Diagrama (Tela Cheia)</span>
          </button>
        )}
      </div>

      <div className="relative rounded-2xl bg-white border border-slate-200 p-0 sm:p-2 md:p-4 shadow-sm min-h-[160px] sm:min-h-[350px] flex items-center justify-center overflow-hidden select-none">
        {activeTab === "image" && (isImageLoading || loadingImage) ? (
          <div className="w-full py-20 px-8 text-center bg-slate-50/50 border border-slate-200 border-dashed rounded-2xl flex flex-col items-center justify-center gap-4 min-h-[300px] select-none">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-500">
              <svg className="animate-spin h-5 w-5 text-indigo-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            </div>
            <div className="space-y-1 text-center animate-pulse">
              <h3 className="text-slate-700 text-xs font-black uppercase tracking-widest font-sans">
                Carregando Diagrama do Grupo
              </h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-relaxed">
                Buscando imagem da arquitetura na nuvem...
              </p>
            </div>
          </div>
        ) : (activeTab === "image" || !hasMermaid) && hasImage ? (
          hasValidImage ? (
            <div className="w-full flex flex-col items-center bg-white rounded-xl relative select-none">
              
              {/* Zoom Controls Overlay */}
              <div className="absolute top-2 right-2 sm:top-4 sm:right-4 z-10 flex items-center gap-1 sm:gap-2 bg-white/95 backdrop-blur border border-slate-250 p-1 sm:p-1.5 rounded-lg sm:rounded-xl shadow-md">
                <button
                  type="button"
                  title="Diminuir Zoom"
                  onClick={handleZoomOut}
                  disabled={scale <= 0.5}
                  className="p-1 sm:p-1.5 hover:bg-slate-100 rounded-md sm:rounded-lg text-slate-500 disabled:opacity-40 transition-colors"
                >
                  <ZoomOut size={12} className="sm:size-[15px]" />
                </button>
                <span className="text-[9px] sm:text-[10px] font-black font-mono text-slate-400 min-w-[30px] sm:min-w-[36px] text-center">
                  {Math.round(scale * 100)}%
                </span>
                <button
                  type="button"
                  title="Aproximar Zoom"
                  onClick={handleZoomIn}
                  disabled={scale >= 4}
                  className="p-1 sm:p-1.5 hover:bg-slate-100 rounded-md sm:rounded-lg text-slate-500 disabled:opacity-40 transition-colors"
                >
                  <ZoomIn size={12} className="sm:size-[15px]" />
                </button>
                <div className="w-px h-3.5 bg-slate-200" />
                <button
                  type="button"
                  title="Resetar Enquadramento"
                  onClick={handleResetZoom}
                  className="p-1 sm:p-1.5 hover:bg-slate-100 rounded-md sm:rounded-lg text-indigo-500 transition-colors"
                >
                  <Maximize2 size={12} className="sm:size-[15px]" />
                </button>
              </div>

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
                    src={localImageUrl}
                    alt={`Arquitetura de ${group.title}`}
                    className="max-w-full w-full h-auto max-h-[75vh] object-contain select-none pointer-events-none rounded-lg"
                    referrerPolicy="no-referrer"
                    onError={() => setImageError(true)}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center border border-amber-100 bg-amber-50/45 p-8 rounded-2xl text-center gap-3.5 max-w-lg mx-auto w-full select-none animate-fade-in font-sans">
              <AlertCircle size={24} className="text-amber-500 animate-pulse" />
              <div className="space-y-1">
                <p className="text-amber-805 text-xs font-bold font-sans">
                  Não foi possível ler este diagrama de arquitetura.
                </p>
                <p className="text-[10px] text-amber-600 font-semibold font-sans leading-relaxed">
                  O link da imagem está quebrado ou temporariamente offline. Você pode tentar utilizar a aba de código alternativo **Mermaid** na barra de abas acima para renderizar este fluxograma C4 em tempo real.
                </p>
              </div>
            </div>
          )
        ) : (
          <div className="w-full">
            <MermaidViewer 
              chart={group.mermaidCode || ""} 
              className="w-full min-h-[400px] border-0 bg-white" 
            />
          </div>
        )}
      </div>

      {/* Exploded Immersive Modal for this C4 layer diagram */}
      <AnimatePresence>
        {isExploded && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9000] bg-slate-950/95 backdrop-blur-md flex flex-col overflow-hidden select-none"
          >
            {/* Header Overlay */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between px-3 sm:px-6 py-2.5 sm:py-3.5 border-b border-white/10 shrink-0 bg-slate-900 text-white z-50 gap-2">
              <div className="space-y-0.5 sm:space-y-1 text-center sm:text-left">
                <div className="flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2">
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-sky-600 text-white">
                    Modo Imersivo
                  </span>
                  <h2 className="text-xs sm:text-sm font-extrabold tracking-tight">
                    C4 Model - {group.title}
                  </h2>
                </div>
                <p className="hidden sm:block text-[10px] text-slate-400">
                  Explodido em tela inteira • Arraste com o mouse/toque para navegar • Use a barra lateral ou os botões de zoom para ampliar
                </p>
              </div>

              {/* Top Bar Actions */}
              <div className="flex items-center justify-between sm:justify-end gap-2.5 w-full sm:w-auto">
                {/* Zoom Controls Overlay */}
                <div className="flex items-center gap-1.5 bg-slate-800/90 border border-white/10 p-0.5 sm:p-1 rounded-lg sm:rounded-xl shadow-md">
                  <button
                    type="button"
                    title="Diminuir Zoom"
                    onClick={handleExplodedZoomOut}
                    disabled={explodedScale <= 0.5}
                    className="p-1 sm:p-1.5 hover:bg-slate-705 rounded-md text-slate-300 disabled:opacity-40 transition-colors"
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
                    className="p-1 sm:p-1.5 hover:bg-slate-705 rounded-md text-slate-300 disabled:opacity-40 transition-colors"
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

                <div className="hidden sm:block h-6 w-px bg-white/10" />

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
                "flex-1 w-full bg-slate-950/60 relative overflow-hidden flex items-center justify-center p-3 sm:p-8",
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
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 bg-slate-900/85 backdrop-blur border border-white/10 text-slate-300 text-[9px] font-bold px-3.5 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 pointer-events-none transition-all">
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
                <img
                  src={localImageUrl}
                  alt={`Arquitetura de ${group.title} Expandido`}
                  className="max-w-[95vw] max-h-[85vh] object-contain select-none pointer-events-none rounded-xl bg-white p-2 shadow-2xl border border-white/10"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
