/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Image as ImageIcon, 
  Code, 
  AlertCircle, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  Minimize2,
  RotateCcw
} from "lucide-react";
import { UseCase } from "../types";
import { MermaidViewer } from "./MermaidViewer";
import { cn } from "../lib/utils";
import { fetchImageByRef } from "../services/api";

interface UseCaseViewerProps {
  useCase: UseCase;
  onLoadImage?: (useCaseId: string, dataUrl: string) => void;
}

export const UseCaseViewer: React.FC<UseCaseViewerProps> = ({ useCase, onLoadImage }) => {
  const hasImage = !!useCase.imageUrl;
  const isImageLoading = !!useCase.imageUrl && useCase.imageUrl.startsWith("ref:");
  const hasMermaid = !!useCase.mermaidCode;
  
  const [imageError, setImageError] = useState(false);
  const [localImageUrl, setLocalImageUrl] = useState<string>("");
  const [loadingImage, setLoadingImage] = useState(false);

  useEffect(() => {
    if (useCase.imageUrl && useCase.imageUrl.startsWith("ref:usecase_")) {
      const refId = useCase.imageUrl.replace("ref:", "");
      setLoadingImage(true);
      fetchImageByRef(refId).then((url) => {
        if (url) {
          setLocalImageUrl(url);
          if (onLoadImage) {
            onLoadImage(useCase.id, url);
          }
        }
        setLoadingImage(false);
      }).catch(err => {
        console.error("Failed to load usecase image:", err);
        setLoadingImage(false);
      });
    } else {
      setLocalImageUrl(useCase.imageUrl || "");
      setLoadingImage(false);
    }
  }, [useCase.imageUrl, useCase.id]);

  const hasValidImage = hasImage && 
    !!localImageUrl && 
    localImageUrl.trim() !== "" && 
    !imageError;

  const [activeTab, setActiveTab] = useState<"image" | "mermaid">("image");
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const [isExploded, setIsExploded] = useState(false);
  const [explodedScale, setExplodedScale] = useState(1.1);
  const [explodedPosition, setExplodedPosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, [activeTab, useCase.id, localImageUrl]);

  useEffect(() => {
    const isRef = useCase.imageUrl && useCase.imageUrl.startsWith("ref:");
    if (hasImage && !hasValidImage && !isRef && hasMermaid) {
      setActiveTab("mermaid");
    } else if (hasImage && (hasValidImage || isRef)) {
      setActiveTab("image");
    } else if (hasMermaid) {
      setActiveTab("mermaid");
    }
  }, [useCase.id, useCase.imageUrl, hasValidImage, hasMermaid]);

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
          Nenhum desenho de C4 Model cadastrado para este caso de uso.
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
            Imagem em Processamento ou Indisponível
          </p>
          <p className="text-[10px] text-amber-600 font-semibold font-sans leading-relaxed">
            Se você acabou de fazer o upload, aguarde alguns segundos e atualize a página.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 mt-2">
      <div className="flex justify-end gap-3">
        {/* Subtle Explode button */}
        {((activeTab === "image" || !hasMermaid) && hasImage && hasValidImage) && (
          <button
            type="button"
            onClick={() => {
              setExplodedScale(1.1);
              setExplodedPosition({ x: 0, y: 0 });
              setIsExploded(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/80 font-bold text-[10px] transition-all hover:scale-[1.01]"
            title="Expandir Diagrama para Tela Inteira"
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
                Carregando Diagrama do Caso de Uso
              </h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-relaxed">
                Buscando imagem do C4 Model na nuvem...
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
                  <ZoomOut size={13} />
                </button>
                <div className="h-4 w-[1px] bg-slate-200" />
                <button
                  type="button"
                  title="Aumentar Zoom"
                  onClick={handleZoomIn}
                  disabled={scale >= 4}
                  className="p-1 sm:p-1.5 hover:bg-slate-100 rounded-md sm:rounded-lg text-slate-500 disabled:opacity-40 transition-colors"
                >
                  <ZoomIn size={13} />
                </button>
                {scale !== 1 && (
                  <>
                    <div className="h-4 w-[1px] bg-slate-200" />
                    <button
                      type="button"
                      title="Redefinir"
                      onClick={handleResetZoom}
                      className="p-1 sm:p-1.5 hover:bg-indigo-50 hover:text-indigo-600 rounded-md sm:rounded-lg text-slate-500 transition-colors"
                    >
                      <RotateCcw size={12} />
                    </button>
                  </>
                )}
              </div>

              {/* Viewport content */}
              <div
                className={cn(
                  "w-full overflow-hidden flex items-center justify-center p-2 rounded-2xl transition-all border border-slate-100/60 shadow-inner bg-slate-50/20",
                  scale > 1 ? "cursor-grab active:cursor-grabbing" : ""
                )}
                style={{ height: "400px" }}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUpOrLeave}
                onMouseLeave={handleMouseUpOrLeave}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleMouseUpOrLeave}
              >
                <motion.img
                  src={localImageUrl}
                  alt={`Caso de Uso ${useCase.title}`}
                  className="max-w-full max-h-[360px] object-contain select-none pointer-events-none rounded-lg"
                  referrerPolicy="no-referrer"
                  style={{
                    scale,
                    x: position.x,
                    y: position.y
                  }}
                  onError={() => {
                    console.error("Failed to load usecase image URL, fallback to error state");
                    setImageError(true);
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="p-8 text-center bg-amber-50 border border-amber-200 rounded-2xl flex flex-col items-center justify-center gap-3.5 mt-2 max-w-full font-sans">
              <AlertCircle size={24} className="text-amber-600 animate-pulse" />
              <div className="space-y-1">
                <p className="text-amber-855 text-xs font-bold font-sans">
                  Não foi possível ler este diagrama.
                </p>
                <p className="text-[10px] text-amber-600 font-semibold font-sans leading-relaxed">
                  O link da imagem está quebrado ou offline. Tente o código Mermaid ou re-insira no cadastro.
                </p>
              </div>
            </div>
          )
        ) : (
          <div className="w-full">
            <MermaidViewer 
              chart={useCase.mermaidCode || ""} 
              className="w-full min-h-[400px] border-0 bg-white" 
            />
          </div>
        )}
      </div>

      {/* Exploded modal view */}
      <AnimatePresence>
        {isExploded && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsExploded(false)}
              className="absolute inset-0 bg-slate-900/90 backdrop-blur"
            />
            
            <div className="relative z-10 max-w-[95vw] max-h-[90vh] flex flex-col items-center justify-center">
              {/* Reset controls */}
              <div className="absolute top-4 right-4 z-50 flex items-center gap-2 bg-slate-800/80 backdrop-blur border border-white/10 p-1.5 rounded-xl shadow-2xl">
                <button
                  type="button"
                  title="Diminuir"
                  onClick={() => setExplodedScale(prev => Math.max(prev - 0.25, 0.5))}
                  className="p-2 hover:bg-slate-700 rounded-lg text-slate-300 transition-colors"
                >
                  <ZoomOut size={14} />
                </button>
                <button
                  type="button"
                  title="Aumentar"
                  onClick={() => setExplodedScale(prev => Math.min(prev + 0.25, 4))}
                  className="p-2 hover:bg-slate-700 rounded-lg text-slate-300 transition-colors"
                >
                  <ZoomIn size={14} />
                </button>
                <button
                  type="button"
                  title="Fechar"
                  onClick={() => setIsExploded(false)}
                  className="p-2 hover:bg-rose-900/40 text-rose-400 hover:text-rose-200 rounded-lg transition-colors ml-2"
                >
                  <Minimize2 size={14} />
                </button>
              </div>

              {/* Infinite Drag Viewport in Fullscreen */}
              <div 
                className="w-[95vw] h-[85vh] flex items-center justify-center overflow-hidden cursor-grab active:cursor-grabbing"
                onMouseDown={(e) => {
                  setIsDragging(true);
                  setDragStart({ x: e.clientX - explodedPosition.x, y: e.clientY - explodedPosition.y });
                }}
                onMouseMove={(e) => {
                  if (!isDragging) return;
                  setExplodedPosition({
                    x: e.clientX - dragStart.x,
                    y: e.clientY - dragStart.y
                  });
                }}
                onMouseUp={() => setIsDragging(false)}
                onMouseLeave={() => setIsDragging(false)}
                onTouchStart={(e) => {
                  if (e.touches.length !== 1) return;
                  const touch = e.touches[0];
                  setIsDragging(true);
                  setDragStart({ x: touch.clientX - explodedPosition.x, y: touch.clientY - explodedPosition.y });
                }}
                onTouchMove={(e) => {
                  if (!isDragging || e.touches.length !== 1) return;
                  const touch = e.touches[0];
                  setExplodedPosition({
                    x: touch.clientX - dragStart.x,
                    y: touch.clientY - dragStart.y
                  });
                }}
                onTouchEnd={() => setIsDragging(false)}
              >
                <img
                  src={localImageUrl}
                  alt={`Caso de Uso ${useCase.title} Expandido`}
                  className="max-w-[95vw] max-h-[85vh] object-contain select-none pointer-events-none rounded-xl bg-white p-2 shadow-2xl border border-white/10"
                  referrerPolicy="no-referrer"
                  style={{
                    scale: explodedScale,
                    x: explodedPosition.x,
                    y: explodedPosition.y
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
