/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Peças do Modo desenho no estilo draw.io / Excalidraw (RF-170 a RF-176): menu do botão direito,
 * barra de alinhamento e árvore da estrutura.
 */
import React, { useMemo, useState } from "react";
import {
  AlignStartVertical, AlignCenterVertical, AlignEndVertical, AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal,
  AlignHorizontalSpaceAround, AlignVerticalSpaceAround, ChevronRight, Lock, Search,
} from "lucide-react";
import type { MapElement, MapElementKind } from "../types";
import type { AlignMode } from "../e2emap/design";
import { cn } from "../lib/utils";

export const MenuItem: React.FC<{ label: string; hint?: string; keys?: string; onClick: () => void; disabled?: boolean; danger?: boolean }> = ({ label, hint, keys, onClick, disabled, danger }) => (
  <button role="menuitem" disabled={disabled} onClick={onClick}
    className={cn("w-full text-left px-2.5 py-1.5 rounded-lg flex items-start justify-between gap-3 disabled:opacity-40 disabled:hover:bg-transparent",
      danger ? "text-rose-700 hover:bg-rose-50" : "text-slate-700 hover:bg-slate-100")}>
    <span className="min-w-0"><span className="block text-[12px] font-semibold">{label}</span>{hint && <span className="block text-[10.5px] text-slate-500 leading-snug">{hint}</span>}</span>
    {keys && <kbd className="shrink-0 text-[10px] text-slate-400 font-mono mt-0.5">{keys}</kbd>}
  </button>
);

const ALIGN: [AlignMode, string, React.ElementType][] = [
  ["left", "Alinhar à esquerda", AlignStartVertical], ["center", "Centralizar na horizontal", AlignCenterVertical], ["right", "Alinhar à direita", AlignEndVertical],
  ["top", "Alinhar ao topo", AlignStartHorizontal], ["middle", "Centralizar na vertical", AlignCenterHorizontal], ["bottom", "Alinhar à base", AlignEndHorizontal],
];

/** Alinhar (6) e distribuir (2), como a barra "Arrange" do draw.io. */
export const AlignBar: React.FC<{ n: number; onAlign: (m: AlignMode) => void; onDistribute: (a: "h" | "v") => void }> = ({ n, onAlign, onDistribute }) => (
  <div className="flex flex-wrap gap-0.5">
    {ALIGN.map(([m, label, Icon]) => (
      <button key={m} title={label} aria-label={label} disabled={n < 2} onClick={() => onAlign(m)}
        className="h-8 w-8 rounded-lg border border-slate-200 grid place-items-center text-slate-600 hover:bg-slate-50 disabled:opacity-35"><Icon size={14} /></button>
    ))}
    <button title="Distribuir na horizontal (espaços iguais)" aria-label="Distribuir na horizontal" disabled={n < 3} onClick={() => onDistribute("h")}
      className="h-8 w-8 rounded-lg border border-slate-200 grid place-items-center text-slate-600 hover:bg-slate-50 disabled:opacity-35"><AlignHorizontalSpaceAround size={14} /></button>
    <button title="Distribuir na vertical (espaços iguais)" aria-label="Distribuir na vertical" disabled={n < 3} onClick={() => onDistribute("v")}
      className="h-8 w-8 rounded-lg border border-slate-200 grid place-items-center text-slate-600 hover:bg-slate-50 disabled:opacity-35"><AlignVerticalSpaceAround size={14} /></button>
  </div>
);

export interface MenuActions {
  copy: () => void; cut: () => void; paste: () => void; duplicate: () => void; lock: () => void; front: () => void; back: () => void;
  rename: () => void; zoom: () => void; remove: () => void; align: (m: AlignMode) => void; distribute: (a: "h" | "v") => void;
}

