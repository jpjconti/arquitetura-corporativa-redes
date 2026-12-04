/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { ArrowUp, Maximize2, Minus, Plus, Workflow } from "lucide-react";
import type { LandscapeData } from "../types";
import { LevelMode, MapEngine, Model, ancestors, buildModel } from "../e2emap/engine";
import { e2eBridge } from "../e2emap/bridge";
import "../e2emap/e2emap.css";
import { cn } from "../lib/utils";

const LEVELS: { v: LevelMode; label: string; hint: string }[] = [
  { v: "auto", label: "Auto", hint: "O nível acompanha o zoom" },
  { v: 0, label: "0 · Camadas", hint: "Só as macro camadas" },
  { v: 1, label: "1 · Componentes", hint: "Componentes dentro das camadas" },
  { v: 2, label: "2 · Sistemas", hint: "Sistemas dentro dos componentes" },
];

interface Props {
  data: LandscapeData;
  /** clique num sistema (nível 2): abre a ficha */
  onSystem?: (toolId: string) => void;
  /** componente selecionado mudou (id da categoria ou null) */
  onSelectComponent?: (categoryId: string | null) => void;
  /** sobreposto ao canvas, no canto inferior direito (ex.: ações de edição) */
  overlay?: React.ReactNode;
  /** botões extras no cabeçalho (ex.: Modo desenho, só admin) */
  actions?: React.ReactNode;
}

