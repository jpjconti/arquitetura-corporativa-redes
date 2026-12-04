/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { Maximize2, Minimize2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface MermaidViewerProps {
  chart: string;
  className?: string;
}

export const MermaidViewer: React.FC<MermaidViewerProps> = ({ chart, className }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      themeVariables: {
        primaryColor: '#eef2ff',
        primaryTextColor: '#334155',
        primaryBorderColor: '#c7d2fe',
        lineColor: '#818cf8',
        secondaryColor: '#f1f5f9',
        tertiaryColor: '#fff',
      },
      fontFamily: '"Inter", sans-serif',
      securityLevel: 'loose',
    });
  }, []);

  useEffect(() => {
    const renderChart = async () => {
      try {
        setError(null);
        if (containerRef.current && chart) {
          const id = `mermaid-svg-${Math.random().toString(36).substring(2, 9)}`;
          const { svg } = await mermaid.render(id, chart);
          setSvgContent(svg);
        } else {
          setSvgContent('');
        }
      } catch (err: any) {
        console.error('Mermaid render error:', err);
        setError(err?.message || 'Error rendering diagram');
        setSvgContent('');
      }
    };

    renderChart();
  }, [chart]);

  const DiagramContent = (
    <div className="relative w-full h-full flex flex-col items-center justify-center min-h-[300px]">
       {error ? (
         <div className="p-4 bg-rose-50 text-rose-600 rounded-xl border border-rose-200 text-sm font-medium">
           Failed to render diagram
         </div>
       ) : svgContent ? (
         <div 
           className="w-full flex-1 flex items-center justify-center overflow-auto p-4 [&>svg]:max-w-full [&>svg]:h-auto"
           dangerouslySetInnerHTML={{ __html: svgContent }} 
         />
       ) : (
         <div className="text-slate-400 text-sm">No architecture diagram defined</div>
       )}
    </div>
  );

  return (
    <>
      <div 
        ref={containerRef}
        className={cn("bg-white border border-slate-200 rounded-2xl relative group/mermaid overflow-hidden", className)}
      >
        <button
          onClick={() => setIsFullscreen(true)}
          className="absolute top-4 right-4 z-10 p-2 bg-white/80 backdrop-blur border border-slate-200 text-slate-500 rounded-lg hover:text-indigo-600 hover:border-indigo-200 shadow-sm opacity-0 group-hover/mermaid:opacity-100 transition-all"
        >
          <Maximize2 size={16} />
        </button>
        {DiagramContent}
      </div>

      <AnimatePresence>
        {isFullscreen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 md:p-8"
          >
            <motion.div
               initial={{ scale: 0.95, opacity: 0 }}
               animate={{ scale: 1, opacity: 1 }}
               exit={{ scale: 0.95, opacity: 0 }}
               className="bg-white rounded-2xl shadow-xl w-full h-full max-h-full flex flex-col overflow-hidden relative"
            >
              <div className="absolute top-4 right-4 z-10">
                <button
                  onClick={() => setIsFullscreen(false)}
                  className="p-2 bg-slate-100 text-slate-500 rounded-lg hover:text-slate-800 hover:bg-slate-200 transition-all"
                >
                  <Minimize2 size={20} />
                </button>
              </div>
              <div className="flex-1 overflow-auto bg-slate-50/50 p-8 flex items-center justify-center">
                 {error ? (
                   <div className="p-4 bg-rose-50 text-rose-600 rounded-xl border border-rose-200">
                     {error}
                   </div>
                 ) : svgContent ? (
                   <div 
                     className="w-full h-full flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-full"
                     dangerouslySetInnerHTML={{ __html: svgContent }} 
                   />
                 ) : null}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