export const ContextMenu: React.FC<{ x: number; y: number; n: number; locked: boolean; act: MenuActions; onClose: () => void }> = ({ x, y, n, locked, act, onClose }) => {
  const run = (f: () => void) => () => { onClose(); f(); };
  return (
    <div className="absolute z-30 w-60 bg-white border border-slate-200 rounded-xl shadow-2xl p-1" style={{ left: Math.max(4, x), top: Math.max(4, y) }} role="menu"
      onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
      {n > 0 ? (
        <>
          <MenuItem label="Renomear" keys="F2" disabled={n !== 1} onClick={run(act.rename)} />
          <MenuItem label="Aproximar" hint="Entra no elemento: no Auto, mostra o nível de dentro" keys="⇧2" onClick={run(act.zoom)} />
          <div className="h-px bg-slate-100 my-1" />
          <MenuItem label="Copiar" keys="Ctrl C" onClick={run(act.copy)} />
          <MenuItem label="Recortar" keys="Ctrl X" onClick={run(act.cut)} />
          <MenuItem label="Colar" keys="Ctrl V" onClick={run(act.paste)} />
          <MenuItem label="Duplicar" keys="Ctrl D" onClick={run(act.duplicate)} />
          <div className="h-px bg-slate-100 my-1" />
          {n > 1 && <div className="px-1.5 py-1"><AlignBar n={n} onAlign={(m) => { onClose(); act.align(m); }} onDistribute={(a) => { onClose(); act.distribute(a); }} /></div>}
          <MenuItem label="Trazer para a frente" disabled={n !== 1} onClick={run(act.front)} />
          <MenuItem label="Enviar para trás" disabled={n !== 1} onClick={run(act.back)} />
          <MenuItem label={locked ? "Destravar" : "Travar"} keys="Ctrl ⇧ L" onClick={run(act.lock)} />
          <div className="h-px bg-slate-100 my-1" />
          <MenuItem label="Remover do desenho" keys="Del" danger onClick={run(act.remove)} />
        </>
      ) : (
        <MenuItem label="Colar" keys="Ctrl V" onClick={run(act.paste)} />
      )}
    </div>
  );
};

const KIND_ICON: Partial<Record<MapElementKind, string>> = { zone: "▭", layer: "▣", block: "▤", box: "▪", actor: "▫", text: "T", shape: "◇", link: "↔" };

/** Árvore da estrutura (como o painel de camadas do draw.io): pais e filhos, com busca. */
export const Outline: React.FC<{ els: MapElement[]; selIds: string[]; onPick: (id: string, add: boolean) => void }> = ({ els, selIds, onPick }) => {
  const [q, setQ] = useState("");
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const kids = useMemo(() => {
    const m = new Map<string, MapElement[]>();
    els.filter((e) => e.kind !== "spacer").forEach((e) => { const k = e.parentId || ""; (m.get(k) || m.set(k, []).get(k)!).push(e); });
    return m;
  }, [els]);
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const nq = norm(q.trim());
  const matches = (e: MapElement): boolean => !nq || norm(e.name || e.id).includes(nq) || (kids.get(e.id) || []).some(matches);
  const row = (e: MapElement, depth: number): React.ReactNode => {
    if (!matches(e)) return null;
    const ch = kids.get(e.id) || [], open = !!nq || !closed.has(e.id), sel = selIds.includes(e.id);
    return (
      <li key={e.id}>
        <div className={cn("flex items-center gap-1 h-7 rounded-md pr-1 cursor-pointer", sel ? "bg-indigo-50 text-indigo-800" : "hover:bg-slate-50 text-slate-700")}
          style={{ paddingLeft: 4 + depth * 12 }} onClick={(ev) => onPick(e.id, ev.shiftKey || ev.metaKey || ev.ctrlKey)}>
          {ch.length ? (
            <button aria-label={open ? "Recolher" : "Expandir"} onClick={(ev) => { ev.stopPropagation(); setClosed((c) => { const n = new Set(c); if (n.has(e.id)) n.delete(e.id); else n.add(e.id); return n; }); }}
              className="w-4 h-4 grid place-items-center text-slate-400"><ChevronRight size={11} className={cn("transition-transform", open && "rotate-90")} /></button>
          ) : <span className="w-4" />}
          <span className="w-3.5 text-center text-[10px] text-slate-400">{KIND_ICON[e.kind] || "·"}</span>
          <span className="truncate text-[11.5px] flex-1">{e.name || <i className="text-slate-400">{e.kind}</i>}</span>
          {e.style?.locked && <Lock size={10} className="text-slate-400 shrink-0" />}
          {!!e.categoryIds?.length && <span className="text-[9.5px] text-slate-400 shrink-0">{e.categoryIds.length}</span>}
        </div>
        {ch.length > 0 && open && <ul>{ch.map((c) => row(c, depth + 1))}</ul>}
      </li>
    );
  };
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-1.5 h-8 px-2 rounded-lg border border-slate-200 focus-within:ring-2 focus-within:ring-indigo-200">
        <Search size={12} className="text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar no desenho" className="flex-1 text-[12px] outline-none bg-transparent" />
      </label>
      <p className="text-[10.5px] text-slate-500">Clique seleciona e aproxima; Shift soma à seleção. Número = componentes do cadastro na caixa.</p>
      <ul className="-mx-1">{(kids.get("") || []).map((e) => row(e, 0))}</ul>
    </div>
  );
};
