/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import jsyaml from "js-yaml";
import {
  AlertTriangle, ArrowUp, Code2, Download, Grid2x2, History, Info, Layers, Loader2, Maximize2, Minus, Plus, Save, Tag, Workflow,
} from "lucide-react";
import type { LandscapeData } from "../types";
import { LevelMode, MapEngine, MapNode, Model, Overlay, ancestors, avatarColor, buildModel, subtree } from "../e2emap/engine";
import "../e2emap/e2emap.css";
import { ModelVersion, fetchArchitectureModel, fetchArchitectureVersions, saveArchitectureModel } from "../services/api";
import { downloadFrom } from "../services/http";
import { cn } from "../lib/utils";

const KIND_LABEL: Record<string, string> = {
  root: "Visão E2E", zone: "Zona", layer: "Macro camada", block: "Bloco", capability: "Componente", actor: "Domínio externo",
};
const KIND_COLOR: Record<string, string> = {
  root: "bg-indigo-600", zone: "bg-slate-400", layer: "bg-indigo-600", block: "bg-slate-500", capability: "bg-sky-600", actor: "bg-slate-700",
};
const LEVELS: { v: LevelMode; label: string; hint: string }[] = [
  { v: "auto", label: "Auto", hint: "O nível acompanha o zoom" },
  { v: 0, label: "0 · Camadas", hint: "Só as macro camadas" },
  { v: 1, label: "1 · Componentes", hint: "Componentes dentro das camadas" },
  { v: 2, label: "2 · Sistemas", hint: "Sistemas dentro dos componentes" },
];

const label = "text-[9.5px] font-black uppercase tracking-widest text-slate-400";

