/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Árvore "Macro camadas" da barra lateral quando a página inicial (mapa E2E) está aberta:
 * macro camada → blocos e componentes. Clicar leva o mapa até o elemento.
 */
import React from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { MapNode } from "../e2emap/engine";
import { ancestors } from "../e2emap/engine";
import { e2eBridge, useE2EBridge } from "../e2emap/bridge";
import { cn } from "../lib/utils";

const kids = (n: MapNode) => (n.children || []).filter((c) => !c.spacer);

const badge = (n: MapNode) => {
  if (n.kind === "capability") return n.systems.length ? String(n.systems.length) : "0";
  if (n.kind === "actor") return "ext";
  return `${n.stats.caps - n.stats.gaps}/${n.stats.caps}`;
};

const Row: React.FC<{ n: MapNode; depth: number; sel: string; open: Set<string>; toggle: (id: string) => void; onPick: () => void }> = ({ n, depth, sel, open, toggle, onPick }) => {
  const children = kids(n).filter((c) => c.kind !== "zone");
  const hasKids = children.length > 0 && n.kind !== "capability";
  const isOpen = open.has(n.id);
  const gap = n.kind === "capability" && !n.systems.length;
  return (
    <li>
      <div className={cn("flex items-center rounded-lg pr-1 group",
        sel === n.id ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900")}
        style={{ paddingLeft: 4 + depth * 10 }}>
        {hasKids ? (
          <button onClick={() => toggle(n.id)} aria-label={isOpen ? "Recolher" : "Expandir"} aria-expanded={isOpen}
            className="w-5 h-6 grid place-items-center text-slate-400 hover:text-slate-700 shrink-0">
            {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          </button>
        ) : <span className={cn("w-5 h-6 grid place-items-center shrink-0")}><i className={cn("w-1.5 h-1.5 rounded-full", gap ? "bg-rose-300" : "bg-indigo-300")} /></span>}
        <button onClick={() => { e2eBridge.go(n.id); if (hasKids && !isOpen) toggle(n.id); onPick(); }} title={n.name}
          className={cn("flex-1 min-w-0 text-left py-1.5 truncate",
            n.kind === "layer" ? "text-[11px] font-extrabold" : n.kind === "block" ? "text-[10.5px] font-bold uppercase tracking-wide" : "text-[10.5px] font-semibold")}>
          {n.name}
        </button>
        <span className={cn("ml-1 text-[9px] font-mono px-1.5 py-0.5 rounded shrink-0", gap ? "bg-rose-50 text-rose-500" : "bg-slate-100 text-slate-400")}>{badge(n)}</span>
      </div>
      {hasKids && isOpen && (
        <ul className="space-y-0.5 mt-0.5">
          {children.map((c) => <Row key={c.id} n={c} depth={depth + 1} sel={sel} open={open} toggle={toggle} onPick={onPick} />)}
        </ul>
      )}
    </li>
  );
};

export const E2ELayerTree: React.FC<{ onPick?: () => void }> = ({ onPick = () => {} }) => {
  const { model, sel, empty } = useE2EBridge();
  const [open, setOpen] = React.useState<Set<string>>(new Set());

  // abre o caminho até o elemento selecionado no mapa
  React.useEffect(() => {
    const n = model?.byId.get(sel);
    if (!n) return;
    const path = ancestors(n).map((a) => a.id);
    if (path.length) setOpen((prev) => (path.every((id) => prev.has(id)) ? prev : new Set([...prev, ...path])));
  }, [model, sel]);

  if (!model) return <p className="px-2.5 py-2 text-[11px] text-slate-400">{empty ? "Nenhuma camada cadastrada. Importe uma planilha." : "Carregando o mapa…"}</p>;
  const layers = model.list.filter((n) => n.kind === "layer");
  const toggle = (id: string) => setOpen((prev) => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });

  return (
    <ul className="space-y-0.5" aria-label="Macro camadas do mapa E2E">
      {layers.map((l) => <Row key={l.id} n={l} depth={0} sel={sel} open={open} toggle={toggle} onPick={onPick} />)}
    </ul>
  );
};
