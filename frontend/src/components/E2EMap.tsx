/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { AlertTriangle, ArrowUp, Grid2x2, Layers, Loader2, Maximize2, Minus, Plus, Tag, Workflow } from "lucide-react";
import type { LandscapeData } from "../types";
import { LevelMode, MapEngine, Model, Overlay, ancestors, buildModel } from "../e2emap/engine";
import { e2eBridge } from "../e2emap/bridge";
import "../e2emap/e2emap.css";
import { ModelVersion, fetchArchitectureModel } from "../services/api";
import { cn } from "../lib/utils";

const LEVELS: { v: LevelMode; label: string; hint: string }[] = [
  { v: "auto", label: "Auto", hint: "O nível acompanha o zoom" },
  { v: 0, label: "0 · Camadas", hint: "Só as macro camadas" },
  { v: 1, label: "1 · Componentes", hint: "Componentes dentro das camadas" },
  { v: 2, label: "2 · Sistemas", hint: "Sistemas dentro dos componentes" },
];

/** Mapa navegável (somente leitura). O código do modelo é editado em Editar → Mapa E2E. */
export const E2EMap: React.FC<{ data: LandscapeData }> = ({ data }) => {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const svgRef = React.useRef<SVGSVGElement>(null);
  const vpRef = React.useRef<SVGGElement>(null);
  const engineRef = React.useRef<MapEngine | null>(null);

  const [server, setServer] = React.useState<ModelVersion | null>(null);
  const [model, setModel] = React.useState<Model | null>(null);
  const [loadError, setLoadError] = React.useState("");
  const [sel, setSel] = React.useState("e2e");
  const [viewInfo, setViewInfo] = React.useState({ level: 0 as 0 | 1 | 2, zoom: 1 });
  const [overlay, setOverlay] = React.useState<Overlay>("struct");
  const [domTag, setDomTag] = React.useState<string | null>(null);
  const [level, setLevel] = React.useState<LevelMode>("auto");

  // motor do SVG
  React.useEffect(() => {
    const eng = new MapEngine(stageRef.current!, svgRef.current!, vpRef.current!, {
      onSelect: (id) => {
        setSel(id);
        e2eBridge.publish({ sel: id });
        try { history.replaceState(null, "", id === "e2e" ? location.pathname + location.search : "#" + id); } catch { /* ignore */ }
      },
      onView: (v) => setViewInfo((p) => (p.level === v.level && Math.abs(p.zoom - v.zoom) < 0.005 ? p : v)),
    });
    engineRef.current = eng;
    e2eBridge.register((id) => eng.select(id));
    return () => { e2eBridge.register(null); e2eBridge.publish({ model: null, sel: "e2e" }); eng.dispose(); };
  }, []);

  // modelo do servidor
  React.useEffect(() => {
    fetchArchitectureModel()
      .then(setServer)
      .catch((e) => setLoadError(e?.message || "Não foi possível carregar o modelo E2E."));
  }, []);

  // (re)constrói quando o modelo ou o cadastro mudam
  const applyText = React.useCallback((text: string, keepView: boolean) => {
    const m = buildModel(text, data);
    setModel(m);
    engineRef.current!.setModel(m, keepView);
    e2eBridge.publish({ model: m });
    return m;
  }, [data]);

  const firstBuild = React.useRef(true);
  React.useEffect(() => {
    if (!server?.yaml) return;
    try {
      applyText(server.yaml, !firstBuild.current);
      if (firstBuild.current) {
        firstBuild.current = false;
        const id = decodeURIComponent(location.hash.slice(1));
        if (id && engineRef.current?.M?.byId.has(id)) setTimeout(() => engineRef.current!.select(id), 200);
      }
    } catch (e: any) { setLoadError(e?.message || String(e)); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server, data]);


  // domínio padrão = primeira tag
  React.useEffect(() => { if (!domTag && data.tags.length) setDomTag(data.tags[0].id); }, [data.tags, domTag]);
  React.useEffect(() => { engineRef.current?.setOverlay(overlay, domTag); }, [overlay, domTag, model]);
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
          <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-slate-800"><Workflow size={16} className="text-indigo-600" /> Arquitetura de Redes · E2E</h2>
          <p className="text-xs text-slate-500 mt-0.5 hidden 2xl:block">Role para dar zoom, arraste para mover, clique para focar. A lista completa está em Macro camadas, à esquerda.</p>
        </div>
        <div className="flex flex-wrap gap-2 w-full lg:w-auto">
          <div className="flex gap-0.5 bg-slate-50 border border-slate-200 rounded-xl p-[3px] overflow-x-auto max-w-full" role="group" aria-label="Nível de detalhe">
            {LEVELS.map((l) => (
              <button key={String(l.v)} title={l.hint} aria-pressed={level === l.v} onClick={() => setLevel(l.v)}
                className={cn("h-8 px-3 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all",
                  level === l.v ? "bg-indigo-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-800")}>
                {l.label}
              </button>
            ))}
          </div>
          <div className="flex gap-0.5 bg-slate-50 border border-slate-200 rounded-xl p-[3px] overflow-x-auto max-w-full" role="group" aria-label="Camada de leitura">
            {([["struct", "Estrutura", Layers], ["cover", "Cobertura", Grid2x2], ["obs", "Obsolescência", AlertTriangle], ["dom", "Domínio", Tag]] as const).map(([v, t, Icon]) => (
              <button key={v} aria-pressed={overlay === v} onClick={() => setOverlay(v)}
                className={cn("h-8 px-3 rounded-lg text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap transition-all",
                  overlay === v ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-800")}>
                <Icon size={13} /> {t}
              </button>
            ))}
          </div>
          {overlay === "dom" && (
            <div className="flex flex-wrap gap-1 w-full" role="group" aria-label="Domínio">
              {data.tags.map((t) => (
                <button key={t.id} aria-pressed={domTag === t.id} onClick={() => setDomTag(t.id)}
                  className={cn("h-7 px-2.5 rounded-lg border text-[9.5px] font-black uppercase tracking-wider",
                    domTag === t.id ? "bg-indigo-600 border-indigo-600 text-white" : "bg-white border-slate-200 text-slate-500")}>
                  {t.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div>
        {/* canvas: ocupa toda a largura; a navegação por lista fica em Macro camadas, na barra lateral */}
        <div ref={stageRef} className="e2e-canvas relative overflow-hidden h-[68vh] min-h-[420px] lg:h-[calc(100vh-280px)] lg:min-h-[480px]" tabIndex={0} aria-label="Mapa da arquitetura">
          <svg ref={svgRef} className="e2e-svg absolute inset-0 w-full h-full" role="img" aria-label="Mapa navegável da arquitetura E2E">
            <defs>
              <marker id="e2e-ah" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#818cf8" /></marker>
              <marker id="e2e-ahp" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#4338ca" /></marker>
            </defs>
            <g ref={vpRef} />
          </svg>

          {!model && (
            <div className="absolute inset-0 grid place-items-center text-slate-400 text-xs font-semibold px-6 text-center">
              {loadError ? <span className="text-rose-600">{loadError}</span> : <Loader2 className="animate-spin" />}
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

          {/* nível atual */}
          <div className="absolute left-3 bottom-3 flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl h-8 px-2.5 text-[9.5px] font-black uppercase tracking-widest text-slate-400">
            <span className="flex gap-[3px]">{[0, 1, 2].map((i) => <i key={i} className={cn("w-3.5 h-1 rounded-sm", i <= viewInfo.level ? "bg-indigo-600" : "bg-slate-200")} />)}</span>
            Nível <b className="text-slate-700">{viewInfo.level}</b>
            <span className="hidden sm:inline">· {["Camadas", "Componentes", "Sistemas"][viewInfo.level]}{level !== "auto" ? " (fixo)" : ""}</span>
          </div>
          <Legend overlay={overlay} tag={data.tags.find((t) => t.id === domTag)?.name} />
        </div>

      </div>
    </section>
  );
};

const Legend: React.FC<{ overlay: Overlay; tag?: string }> = ({ overlay, tag }) => {
  if (overlay === "struct") return null;
  const sw = (style: React.CSSProperties) => <i className="inline-block w-3 h-3 rounded-[3px] align-[-2px]" style={style} />;
  const items: [React.CSSProperties, string][] =
    overlay === "cover" ? [[{ border: "1.5px dashed #f43f5e" }, "0"], [{ background: "#c7d2fe" }, "1"], [{ background: "#818cf8" }, "2–3"], [{ background: "#6366f1" }, "4–6"], [{ background: "#4f46e5" }, "7+"]]
      : overlay === "obs" ? [[{ background: "#10b981" }, "nenhum"], [{ background: "#f59e0b" }, "parte"], [{ background: "#f43f5e" }, "todos"], [{ background: "#f1f5f9", border: "1px solid #e2e8f0" }, "sem sistema"]]
        : [[{ background: "#1e293b" }, "atende"], [{ background: "#f1f5f9", border: "1px solid #e2e8f0" }, "não atende"]];
  const title = overlay === "cover" ? "Densidade de sistemas" : overlay === "obs" ? "Obsoletos" : `Domínio ${tag || ""}`;
  return (
    <div className="absolute right-3 bottom-16 sm:bottom-3 hidden md:flex items-center gap-2 bg-white border border-slate-200 rounded-xl h-8 px-2.5 text-[9.5px] font-black uppercase tracking-widest text-slate-400">
      {title} {items.map(([s, t]) => <span key={t} className="flex items-center gap-1">{sw(s)}{t}</span>)}
    </div>
  );
};