export const E2EMap: React.FC<{ data: LandscapeData; canEdit: boolean }> = ({ data, canEdit }) => {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const svgRef = React.useRef<SVGSVGElement>(null);
  const vpRef = React.useRef<SVGGElement>(null);
  const engineRef = React.useRef<MapEngine | null>(null);
  const currentText = React.useRef("");

  const [server, setServer] = React.useState<ModelVersion | null>(null);
  const [draft, setDraft] = React.useState("");
  const [model, setModel] = React.useState<Model | null>(null);
  const [loadError, setLoadError] = React.useState("");
  const [codeMsg, setCodeMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [versions, setVersions] = React.useState<ModelVersion[] | null>(null);
  const [sel, setSel] = React.useState("e2e");
  const [hlSys, setHlSys] = React.useState<string | null>(null);
  const [viewInfo, setViewInfo] = React.useState({ level: 0 as 0 | 1 | 2, zoom: 1 });
  const [overlay, setOverlay] = React.useState<Overlay>("struct");
  const [domTag, setDomTag] = React.useState<string | null>(null);
  const [level, setLevel] = React.useState<LevelMode>("auto");
  const [tab, setTab] = React.useState<"insp" | "code">("insp");

  // motor do SVG
  React.useEffect(() => {
    const eng = new MapEngine(stageRef.current!, svgRef.current!, vpRef.current!, {
      onSelect: (id, hs) => {
        setSel(id); setHlSys(hs);
        try { history.replaceState(null, "", id === "e2e" ? location.pathname + location.search : "#" + id); } catch { /* ignore */ }
      },
      onView: (v) => setViewInfo((p) => (p.level === v.level && Math.abs(p.zoom - v.zoom) < 0.005 ? p : v)),
    });
    engineRef.current = eng;
    return () => eng.dispose();
  }, []);

  // modelo do servidor
  React.useEffect(() => {
    fetchArchitectureModel()
      .then((v) => { currentText.current = v.yaml || ""; setServer(v); setDraft(v.yaml || ""); })
      .catch((e) => setLoadError(e?.message || "Não foi possível carregar o modelo E2E."));
  }, []);

  // (re)constrói quando o modelo ou o cadastro mudam
  const applyText = React.useCallback((text: string, keepView: boolean) => {
    const m = buildModel(text, data);
    setModel(m);
    engineRef.current!.setModel(m, keepView);
    return m;
  }, [data]);

  const firstBuild = React.useRef(true);
  React.useEffect(() => {
    if (!server?.yaml) return;
    try {
      applyText(currentText.current || server.yaml, !firstBuild.current);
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

  const go = (id: string, hs: string | null = null) => engineRef.current?.select(id, { hlSys: hs });

  const preview = () => {
    try {
      const m = applyText(draft, true);
      currentText.current = draft;
      setCodeMsg({ ok: true, text: `Pré-visualização aplicada: ${m.list.length} elementos, ${m.rels.length} relações. Ainda não foi salva.` });
    } catch (e: any) {
      setCodeMsg({ ok: false, text: "Não apliquei: " + (e?.reason ? `${e.reason}${e.mark ? ` (linha ${e.mark.line + 1})` : ""}` : e?.message) });
    }
  };
  const save = async () => {
    try { applyText(draft, true); } catch (e: any) { setCodeMsg({ ok: false, text: "Corrija antes de salvar: " + (e?.reason || e?.message) }); return; }
    setSaving(true);
    try {
      const v = await saveArchitectureModel(draft, server?.version ?? null, "Editado pelo portal");
      currentText.current = draft;
      setServer(v);
      setCodeMsg({ ok: true, text: `Versão ${v.version} salva.` });
      setVersions(null);
    } catch (e: any) {
      setCodeMsg({ ok: false, text: e?.message || "Falha ao salvar." });
    } finally { setSaving(false); }
  };

  const node = model?.byId.get(sel) || model?.root || null;
  const layers = model ? model.list.filter((n) => n.kind === "layer") : [];

  return (
    <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden" onKeyDown={onKey}>
      {/* cabeçalho do card */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-slate-100">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-slate-800"><Workflow size={16} className="text-indigo-600" /> Arquitetura de Redes · E2E</h2>
          <p className="text-xs text-slate-500 mt-0.5">Gerada a partir do modelo em código. Role para dar zoom, arraste para mover, clique para focar.</p>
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

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* canvas */}
        <div ref={stageRef} className="e2e-canvas relative overflow-hidden h-[62vh] min-h-[420px] xl:h-[calc(100vh-300px)] xl:min-h-[560px]" tabIndex={0} aria-label="Mapa da arquitetura">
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

        {/* inspetor */}
        <aside className="border-t xl:border-t-0 xl:border-l border-slate-100 flex flex-col min-h-0 xl:h-[calc(100vh-300px)] xl:min-h-[560px]">
          <div className="flex gap-5 px-5 border-b border-slate-100" role="tablist">
            {([["insp", "Inspetor", Info], ["code", "Código do modelo", Code2]] as const).map(([v, t, Icon]) => (
              <button key={v} role="tab" aria-selected={tab === v} onClick={() => setTab(v)}
                className={cn("h-11 flex items-center gap-1.5 border-b-2 text-[10.5px] font-black uppercase tracking-wider",
                  tab === v ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-400")}>
                <Icon size={13} /> {t}
              </button>
            ))}
          </div>

          {tab === "insp" ? (
            <div className="overflow-auto p-5 flex-1">
              {node && model ? <Inspector node={node} model={model} hlSys={hlSys} go={go} layers={layers} onEdit={() => setTab("code")} /> : <p className="text-xs text-slate-400">Carregando…</p>}
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-3 p-5 min-h-[520px]">
              <p className="text-[12px] text-slate-500 leading-relaxed">
                Este YAML é a fonte única do desenho (versão <b>{server?.version ?? "?"}</b>{server?.author ? ` por ${server.author}` : ""}).
                Os sistemas vêm do cadastro, ligados pela chave <code className="font-mono text-indigo-600">portal:</code>.
              </p>
              <div className="flex flex-wrap gap-2">
                <button onClick={preview} className="h-9 px-3 rounded-xl border border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600 hover:border-indigo-300 hover:text-indigo-600">Pré-visualizar</button>
                {canEdit && (
                  <button onClick={save} disabled={saving} className="h-9 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5">
                    {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Salvar versão
                  </button>
                )}
                <button onClick={() => downloadFrom("/api/architecture/e2e/export", "e2e.arch.yaml")} className="h-9 px-3 rounded-xl border border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600 hover:border-indigo-300 hover:text-indigo-600 flex items-center gap-1.5"><Download size={13} /> .yaml</button>
                <button onClick={() => fetchArchitectureVersions().then(setVersions)} className="h-9 px-3 rounded-xl border border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600 hover:border-indigo-300 hover:text-indigo-600 flex items-center gap-1.5"><History size={13} /> Histórico</button>
              </div>
              {versions && (
                <ul className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-40 overflow-auto text-[11px]">
                  {versions.map((v) => (
                    <li key={v.version} className="flex items-center justify-between gap-2 px-3 py-2">
                      <span><b className="font-extrabold text-slate-700">v{v.version}</b> · {v.author || "sistema"} · {v.createdAt ? new Date(v.createdAt).toLocaleString("pt-BR") : ""}<span className="block text-slate-400">{v.comment}</span></span>
                    </li>
                  ))}
                </ul>
              )}
              <textarea value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false}
                onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") preview(); }}
                className="flex-1 min-h-[300px] w-full resize-none rounded-xl bg-slate-900 text-slate-200 p-3.5 font-mono text-[11.5px] leading-[1.65] outline-none focus:ring-2 focus:ring-indigo-300 whitespace-pre"
                aria-label="Modelo YAML" />
              {codeMsg && <p className={cn("text-[11.5px] font-semibold", codeMsg.ok ? "text-slate-500" : "text-rose-700")}>{codeMsg.text}</p>}
              {!canEdit && <p className="text-[11px] text-slate-400">Seu perfil é somente leitura: você pode pré-visualizar mudanças, mas não salvar.</p>}
            </div>
          )}
        </aside>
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

const Stats: React.FC<{ n: MapNode }> = ({ n }) => (
  <div className="grid grid-cols-3 gap-2 mt-4">
    {[["Componentes", n.stats.caps, ""], ["Sistemas", n.stats.sys, ""], ["Lacunas", n.stats.gaps, "text-rose-500"]].map(([k, v, c]) => (
      <div key={String(k)} className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2">
        <span className={label}>{k}</span><b className={cn("block mt-0.5 text-xl font-black text-slate-800 tabular-nums leading-none", c)}>{v}</b>
      </div>
    ))}
  </div>
);

const Rows: React.FC<{ items: MapNode[]; go: (id: string) => void }> = ({ items, go }) => (
  <ul className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
    {items.map((c) => {
      const isC = c.kind === "capability", pct = c.stats.caps ? Math.round(((c.stats.caps - c.stats.gaps) / c.stats.caps) * 100) : 0;
      const right = isC ? (c.systems.length ? `${c.systems.length} sistema${c.systems.length > 1 ? "s" : ""}` : "lacuna") : c.kind === "actor" ? "externo" : `${c.stats.caps - c.stats.gaps}/${c.stats.caps} cobertos`;
      return (
        <li key={c.id}>
          <button onClick={() => go(c.id)} className="w-full grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 items-center px-3 py-2.5 text-left hover:bg-indigo-50">
            <b className="text-[11px] font-extrabold uppercase text-slate-700 truncate">{c.name}</b>
            <small className={cn("text-[9.5px] font-black uppercase tracking-wider whitespace-nowrap", isC && !c.systems.length ? "text-rose-500" : "text-slate-400")}>{right}</small>
            {c.kind !== "actor" && <span className="col-span-2 h-1 rounded bg-slate-100 overflow-hidden"><i className="block h-full bg-indigo-600 rounded" style={{ width: `${isC ? (c.systems.length ? 100 : 0) : pct}%` }} /></span>}
          </button>
        </li>
      );
    })}
  </ul>
);

const Inspector: React.FC<{ node: MapNode; model: Model; hlSys: string | null; go: (id: string, hs?: string | null) => void; layers: MapNode[]; onEdit: () => void }> = ({ node, model, hlSys, go, layers, onEdit }) => {
  const kids = (node.children || []).filter((c) => !c.spacer);
  const inside = new Set(subtree(node).map((x) => x.id));
  const rels = model.rels.filter((r) => inside.has(r.from) !== inside.has(r.to));
  const yamlOf = () => {
    const o: Record<string, unknown> = {};
    (["id", "kind", "name", "desc", "at", "grid", "span", "rows", "portal"] as const).forEach((k) => { if ((node as any)[k] !== undefined) o[k] = (node as any)[k]; });
    if (node.children) o.children = kids.map((c) => c.id);
    return jsyaml.dump(o, { lineWidth: 80, flowLevel: 1 }).trim();
  };

  return (
    <div>
      <div className="flex gap-3 items-start">
        <div className={cn("w-9 h-9 rounded-xl grid place-items-center text-white font-black text-sm shrink-0", KIND_COLOR[node.kind])}>
          {node.kind === "root" ? <Workflow size={17} /> : node.kind[0].toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="text-[9.5px] font-black uppercase tracking-widest text-indigo-600">{KIND_LABEL[node.kind]}</div>
          <h3 className="text-[17px] leading-tight font-black uppercase tracking-tight text-slate-800 break-words">{node.name}</h3>
        </div>
      </div>
      {node.kind === "root" && <p className="mt-3 text-[12.5px] text-slate-500 leading-relaxed">O desenho inteiro sai do modelo em código. Use os níveis 0, 1 e 2 no topo do mapa ou o zoom para ir de camadas a sistemas.</p>}
      {node.desc && <p className="mt-3 text-[12.5px] text-slate-500 leading-relaxed">{node.desc}</p>}
      {node.kind !== "capability" && node.kind !== "actor" && <Stats n={node} />}

      {node.kind === "capability" && (
        <>
          <div className="flex justify-between mt-5 mb-2"><span className={label}>Sistemas no cadastro</span><span className={label}>{node.systems.length}</span></div>
          {node.systems.length ? (
            <ul className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
              {node.systems.map((s) => (
                <li key={s.name} className={cn("grid grid-cols-[24px_minmax(0,1fr)] gap-x-2.5 gap-y-1 items-center px-3 py-2.5", s.name === hlSys && "bg-indigo-50")}>
                  <span className="w-6 h-6 rounded-md grid place-items-center text-white text-[10px] font-black" style={{ background: avatarColor(s.name) }}>{s.name[0]?.toUpperCase()}</span>
                  <span className="text-[11px] font-extrabold uppercase text-slate-800 break-words">{s.name}</span>
                  <span className="col-start-2 flex flex-wrap gap-1">
                    {s.tags.length ? s.tags.map((t) => (
                      <span key={t} className={cn("text-[8.5px] font-black uppercase tracking-wider px-1.5 py-[3px] rounded-[5px]", /^obsolet/i.test(t) ? "bg-rose-50 text-rose-700" : "bg-indigo-50 text-indigo-700")}>{t}</span>
                    )) : <span className="text-[8.5px] font-black uppercase tracking-wider px-1.5 py-[3px] rounded-[5px] bg-slate-100 text-slate-400">sem tags</span>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="border border-dashed border-rose-300 bg-rose-50 rounded-xl p-3 text-[12px] text-rose-800">
              {node.missingPortal.length
                ? <>A categoria <b>{node.missingPortal.join(", ")}</b> não existe no cadastro. Ajuste a chave <code>portal:</code> ou cadastre a categoria.</>
                : node.portal ? "Nenhum sistema cadastrado nesta categoria. É uma lacuna da arquitetura." : "Esta caixa ainda não tem categoria no cadastro (falta a chave portal:)."}
            </div>
          )}
          {node.portal && <p className="mt-2 text-[11px] text-slate-400">Categoria no cadastro: <b className="text-slate-500">{([] as string[]).concat(node.portal as any).join(" · ")}</b></p>}
        </>
      )}

      {node.kind === "root" ? (
        <><div className="flex justify-between mt-5 mb-2"><span className={label}>Macro camadas</span><span className={label}>{layers.length}</span></div><Rows items={layers} go={go} /></>
      ) : kids.length > 0 && node.kind !== "capability" ? (
        <><div className="flex justify-between mt-5 mb-2"><span className={label}>{node.kind === "zone" ? "Conteúdo" : "Componentes e blocos"}</span><span className={label}>{kids.length}</span></div><Rows items={kids} go={go} /></>
      ) : null}

      {rels.length > 0 && (
        <>
          <div className="flex justify-between mt-5 mb-2"><span className={label}>Relações</span><span className={label}>{rels.length}</span></div>
          <ul className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
            {rels.map((r) => {
              const out = inside.has(r.from), o = model.byId.get(out ? r.to : r.from)!;
              return (
                <li key={r.i}>
                  <button onClick={() => go(o.id)} className="w-full grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center px-3 py-2.5 text-left hover:bg-indigo-50">
                    <b className="text-[11px] font-extrabold uppercase text-slate-700 truncate">{r.both ? "↔" : out ? "→" : "←"} {o.name}</b>
                    <small className="text-[9.5px] font-black uppercase tracking-wider text-slate-400 text-right">{r.label || "—"}</small>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {node.kind !== "root" && (
        <>
          <div className="flex justify-between mt-5 mb-2"><span className={label}>No código</span><span className={label}>id: {node.id}</span></div>
          <pre className="bg-slate-900 text-slate-300 rounded-xl p-3 font-mono text-[11px] leading-relaxed overflow-auto whitespace-pre">{yamlOf()}</pre>
          <div className="flex flex-wrap gap-2 mt-2.5">
            <button onClick={onEdit} className="h-8 px-3 rounded-lg border border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600 hover:border-indigo-300 hover:text-indigo-600">Ver no código</button>
            {node.parent && node.parent.kind !== "root" && (
              <button onClick={() => go(node.parent!.id)} className="h-8 px-3 rounded-lg border border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600 hover:border-indigo-300 hover:text-indigo-600">↑ {node.parent.name}</button>
            )}
          </div>
        </>
      )}
      {node.kind === "root" && <p className="mt-4 text-[11px] text-slate-400">Esc sobe um nível · + e − dão zoom · 0 ajusta à tela.</p>}
    </div>
  );
};