/** Mapa navegável desenhado a partir do cadastro (RF-113). Sem cadastro, mostra como começar. */
export const E2EMap: React.FC<Props> = ({ data, onSystem, onSelectComponent, overlay, actions }) => {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const svgRef = React.useRef<SVGSVGElement>(null);
  const vpRef = React.useRef<SVGGElement>(null);
  const engineRef = React.useRef<MapEngine | null>(null);
  const cb = React.useRef({ onSystem, onSelectComponent });
  cb.current = { onSystem, onSelectComponent };

  const [model, setModel] = React.useState<Model | null>(null);
  const [sel, setSel] = React.useState("e2e");
  const [viewInfo, setViewInfo] = React.useState({ level: 0 as 0 | 1 | 2, zoom: 1 });
  const [level, setLevel] = React.useState<LevelMode>("auto");
  const title = data.settings?.projectName || "Arquitetura";
  const empty = !data.groups.length;

  // motor do SVG
  React.useEffect(() => {
    const eng = new MapEngine(stageRef.current!, svgRef.current!, vpRef.current!, {
      onSelect: (id) => {
        setSel(id);
        e2eBridge.publish({ sel: id });
        const n = eng.M?.byId.get(id);
        cb.current.onSelectComponent?.(n?.categoryId || null);
        try { history.replaceState(null, "", id === "e2e" ? location.pathname + location.search : "#" + id); } catch { /* ignore */ }
      },
      onView: (v) => setViewInfo((p) => (p.level === v.level && Math.abs(p.zoom - v.zoom) < 0.005 ? p : v)),
      onSystem: (toolId) => cb.current.onSystem?.(toolId),
    });
    engineRef.current = eng;
    e2eBridge.register((id) => eng.select(id));
    return () => { e2eBridge.register(null); e2eBridge.publish({ model: null, sel: "e2e" }); eng.dispose(); };
  }, []);

  // (re)constrói o desenho quando o cadastro muda; mantém a câmera depois do primeiro desenho
  const firstBuild = React.useRef(true);
  React.useEffect(() => {
    if (empty) { setModel(null); e2eBridge.publish({ model: null, empty: true }); return; }
    const m = buildModel(data, title);
    setModel(m);
    engineRef.current!.setModel(m, !firstBuild.current);
    e2eBridge.publish({ model: m, empty: false });
    if (firstBuild.current) {
      firstBuild.current = false;
      const id = decodeURIComponent(location.hash.slice(1));
      if (id && m.byId.has(id)) setTimeout(() => engineRef.current!.select(id), 200);
    }
  }, [data, title, empty]);

  React.useEffect(() => { engineRef.current?.setLevel(level); }, [level]);

  // Esc sobe um nível quando o foco está no mapa
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).matches("input,textarea,select")) return;
    const eng = engineRef.current!;
    if (e.key === "Escape") eng.goUp();
    else if (e.key === "+" || e.key === "=") eng.zoomCenter(1.5);
    else if (e.key === "-") eng.zoomCenter(1 / 1.5);
    else if (e.key === "0") eng.fitAll();
  };

  const go = (id: string) => engineRef.current?.select(id);
  const node = model?.byId.get(sel) || model?.root || null;

  return (
    <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden" onKeyDown={onKey}>
      {/* cabeçalho do card */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-slate-100">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-slate-800"><Workflow size={16} className="text-indigo-600" /> <span className="truncate">{title} · Mapa</span></h2>
          <p className="text-xs text-slate-500 mt-0.5 hidden xl:block">Role para dar zoom, arraste para mover, clique para focar.</p>
        </div>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <div className="flex gap-0.5 bg-slate-50 border border-slate-200 rounded-xl p-[3px] overflow-x-auto max-w-full" role="group" aria-label="Nível de detalhe">
            {LEVELS.map((l) => (
              <button key={String(l.v)} title={l.hint} aria-pressed={level === l.v} onClick={() => setLevel(l.v)}
                className={cn("h-8 px-3 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all",
                  level === l.v ? "bg-indigo-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-800")}>
                {l.label}
              </button>
            ))}
          </div>
          {actions}
        </div>
      </div>

      <div>
        {/* canvas: ocupa toda a largura; a navegação por lista fica em Macro camadas, na barra lateral */}
        <div ref={stageRef} className="e2e-canvas relative overflow-hidden h-[min(calc(100svh-200px),125vw)] min-h-[360px] md:h-[calc(100svh-220px)] md:min-h-[480px] lg:h-[calc(100vh-250px)] lg:min-h-[520px]" tabIndex={0} aria-label="Mapa da arquitetura">
          <svg ref={svgRef} className="e2e-svg absolute inset-0 w-full h-full" role="img" aria-label="Mapa navegável da arquitetura E2E">
            <g ref={vpRef} />
          </svg>

          {empty && (
            <div className="absolute inset-0 grid place-items-center px-6 text-center">
              <div className="max-w-md">
                <p className="text-sm font-extrabold text-slate-700">Nenhuma camada cadastrada ainda</p>
                <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                  O mapa é desenhado a partir da planilha. No cabeçalho, abra <b>Planilha</b>, baixe o <b>modelo vazio</b>,
                  preencha camadas, componentes e sistemas e use <b>Importar planilha</b>.
                </p>
              </div>
            </div>
          )}

          {/* trilha */}
          {model && node && (
            <nav className="absolute left-3 top-3 right-3 sm:right-56 flex flex-wrap items-center gap-0.5 bg-white/90 backdrop-blur border border-slate-200 rounded-xl p-[3px] w-fit max-w-[calc(100%-24px)]" aria-label="Trilha">
              {[...ancestors(node).reverse(), node].filter((x) => x.kind !== "zone" || x === node).map((p, i, arr) => (
                <React.Fragment key={p.id}>
                  {i > 0 && <span className="text-slate-300 text-xs">›</span>}
                  <button onClick={() => go(p.id)} aria-current={i === arr.length - 1}
                    className={cn("h-7 px-2 rounded-lg text-[10px] font-black uppercase tracking-wide truncate max-w-[200px]",
                      i === arr.length - 1 ? "bg-indigo-50 text-indigo-700" : "text-slate-400 hover:text-indigo-600 hover:bg-indigo-50")}>
                    {p.kind === "root" ? "E2E" : p.name}
                  </button>
                </React.Fragment>
              ))}
            </nav>
          )}

          {/* zoom */}
          <div className="absolute right-3 top-3 hidden sm:flex items-center gap-0.5 bg-white border border-slate-200 rounded-xl p-[3px] shadow-sm">
            <button className="w-8 h-7 grid place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Afastar" onClick={() => engineRef.current?.zoomCenter(1 / 1.8)}><Minus size={14} /></button>
            <span className="px-2 font-mono text-[10.5px] font-bold text-indigo-600 border-x border-slate-200 min-w-[52px] text-center">{Math.round(viewInfo.zoom * 100)}%</span>
            <button className="w-8 h-7 grid place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Aproximar" onClick={() => engineRef.current?.zoomCenter(1.8)}><Plus size={14} /></button>
            <button className="w-8 h-7 grid place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Ajustar à tela" onClick={() => engineRef.current?.fitAll()}><Maximize2 size={13} /></button>
            <button className="h-7 px-2 rounded-lg text-[10.5px] font-extrabold text-slate-500 hover:bg-slate-100 flex items-center gap-1" aria-label="Subir um nível" onClick={() => engineRef.current?.goUp()}><ArrowUp size={12} /> Nível</button>
          </div>
          <div className="absolute right-3 bottom-3 flex sm:hidden items-center gap-0.5 bg-white border border-slate-200 rounded-xl p-[3px] shadow-sm">
            <button className="w-11 h-10 grid place-items-center rounded-lg text-slate-500" aria-label="Afastar" onClick={() => engineRef.current?.zoomCenter(1 / 1.8)}><Minus size={16} /></button>
            <button className="w-11 h-10 grid place-items-center rounded-lg text-slate-500" aria-label="Aproximar" onClick={() => engineRef.current?.zoomCenter(1.8)}><Plus size={16} /></button>
            <button className="w-11 h-10 grid place-items-center rounded-lg text-slate-500" aria-label="Ajustar à tela" onClick={() => engineRef.current?.fitAll()}><Maximize2 size={15} /></button>
          </div>

          {overlay && <div className="absolute right-3 bottom-16 sm:bottom-3 sm:right-3 z-10">{overlay}</div>}

          {/* nível atual */}
          <div className="absolute left-3 bottom-3 flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl h-8 px-2.5 text-[9.5px] font-black uppercase tracking-widest text-slate-400">
            <span className="flex gap-[3px]">{[0, 1, 2].map((i) => <i key={i} className={cn("w-3.5 h-1 rounded-sm", i <= viewInfo.level ? "bg-indigo-600" : "bg-slate-200")} />)}</span>
            Nível <b className="text-slate-700">{viewInfo.level}</b>
            <span className="hidden sm:inline">· {["Camadas", "Componentes", "Sistemas"][viewInfo.level]}{level !== "auto" ? " (fixo)" : ""}</span>
          </div>
        </div>

      </div>
    </section>
  );
};

