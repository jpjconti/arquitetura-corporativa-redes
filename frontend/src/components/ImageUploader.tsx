/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from "react";
import { Upload, Image as ImageIcon, Trash2, Link } from "lucide-react";
import { cn } from "../lib/utils";

interface ImageUploaderProps {
  value: string;
  onChange: (base64OrUrl: string) => void;
  label?: string;
  helperText?: string;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  value,
  onChange,
  label = "Imagem (PNG, JPEG)",
  helperText = "Arraste uma imagem ou clique para selecionar",
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlValue, setUrlValue] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processFile = (file: File) => {
    if (!file.type.match("image.*")) {
      alert("Por favor, selecione apenas arquivos de imagem (PNG ou JPEG).");
      return;
    }
    
    // Strict limit to allow uploading files up to 3 MB
    const MAX_SIZE_BYTES = 3 * 1024 * 1024; // 3 MB
    if (file.size > MAX_SIZE_BYTES) {
      alert(
        `O arquivo excede o tamanho máximo de 3 MB (Tamanho do seu arquivo: ${(
          file.size / (1024 * 1024)
        ).toFixed(2)} MB).\n\nPor favor, selecione uma imagem menor ou comprima-a localmente antes de enviar.`
      );
      return;
    }

    const reader = new FileReader();
    
    // If the file is already small (under 700 KB), let's keep it completely uncompressed and original
    if (file.size <= 700 * 1024) {
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        if (!dataUrl) return;
        onChange(dataUrl);
      };
      reader.onerror = () => {
        alert("Erro ao ler o arquivo de imagem.");
      };
      reader.readAsDataURL(file);
    } else {
      // If it's between 700 KB and 3 MB, compress and optimize it gracefully to keep assets small (limite de 8 MB por arquivo no servidor)
      reader.onload = (event) => {
        const rawDataUrl = event.target?.result as string;
        if (!rawDataUrl) return;

        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            onChange(rawDataUrl);
            return;
          }

          // Downscale to keeping text legible while shrinking weight
          const MAX_DIMENSION = 2048;
          let width = img.width;
          let height = img.height;

          if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
            if (width > height) {
              height = Math.round((height * MAX_DIMENSION) / width);
              width = MAX_DIMENSION;
            } else {
              width = Math.round((width * MAX_DIMENSION) / height);
              height = MAX_DIMENSION;
            }
          }

          canvas.width = width;
          canvas.height = height;
          
          // White background
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          // Get highly compressed JPEG (typically outputs ~150KB - 400KB depending on details)
          const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.82);
          onChange(compressedDataUrl);
        };
        img.onerror = () => {
          onChange(rawDataUrl);
        };
        img.src = rawDataUrl;
      };
      reader.onerror = () => {
        alert("Erro ao ler o arquivo de imagem.");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleUrlSubmit = () => {
    if (urlValue.trim()) {
      onChange(urlValue.trim());
      setShowUrlInput(false);
      setUrlValue("");
    }
  };

  const isBase64 = value && value.startsWith("data:image/");

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block px-0.5">
          {label}
        </label>
        <button
          type="button"
          onClick={() => setShowUrlInput(!showUrlInput)}
          className="text-[10px] font-bold text-indigo-500 hover:text-indigo-600 hover:underline flex items-center gap-1 bg-none border-none outline-none"
        >
          <Link size={10} />
          <span>{showUrlInput ? "Voltar ao upload local" : "Usar URL da imagem"}</span>
        </button>
      </div>

      {showUrlInput ? (
        <div className="flex gap-2">
          <input
            type="url"
            value={urlValue}
            onChange={(e) => setUrlValue(e.target.value)}
            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
            placeholder="Cole o endereço URL da imagem (https://...)"
          />
          <button
            type="button"
            onClick={handleUrlSubmit}
            className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-xs font-bold hover:bg-indigo-100 transition-all border border-indigo-150 shrink-0"
          >
            Aplicar URL
          </button>
        </div>
      ) : value ? (
        <div className="relative group border border-slate-200 rounded-xl bg-slate-50 p-3 max-w-sm flex items-center gap-3">
          <div className="w-16 h-16 rounded-lg bg-white border border-slate-150 flex-shrink-0 overflow-hidden flex items-center justify-center p-1">
            <img
              src={value}
              alt="Preview"
              className="w-full h-full object-contain rounded"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="flex-1 min-w-0 pr-8">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Arquivo selecionado</span>
            <span className="text-xs font-bold text-slate-700 block truncate">
              {isBase64 ? "Imagem codificada localmente" : value}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onChange("")}
            className="absolute right-3 p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all"
          >
            <Trash2 size={13} />
          </button>
        </div>
      ) : (
        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={onButtonClick}
          className={cn(
            "border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all min-h-[110px]",
            dragActive 
              ? "border-indigo-500 bg-indigo-50/30" 
              : "border-slate-200 hover:border-indigo-400 hover:bg-slate-50/50"
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept="image/png, image/jpeg, image/jpg"
            onChange={handleChange}
          />
          <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-400">
            <Upload size={16} />
          </div>
          <p className="text-[11px] font-bold text-slate-600 block text-center">
            {helperText}
          </p>
          <span className="text-[9px] font-bold text-slate-400 block text-center leading-normal max-w-[325px] bg-slate-50 border border-slate-100 rounded-md py-1.5 px-3 mt-0.5 shadow-sm">
            Tamanho Máximo: <strong className="text-slate-500">3 MB</strong> • Formato: <strong className="text-slate-500">PNG / JPEG</strong>
            <span className="block text-[8px] font-medium text-slate-400 mt-1 font-sans leading-tight">
              Imagens até 700 KB são salvas 100% originais. Arquivos entre 700 KB e 3 MB são otimizados de forma inteligente para preservar máxima nitidez nos diagramas e respeitar as cotas.
            </span>
          </span>
        </div>
      )}
    </div>
  );
};
