/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import html2canvas from "html2canvas-pro";
import { jsPDF } from "jspdf";
import { Download, Image, FileText, ChevronDown, Loader2 } from "lucide-react";
import { cn } from "../lib/utils";
// @ts-ignore
import { saveAs } from "file-saver";

interface ExportButtonProps {
  elementId: string;
  filename: string;
  className?: string;
}

export const ExportButton: React.FC<ExportButtonProps> = ({
  elementId,
  filename,
  className,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState<"png" | "pdf" | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Convert a dataURL (base64) to a Blob object safely
  const dataURLtoBlob = (dataurl: string): Blob => {
    const arr = dataurl.split(",");
    const mimeMatch = arr[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "image/png";
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  };

  const sanitizeClonedDoc = (clonedDoc: Document) => {
    // 1. Reset active framer-motion transitions or translations
    const animatedElements = clonedDoc.querySelectorAll("[style*='transform']");
    animatedElements.forEach((el) => {
      const htmlEl = el as HTMLElement;
      htmlEl.style.transform = "none";
      htmlEl.style.transition = "none";
    });

    // 2. Prevent canvas tainting from external images without CORS headers
    const images = clonedDoc.querySelectorAll("img");
    images.forEach((img) => {
      const src = img.getAttribute("src");
      if (src && !src.startsWith("data:") && !src.startsWith(window.location.origin)) {
        const parent = img.parentElement;
        if (parent) {
          const altText = img.getAttribute("alt") || "Icon";
          const initials = altText.substring(0, 2).toUpperCase() || "I";
          const fallbackDiv = clonedDoc.createElement("div");
          
          fallbackDiv.style.width = img.style.width || (img.width ? `${img.width}px` : "32px");
          fallbackDiv.style.height = img.style.height || (img.height ? `${img.height}px` : "32px");
          fallbackDiv.style.display = "flex";
          fallbackDiv.style.alignItems = "center";
          fallbackDiv.style.justifyContent = "center";
          fallbackDiv.style.backgroundColor = "#f1f5f9";
          fallbackDiv.style.color = "#4f46e5";
          fallbackDiv.style.fontWeight = "bold";
          fallbackDiv.style.borderRadius = "8px";
          fallbackDiv.style.fontSize = "10px";
          fallbackDiv.style.border = "1px solid #e2e8f0";
          fallbackDiv.innerText = initials;
          
          img.style.display = "none";
          parent.replaceChild(fallbackDiv, img);
        }
      }
    });

    // 3. Guarantee SVGs have exact width and height declarations
    const svgs = clonedDoc.querySelectorAll("svg");
    svgs.forEach((svg) => {
      const widthAttr = svg.getAttribute("width");
      const heightAttr = svg.getAttribute("height");
      if (!widthAttr || !heightAttr || widthAttr.includes("%") || heightAttr.includes("%")) {
        const bbox = svg.getBoundingClientRect();
        const computedWidth = bbox.width || 800;
        const computedHeight = bbox.height || 500;
        svg.setAttribute("width", `${computedWidth}`);
        svg.setAttribute("height", `${computedHeight}`);
      }
    });
  };

  const handleExportPng = async () => {
    const element = document.getElementById(elementId);
    if (!element) return;
    setIsExporting("png");
    setIsOpen(false);
    
    try {
      await new Promise((resolve) => setTimeout(resolve, 310));
      
      const canvas = await html2canvas(element, {
        useCORS: true,
        scale: 2,
        backgroundColor: "#ffffff",
        logging: true,
        onclone: (clonedDoc) => {
          sanitizeClonedDoc(clonedDoc);
        },
      });
      
      const dataUrl = canvas.toDataURL("image/png");
      try {
        const blob = dataURLtoBlob(dataUrl);
        saveAs(blob, `${filename}.png`);
      } catch (saveError) {
        // Safe standard browser link download fallback
        const link = document.createElement("a");
        link.download = `${filename}.png`;
        link.href = dataUrl;
        link.click();
      }
    } catch (err) {
      console.error("Failed to export PNG:", err);
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportPdf = async () => {
    const element = document.getElementById(elementId);
    if (!element) return;
    setIsExporting("pdf");
    setIsOpen(false);

    try {
      await new Promise((resolve) => setTimeout(resolve, 310));
      
      const canvas = await html2canvas(element, {
        useCORS: true,
        scale: 2,
        backgroundColor: "#ffffff",
        logging: true,
        onclone: (clonedDoc) => {
          sanitizeClonedDoc(clonedDoc);
        },
      });

      const imgData = canvas.toDataURL("image/png");
      const isLandscape = canvas.width > canvas.height;
      const pdf = new jsPDF({
        orientation: isLandscape ? "landscape" : "portrait",
        unit: "pt",
        format: [canvas.width / 1.5, canvas.height / 1.5],
      });

      pdf.addImage(
        imgData,
        "PNG",
        0,
        0,
        canvas.width / 1.5,
        canvas.height / 1.5
      );
      
      try {
        const pdfBlob = pdf.output("blob");
        saveAs(pdfBlob, `${filename}.pdf`);
      } catch (saveError) {
        pdf.save(`${filename}.pdf`);
      }
    } catch (err) {
      console.error("Failed to export PDF:", err);
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <div className={cn("relative inline-block text-left", className)} ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={isExporting !== null}
        className="flex items-center gap-2 px-3.5 py-1.5 bg-white border border-slate-200 text-slate-600 hover:text-indigo-600 hover:border-indigo-200 hover:bg-slate-50 rounded-xl text-xs font-bold transition-all shadow-sm select-none cursor-pointer"
      >
        {isExporting ? (
          <Loader2 size={13} className="animate-spin text-indigo-500" />
        ) : (
          <Download size={13} />
        )}
        <span className="font-extrabold uppercase tracking-wide">
          {isExporting ? "Exportando..." : "Exportar"}
        </span>
        <ChevronDown size={11} className={cn("transition-transform duration-200", isOpen && "rotate-180")} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-44 rounded-xl bg-white border border-slate-200/80 shadow-lg z-50 py-1 overflow-hidden animate-in fade-in slide-in-from-top-1">
          <button
            onClick={handleExportPng}
            className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors text-left cursor-pointer"
          >
            <Image size={13} className="text-slate-400" />
            <span>Exportar como Imagem</span>
          </button>
          <button
            onClick={handleExportPdf}
            className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors text-left cursor-pointer"
          >
            <FileText size={13} className="text-slate-400" />
            <span>Exportar como PDF</span>
          </button>
        </div>
      )}
    </div>
  );
};
