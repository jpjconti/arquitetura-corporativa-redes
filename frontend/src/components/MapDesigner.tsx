/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Modo desenho (RF-150 a RF-156), só administrador: desenhar camadas, inserir módulos e sistemas,
 * mover/redimensionar caixas, editar textos e cores, molduras, formas livres e conexões.
 * Cada mudança grava no cadastro (camada/módulo novos viram camada/componente) e no desenho
 * (`mapElements`); desfazer/refazer na sessão e versões salvas no servidor.
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  MousePointer2, Layers, Box, Boxes, SquareDashed, Type, Square, Circle, Minus, MoveRight, Spline,
  Undo2, Redo2, Save, History, ZoomIn, ZoomOut, Maximize2, X, Trash2, Plus, ArrowUpToLine, ArrowDownToLine, Link2,
  CopyPlus, Lock, Unlock, Download, Upload, ListTree, SlidersHorizontal, Magnet, Focus, PanelRightClose, PanelRightOpen,
} from "lucide-react";
import { AlignBar, ContextMenu, MenuItem, Outline } from "./DesignerParts";
import type { Category, Group, LandscapeData, MapElement, MapElementKind, MapStyle } from "../types";
import { buildModel, renderStatic, linkGeom, zoomLevels, freezeTypography, FREE, type Box as R } from "../e2emap/engine";
import {
  materialize, moveMany, setRect, setPoint, reparent, removeEls, containerAt, groupFor, descendants, boxOf,
  freeze, bringToFront, sendToBack, uid, snap, lineBox, copyEls, pasteEls, alignEls, distributeEls, sameSize, resizable, resizeAll, smartSnap, unionBox,
  type AlignMode, type Guide,
} from "../e2emap/design";
import { toDrawio, fromDrawio, toSvg, svgToPng, download } from "../e2emap/interop";
import { listMapVersions, restoreMapVersion, saveMapVersion, type MapVersionRow } from "../services/api";
import { cn } from "../lib/utils";
import { e2eBridge } from "../e2emap/bridge";
import "../e2emap/e2emap.css";

type Level = 0 | 1 | 2;
type LevelMode = Level | "auto";
/** chaves de estilo editadas em cada nível: o nível 0 tem cores e fonte próprias; no nível 2 o
 * módulo usa as cores do nível 1 e as etiquetas de sistema têm fundo, texto e fonte próprios */
const LEVEL_KEYS: Record<Level, { fill: keyof MapStyle; stroke: keyof MapStyle; color: keyof MapStyle; size: keyof MapStyle }> = {
  0: { fill: "ovFill", stroke: "ovStroke", color: "ovColor", size: "ovSize" },
  1: { fill: "fill", stroke: "stroke", color: "color", size: "size" },
  2: { fill: "fill", stroke: "stroke", color: "color", size: "size" },
};
const LEVEL_NAMES = ["Camadas", "Componentes", "Sistemas"];
/** no nível 0 só aparecem camadas, molduras, barramento e elementos livres */
const visibleAt = (lvl: Level, kind: string, spine?: boolean) =>
  lvl !== 0 || kind === "zone" || kind === "layer" || !!spine;
type Tool = "select" | "layer" | "box" | "block" | "zone" | "text" | "rect" | "ellipse" | "line" | "arrow" | "link";
type Drag =
  | { t: "pan"; sx: number; sy: number; vx: number; vy: number }
  | { t: "move"; id: string; ids: string[]; sx: number; sy: number; moved: boolean; box: R | null; others: R[] }
  | { t: "marquee"; x0: number; y0: number; hit?: string }
  | { t: "resize"; id: string; dir: string; start: R; many?: { id: string; b: R }[]; sx: number; sy: number }
  | { t: "point"; id: string; idx: 0 | 1 }
  | { t: "draw"; tool: Tool; x0: number; y0: number; x1: number; y1: number };

const TOOLS: { id: Tool; label: string; icon: React.ElementType; hint: string; key: string }[] = [
  { id: "select", label: "Selecionar", icon: MousePointer2, key: "V", hint: "Clique para selecionar; arraste para mover; espaço + arrastar (ou botão do meio) navega" },
  { id: "layer", label: "Camada", icon: Layers, key: "1", hint: "Arraste para desenhar a camada (cria a camada no cadastro)" },
  { id: "box", label: "Módulo", icon: Box, key: "2", hint: "Clique ou arraste dentro de uma camada (cria o componente no cadastro)" },
  { id: "block", label: "Bloco", icon: Boxes, key: "3", hint: "Agrupador dentro da camada: arraste para desenhar" },
  { id: "zone", label: "Moldura", icon: SquareDashed, key: "4", hint: "Moldura tracejada com título, em volta de camadas" },
  { id: "text", label: "Texto", icon: Type, key: "T", hint: "Clique onde o texto deve ficar" },
  { id: "rect", label: "Retângulo", icon: Square, key: "R", hint: "Arraste para desenhar" },
  { id: "ellipse", label: "Elipse", icon: Circle, key: "O", hint: "Arraste para desenhar" },
  { id: "line", label: "Linha", icon: Minus, key: "L", hint: "Arraste do início ao fim" },
  { id: "arrow", label: "Seta", icon: MoveRight, key: "A", hint: "Arraste do início ao fim" },
  { id: "link", label: "Conexão", icon: Spline, key: "C", hint: "Clique na caixa de origem e depois na de destino" },
];
const TOOL_BY_KEY = new Map(TOOLS.map((t) => [t.key.toLowerCase(), t.id]));
const KIND_LABEL: Record<MapElementKind, string> = {
  zone: "Moldura", layer: "Camada", block: "Bloco", box: "Módulo", actor: "Caixa externa", spacer: "Espaço",
  text: "Texto", shape: "Forma", link: "Conexão",
};
const SWATCH = ["#ffffff", "#f8fafc", "#eef2ff", "#e0e7ff", "#ecfeff", "#ecfdf5", "#fefce8", "#fff7ed", "#fef2f2", "#f5f3ff",
  "#334155", "#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#64748b", "#94a3b8", "#0f172a"];
const DEF: Partial<Record<Tool, [number, number]>> = { layer: [320, 140], box: [120, 40], block: [180, 100], zone: [400, 240], text: [160, 22], rect: [120, 60], ellipse: [120, 60] };

interface Props {
  data: LandscapeData;
  onChange: (next: LandscapeData) => void;
  onExit: () => void;
  onOpenSystem: (toolId: string) => void;
  onAddSystem: (categoryId: string) => void;
  onRefresh: () => Promise<void>;
}

export const MapDesigner: React.FC<Props> = ({ data, onChange, onExit, onOpenSystem, onAddSystem, onRefresh }) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [selIds, setSelIds] = useState<string[]>([]);
  const sel = selIds.length === 1 ? selIds[0] : null;
  const setSel = (id: string | null) => setSelIds(id ? [id] : []);
  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [linkFrom, setLinkFrom] = useState<string | null>(null);
  const [draft, setDraft] = useState<MapElement[] | null>(null);
  const [drawBox, setDrawBox] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [view, setView] = useState({ x: 20, y: 20, k: 0.6 });
  const [levelMode, setLevelMode] = useState<LevelMode>("auto");
  const [guides, setGuides] = useState<Guide[]>([]);
  const [snapOn, setSnapOn] = useState(true);
  const [panel, setPanel] = useState<"props" | "tree">("props");
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [inline, setInline] = useState<{ id: string; value: string } | null>(null);
  const [ioMenu, setIoMenu] = useState<"export" | "import" | null>(null);
  const [pendingImport, setPendingImport] = useState<{ els: MapElement[]; skipped: number; name: string } | null>(null);
  const spaceDown = useRef(false);
  const clip = useRef<MapElement[]>([]);
  const pasteN = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [versions, setVersions] = useState<MapVersionRow[] | null>(null);
  const [askVersion, setAskVersion] = useState<string | null>(null);
  const drag = useRef<Drag | null>(null);
  const past = useRef<LandscapeData[]>([]);
  const future = useRef<LandscapeData[]>([]);
  const [, bump] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);
  const [stageH, setStageH] = useState(480);
  const [panelOpen, setPanelOpen] = useState(() => localStorage.getItem("acd-design-panel") !== "closed");
  const togglePanel = () => setPanelOpen((v) => { localStorage.setItem("acd-design-panel", v ? "closed" : "open"); return !v; });

  // desenho automático vira editável na primeira abertura (sem gravar até a primeira mudança)
  const baseEls = useMemo(() => (data.mapElements?.length ? data.mapElements : materialize(data)), [data]);
  const els = draft ?? baseEls;
  freezeTypography(!!draft); // antes de montar o modelo: vale para o layout e para o desenho
  const M = useMemo(() => buildModel({ ...data, mapElements: els }, data.settings.projectName), [data, els]);
  const levelAt = useMemo(() => zoomLevels(M), [M]);
  // "Auto": o nível segue o zoom, como no mapa (aproximar entra nos componentes e depois nos sistemas)
  // só o zoom troca o nível: editar uma caixa muda os limites, mas não pode trocar o nível no meio do ajuste
  const autoLevel = useRef<{ k: number; level: Level }>({ k: NaN, level: 0 });
  if (autoLevel.current.k !== view.k) autoLevel.current = { k: view.k, level: levelAt(view.k) };
  const level: Level = levelMode === "auto" ? autoLevel.current.level : levelMode;
  const svgHtml = useMemo(() => renderStatic(M, level), [M, level]);
  const selEl = sel ? els.find((e) => e.id === sel) : undefined;

  const flash = (t: string) => { setMsg(t); window.setTimeout(() => setMsg((m) => (m === t ? null : m)), 3200); };

  const commit = useCallback((next: Partial<LandscapeData>) => {
    past.current.push(data); if (past.current.length > 100) past.current.shift();
    future.current = [];
    onChange({ ...data, ...next });
    setDraft(null); bump((n) => n + 1);
  }, [data, onChange]);
  const commitEls = useCallback((next: MapElement[]) => commit({ mapElements: next }), [commit]);

  const undo = useCallback(() => {
    const prev = past.current.pop(); if (!prev) return;
    future.current.push(data); onChange(prev); setDraft(null); bump((n) => n + 1);
  }, [data, onChange]);
  const redo = useCallback(() => {
    const nxt = future.current.pop(); if (!nxt) return;
    past.current.push(data); onChange(nxt); setDraft(null); bump((n) => n + 1);
  }, [data, onChange]);

  // enquadra o que está desenhado, no centro da área (RF-179); até a pessoa navegar, acompanha o tamanho da área
  const navigated = useRef(false);
  const fit = useCallback(() => {
    const st = stageRef.current; if (!st) return;
    const boxes = els.filter((e) => e.kind !== "spacer").map((e) => boxOf(M, els, e.id)).filter(Boolean) as R[];
    const b = unionBox(boxes) || M.root.box; if (!b) return;
    const k = Math.min((st.clientWidth - 40) / b.w, (st.clientHeight - 40) / b.h);
    navigated.current = false;
    setView({ k, x: (st.clientWidth - b.w * k) / 2 - b.x * k, y: (st.clientHeight - b.h * k) / 2 - b.y * k });
  }, [M, els]);
  const fitRef = useRef(fit); fitRef.current = fit;
  useLayoutEffect(() => {
    const st = stageRef.current!;
    st.closest("main")?.scrollTo({ top: 0, behavior: "instant" });
    let w = st.clientWidth, h = st.clientHeight;
    fitRef.current();
    const ro = new ResizeObserver(() => {
      const dw = st.clientWidth - w, dh = st.clientHeight - h; if (!dw && !dh) return;
      w += dw; h += dh;
      // recolher o painel ou mudar a janela: mantém no centro o que estava no centro
      if (navigated.current) setView((v) => ({ ...v, x: v.x + dw / 2, y: v.y + dh / 2 }));
      else fitRef.current();
    });
    ro.observe(st);
    return () => { ro.disconnect(); freezeTypography(false); };
  }, []);
  // o editor ocupa a altura que sobra na tela, para o desenho inteiro ficar à vista
  useLayoutEffect(() => {
    const st = stageRef.current!, main = st.closest("main"); if (!main) return;
    const measure = () => {
      const top = st.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
      setStageH(Math.max(360, Math.round(main.clientHeight - top - 12)));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(main);
    if (barRef.current) ro.observe(barRef.current); // a barra quebra em mais linhas em telas estreitas
    measure();
    return () => ro.disconnect();
  }, []);
  // versão automática ao abrir (o servidor não duplica)
  useEffect(() => { saveMapVersion("Automática ao abrir o Modo desenho").catch(() => undefined); }, []);

  // Macro camadas (barra lateral) continua navegável: selecionar na lista seleciona no desenho
  useEffect(() => { e2eBridge.publish({ model: M, sel: sel || "e2e", empty: false }); }, [M, sel]);
  useEffect(() => { e2eBridge.register((id) => setSel(id === "e2e" ? null : id)); return () => e2eBridge.register(null); }, []);

  const toCanvas = (ev: { clientX: number; clientY: number }) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: (ev.clientX - r.left - view.x) / view.k, y: (ev.clientY - r.top - view.y) / view.k };
  };

  /* --- criação ---------------------------------------------------------------------------- */

  const create = (t: Tool, x0: number, y0: number, x1: number, y1: number) => {
    const dragged = Math.abs(x1 - x0) > 6 || Math.abs(y1 - y0) > 6;
    const [dw, dh] = DEF[t] || [120, 60];
    const rect: R = dragged
      ? { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) }
      : { x: x0, y: y0, w: dw, h: dh };
    const at: [number, number, number, number] = [snap(rect.x), snap(rect.y), Math.max(16, snap(rect.w)), Math.max(12, snap(rect.h))];
    let next: Partial<LandscapeData> = {};
    let el: MapElement;
    if (t === "line" || t === "arrow") {
      const p: [number, number, number, number] = dragged ? [snap(x0), snap(y0), snap(x1), snap(y1)] : [snap(x0), snap(y0), snap(x0 + 120), snap(y0)];
      el = { id: uid("forma"), kind: "shape", name: "", at: lineBox(p), style: { shape: t, points: p } };
    } else if (t === "rect" || t === "ellipse") {
      el = { id: uid("forma"), kind: "shape", name: "", at, style: { shape: t } };
    } else if (t === "text") {
      el = { id: uid("texto"), kind: "text", name: "Texto", at };
    } else if (t === "zone") {
      el = { id: uid("moldura"), kind: "zone", name: "Nova moldura", at };
    } else if (t === "layer") {
      const g: Group = { id: uid("g"), title: "Nova camada", description: "" };
      el = { id: uid("camada"), kind: "layer", name: g.title, at, groupId: g.id, parentId: containerAt(M, els, x0, y0, "layer") };
      next = { groups: [...data.groups, g] };
    } else if (t === "block") {
      const parent = containerAt(M, els, x0, y0, "block");
      if (!parent) { flash("Desenhe o bloco dentro de uma camada."); return; }
      el = { id: uid("bloco"), kind: "block", name: "Novo bloco", at, parentId: parent };
    } else {
      const parent = containerAt(M, els, x0, y0, "box");
      const gid = groupFor(data, els, parent);
      if (!parent || !gid) { flash(parent ? "Esta área não está ligada a uma camada do cadastro: selecione a camada e escolha \"Camada do cadastro\"." : "Clique dentro de uma camada para inserir o módulo."); return; }
      const c: Category = { id: uid("c"), title: "Novo módulo", description: "", groupId: gid };
      el = { id: uid("modulo"), kind: "box", name: c.title, at, parentId: parent, categoryIds: [c.id] };
      next = { categories: [...data.categories, c] };
    }
    commit({ ...next, mapElements: [...els, el] });
    setSel(el.id); setTool("select");
  };

  /* --- ponteiro ---------------------------------------------------------------------------- */

  const onDown = (ev: React.PointerEvent) => {
    setMenu(null); setIoMenu(null);
    // navegar: botão do meio, ou espaço + arrastar (como no draw.io e no Excalidraw)
    if (ev.button === 1 || (ev.button === 0 && spaceDown.current)) {
      ev.preventDefault(); svgRef.current!.setPointerCapture(ev.pointerId);
      drag.current = { t: "pan", sx: ev.clientX, sy: ev.clientY, vx: view.x, vy: view.y }; return;
    }
    if (ev.button !== 0) return;
    const p = toCanvas(ev);
    const tgt = ev.target as Element;
    const handle = tgt.closest("[data-handle]") as HTMLElement | null;
    const hit = (tgt.closest("[data-hit]") as HTMLElement | null)?.dataset.hit;
    svgRef.current!.setPointerCapture(ev.pointerId);
    if (tool === "link") {
      if (!hit) { setLinkFrom(null); return; }
      if (!linkFrom) { setLinkFrom(hit); flash("Agora clique na caixa de destino."); return; }
      if (hit !== linkFrom) {
        const el: MapElement = { id: uid("conexao"), kind: "link", name: "", sourceId: linkFrom, targetId: hit };
        commitEls([...els, el]); setSel(el.id);
      }
      setLinkFrom(null); setTool("select"); return;
    }
    if (tool !== "select") { drag.current = { t: "draw", tool, x0: p.x, y0: p.y, x1: p.x, y1: p.y }; setDrawBox({ x0: p.x, y0: p.y, x1: p.x, y1: p.y }); return; }
    // vários selecionados: puxar a alça de um deixa todos os do mesmo tipo com o mesmo tamanho (RF-180)
    if (handle?.dataset.of) {
      const id = handle.dataset.of, kind = els.find((e) => e.id === id)?.kind, start = boxOf(M, els, id);
      const many = resizable(els, M, selIds).filter((i) => i.el.kind === kind);
      if (start) drag.current = { t: "resize", id, dir: handle.dataset.handle!, start, many, sx: p.x, sy: p.y };
      return;
    }
    if (handle && sel) {
      if (selEl?.style?.locked) { flash("Elemento travado."); return; }
      const h = handle.dataset.handle!;
      if (h === "p0" || h === "p1") { drag.current = { t: "point", id: sel, idx: h === "p0" ? 0 : 1 }; return; }
      const b = boxOf(M, els, sel); if (b) drag.current = { t: "resize", id: sel, dir: h, start: b, sx: p.x, sy: p.y };
      return;
    }
    const additive = ev.shiftKey || ev.ctrlKey || ev.metaKey;
    // Shift: arrastar seleciona por área (também dentro de uma camada); sem arrastar, soma ou tira o elemento
    if (additive) { drag.current = { t: "marquee", x0: p.x, y0: p.y, hit }; setMarquee({ x0: p.x, y0: p.y, x1: p.x, y1: p.y }); return; }
    if (hit) {
      const ids = selIds.includes(hit) && selIds.length > 1 ? selIds : [hit];
      if (!selIds.includes(hit) || selIds.length === 1) setSel(hit);
      const free = ids.filter((id) => !els.find((e) => e.id === id)?.style?.locked);
      if (!free.length) { flash("Elemento travado: destrave no painel (ou no menu do botão direito) para mover."); return; }
      // guias: bordas das outras caixas visíveis (menos as que se movem junto)
      const movingSet = new Set(free.flatMap((id) => [id, ...descendants(els, id)]));
      const others = M.list.filter((n) => n.box && !movingSet.has(n.id) && visibleAt(level, n.kind, n.spine)).map((n) => n.box!);
      drag.current = { t: "move", id: hit, ids: free, sx: p.x, sy: p.y, moved: false, box: unionBox(free.map((id) => boxOf(M, els, id)).filter(Boolean) as R[]), others };
      return;
    }
    setSel(null);
    drag.current = { t: "pan", sx: ev.clientX, sy: ev.clientY, vx: view.x, vy: view.y };
  };

  // arraste: no máximo um redesenho por quadro da tela
  const frame = useRef(0);
  const lastMove = useRef<{ clientX: number; clientY: number; altKey: boolean } | null>(null);
  const applyMove = (ev: { clientX: number; clientY: number; altKey: boolean }) => {
    const d = drag.current; if (!d) return;
    if (d.t === "pan") { navigated.current = true; setView((v) => ({ ...v, x: d.vx + ev.clientX - d.sx, y: d.vy + ev.clientY - d.sy })); return; }
    const p = toCanvas(ev);
    if (d.t === "draw") { d.x1 = p.x; d.y1 = p.y; setDrawBox({ x0: d.x0, y0: d.y0, x1: p.x, y1: p.y }); return; }
    if (d.t === "marquee") { setMarquee({ x0: d.x0, y0: d.y0, x1: p.x, y1: p.y }); return; }
    if (d.t === "move") {
      let dx = p.x - d.sx, dy = p.y - d.sy;
      if (!d.moved && Math.hypot(dx, dy) < 3) return;
      const el = baseEls.find((e) => e.id === d.id);
      if (el?.kind === "link") return;
      if (snapOn && !ev.altKey && d.box) {
        const r = smartSnap(d.box, d.others, dx, dy, 5 / view.k); dx = r.dx; dy = r.dy; setGuides(r.guides);
      } else setGuides([]);
      d.moved = true; setDraft(moveMany(baseEls, M, d.ids, dx, dy)); return;
    }
    if (d.t === "resize") {
      const s = d.start, dx = p.x - d.sx, dy = p.y - d.sy, r = { ...s };
      if (d.dir.includes("w")) { r.x = s.x + dx; r.w = s.w - dx; }
      if (d.dir.includes("e")) r.w = s.w + dx;
      if (d.dir.includes("n")) { r.y = s.y + dy; r.h = s.h - dy; }
      if (d.dir.includes("s")) r.h = s.h + dy;
      if (d.many) {
        setDraft(resizeAll(baseEls, M, d.many, { w: /[ew]/.test(d.dir) ? r.w : undefined, h: /[ns]/.test(d.dir) ? r.h : undefined }, d.dir));
        return;
      }
      setDraft(setRect(baseEls, M, d.id, r)); return;
    }
    if (d.t === "point") setDraft(setPoint(baseEls, d.id, d.idx, p.x, p.y));
  };

  const applyRef = useRef(applyMove); applyRef.current = applyMove;
  const onMove = (ev: React.PointerEvent) => {
    if (!drag.current) return;
    lastMove.current = { clientX: ev.clientX, clientY: ev.clientY, altKey: ev.altKey };
    if (!frame.current) frame.current = requestAnimationFrame(() => { frame.current = 0; if (lastMove.current) applyRef.current(lastMove.current); });
  };

  const onUp = () => {
    // forma nova: usa a última posição, mesmo que o quadro dela ainda não tenha saído
    if (frame.current && drag.current?.t === "draw" && lastMove.current) applyMove(lastMove.current);
    cancelAnimationFrame(frame.current); frame.current = 0;
    const d = drag.current; drag.current = null; setGuides([]);
    if (!d) return;
    if (d.t === "draw") { setDrawBox(null); create(d.tool, d.x0, d.y0, d.x1, d.y1); return; }
    if (d.t === "marquee") {
      const m = marquee; setMarquee(null); if (!m) return;
      if (Math.hypot(m.x1 - m.x0, m.y1 - m.y0) * view.k < 4) {
        const h = d.hit; if (h) setSelIds((cur) => (cur.includes(h) ? cur.filter((x) => x !== h) : [...cur, h]));
        return;
      }
      const x0 = Math.min(m.x0, m.x1), x1 = Math.max(m.x0, m.x1), y0 = Math.min(m.y0, m.y1), y1 = Math.max(m.y0, m.y1);
      const inside = els.filter((e) => e.kind !== "spacer" && e.kind !== "link" && (FREE.has(e.kind) || visibleAt(level, e.kind, M.byId.get(e.id)?.spine))).filter((e) => {
        const b = boxOf(M, els, e.id); return b && b.x >= x0 && b.y >= y0 && b.x + b.w <= x1 && b.y + b.h <= y1;
      }).map((e) => e.id);
      setSelIds((cur) => [...new Set([...cur, ...inside])]);
      return;
    }
    if (d.t === "move" && !d.moved) { setDraft(null); return; }
    if (draft && (d.t === "move" || d.t === "resize" || d.t === "point")) {
      const Mn = buildModel({ ...data, mapElements: draft });
      commitEls(d.t === "move" ? d.ids.reduce((acc, id) => reparent(acc, Mn, id), draft) : draft);
    }
  };

  // roda do mouse: zoom no ponto (listener nativo para impedir a rolagem da página)
  useEffect(() => {
    const svg = svgRef.current; if (!svg) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault(); navigated.current = true;
      const r = svg.getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top;
      const f = Math.exp(-ev.deltaY * 0.0015);
      setView((v) => { const k = Math.min(6, Math.max(0.1, v.k * f)); return { k, x: px - (px - v.x) * (k / v.k), y: py - (py - v.y) * (k / v.k) }; });
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);
  const zoom = (f: number) => {
    navigated.current = true;
    const st = stageRef.current!; const px = st.clientWidth / 2, py = st.clientHeight / 2;
    setView((v) => { const k = Math.min(6, Math.max(0.15, v.k * f)); return { k, x: px - (px - v.x) * (k / v.k), y: py - (py - v.y) * (k / v.k) }; });
  };

  /* --- edição do selecionado --------------------------------------------------------------- */

  const patch = (id: string, p: Partial<MapElement>) => commitEls(els.map((e) => (e.id === id ? { ...e, ...p } : e)));
  const patchStyle = (id: string, p: Partial<MapStyle>) => {
    const e = els.find((x) => x.id === id); if (!e) return;
    const st: MapStyle = { ...(e.style || {}), ...p };
    (Object.keys(st) as (keyof MapStyle)[]).forEach((k) => { if (st[k] === undefined || st[k] === "" || st[k] === false) delete st[k]; });
    patch(id, { style: Object.keys(st).length ? st : undefined });
  };
  /** mesma mudança de estilo em todos os selecionados */
  const styleMany = (ids: string[], p: Partial<MapStyle>) => {
    const set = new Set(ids);
    commitEls(els.map((e) => {
      if (!set.has(e.id)) return e;
      const st: MapStyle = { ...(e.style || {}), ...p };
      (Object.keys(st) as (keyof MapStyle)[]).forEach((k) => { if (st[k] === undefined || st[k] === "" || st[k] === false) delete st[k]; });
      return { ...e, style: Object.keys(st).length ? st : undefined };
    }));
  };
  const selectKind = (kinds: MapElementKind[]) => setSelIds(els.filter((e) => kinds.includes(e.kind) && (FREE.has(e.kind) || visibleAt(level, e.kind, M.byId.get(e.id)?.spine))).map((e) => e.id));

  const removeSel = (withCadastro: boolean) => {
    if (!selEl) return;
    const ids = [selEl.id, ...descendants(els, selEl.id)];
    let next: Partial<LandscapeData> = { mapElements: removeEls(els, [selEl.id]) };
    if (withCadastro) {
      const sub = ids.map((i) => els.find((e) => e.id === i)!).filter(Boolean);
      const cats = new Set(sub.flatMap((e) => e.categoryIds || []));
      const groups = new Set(sub.filter((e) => e.kind === "layer" && e.groupId).map((e) => e.groupId!));
      data.categories.forEach((c) => { if (groups.has(c.groupId)) cats.add(c.id); });
      const nTools = data.tools.filter((t) => cats.has(t.categoryId)).length;
      if (!window.confirm(`Excluir do cadastro ${groups.size ? `${groups.size} camada(s), ` : ""}${cats.size} componente(s) e ${nTools} sistema(s)? Use Desfazer para voltar.`)) return;
      next = { ...next, groups: data.groups.filter((g) => !groups.has(g.id)), categories: data.categories.filter((c) => !cats.has(c.id)), tools: data.tools.filter((t) => !cats.has(t.categoryId)) };
    }
    commit(next); setSel(null);
  };
  const reorder = (front: boolean) => {
    if (!selEl) return;
    const frozen = freeze(els, M, selEl.id);
    commitEls(front ? bringToFront(frozen, selEl.id) : sendToBack(frozen, selEl.id));
  };

  /* --- área de transferência, alinhamento, trava, nome no lugar (RF-170 a RF-174) ----------- */

  const copy = (cut = false) => {
    if (!selIds.length) return;
    clip.current = copyEls(els, selIds); pasteN.current = 0;
    try { localStorage.setItem("acd-design-clip", JSON.stringify(clip.current)); } catch { /* sem armazenamento */ }
    if (cut) { commitEls(removeEls(els, selIds)); setSel(null); flash(`${selIds.length} recortado(s).`); }
    else flash(`${selIds.length} copiado(s). Ctrl+V cola.`);
  };
  const paste = (at?: { x: number; y: number }) => {
    let c = clip.current;
    if (!c.length) { try { c = JSON.parse(localStorage.getItem("acd-design-clip") || "[]"); } catch { c = []; } }
    if (!c.length) { flash("Nada copiado ainda."); return; }
    let dx: number, dy: number;
    if (at) {
      const bs = c.map((e) => (e.at ? { x: e.at[0], y: e.at[1], w: e.at[2], h: e.at[3] } : M.byId.get(e.id)?.box)).filter(Boolean) as R[];
      const u = unionBox(bs); dx = u ? at.x - u.x : 20; dy = u ? at.y - u.y : 20;
    } else { pasteN.current += 1; dx = dy = 20 * pasteN.current; }
    const r = pasteEls(els, M, c, snap(dx), snap(dy));
    commitEls(r.els); setSelIds(r.ids);
  };
  const duplicate = () => { if (!selIds.length) return; const r = pasteEls(els, M, copyEls(els, selIds), 20, 20); commitEls(r.els); setSelIds(r.ids); };
  const align = (m: AlignMode) => commitEls(alignEls(els, M, selIds, m));
  const distribute = (a: "h" | "v") => commitEls(distributeEls(els, M, selIds, a));
  const same = (d: "w" | "h") => commitEls(sameSize(els, M, selIds, d));
  const toggleLock = () => {
    const anyUnlocked = selIds.some((id) => !els.find((e) => e.id === id)?.style?.locked);
    styleMany(selIds, { locked: anyUnlocked || undefined });
    flash(anyUnlocked ? "Travado: não move nem redimensiona." : "Destravado.");
  };
  const renameEl = (id: string, name: string, cadastro: boolean) => {
    const el = els.find((e) => e.id === id); if (!el || name === el.name) return;
    const next: Partial<LandscapeData> = { mapElements: els.map((e) => (e.id === id ? { ...e, name } : e)) };
    if (cadastro && el.kind === "layer" && el.groupId) next.groups = data.groups.map((g) => (g.id === el.groupId ? { ...g, title: name } : g));
    if (cadastro && el.kind === "box" && el.categoryIds?.length === 1) next.categories = data.categories.map((c) => (c.id === el.categoryIds![0] ? { ...c, title: name } : c));
    commit(next);
  };
  /** nome igual ao do cadastro: renomear no lugar também renomeia a camada/componente */
  const linkedName = (el: MapElement) =>
    (el.kind === "layer" && data.groups.find((g) => g.id === el.groupId)?.title === el.name) ||
    (el.kind === "box" && el.categoryIds?.length === 1 && data.categories.find((c) => c.id === el.categoryIds![0])?.title === el.name);
  const startInline = (id: string) => {
    const el = els.find((e) => e.id === id);
    if (!el || el.kind === "spacer") return;
    setSel(id); setInline({ id, value: el.name });
  };
  /** aproxima até o elemento (ou a seleção): no Auto, o nível acompanha e mostra o que tem dentro */
  const zoomTo = (ids: string[]) => {
    const st = stageRef.current, u = unionBox(ids.map((id) => boxOf(M, els, id)).filter(Boolean) as R[]);
    if (!st || !u) return;
    navigated.current = true;
    const k = Math.min(6, (st.clientWidth - 80) / u.w, (st.clientHeight - 80) / u.h);
    setView({ k, x: st.clientWidth / 2 - (u.x + u.w / 2) * k, y: st.clientHeight / 2 - (u.y + u.h / 2) * k });
  };

  /* --- exportar e importar (RF-175) ---------------------------------------------------------- */

  const fileBase = (data.settings.projectName || "arquitetura").normalize("NFD").replace(/[^\w-]+/g, "-").toLowerCase();
  const doExport = async (kind: "drawio" | "svg" | "png" | "json") => {
    setIoMenu(null);
    try {
      if (kind === "drawio") download(`${fileBase}.drawio`, toDrawio(M, els, data.settings.projectName || "Arquitetura"), "application/xml");
      else if (kind === "svg") download(`${fileBase}-nivel-${level}.svg`, toSvg(M, level), "image/svg+xml");
      else if (kind === "png") download(`${fileBase}-nivel-${level}.png`, await svgToPng(toSvg(M, level)));
      else download(`${fileBase}-desenho.json`, JSON.stringify({ format: "acd-map/1", elements: els }, null, 2), "application/json");
      flash("Arquivo exportado.");
    } catch { flash("Não foi possível exportar."); }
  };
  const onImportFile = async (f: File) => {
    try {
      const text = await f.text();
      let imported: MapElement[], skipped = 0;
      if (/^\s*[[{]/.test(text)) {
        const j = JSON.parse(text);
        imported = (Array.isArray(j) ? j : j.elements || []) as MapElement[];
        if (!imported.every((e) => e && typeof e.id === "string" && typeof e.kind === "string")) throw new Error("JSON sem elementos do desenho.");
      } else ({ els: imported, skipped } = await fromDrawio(text, new Set(els.map((e) => e.id)), uid));
      // ligações com o cadastro só valem se a camada/componente existe
      const groups = new Set(data.groups.map((g) => g.id)), cats = new Set(data.categories.map((c) => c.id));
      imported = imported.map((e) => ({ ...e, groupId: e.groupId && groups.has(e.groupId) ? e.groupId : undefined,
        categoryIds: e.categoryIds?.filter((c) => cats.has(c)).length ? e.categoryIds.filter((c) => cats.has(c)) : undefined }));
      if (!imported.length) { flash("Nenhum elemento encontrado no arquivo."); return; }
      setPendingImport({ els: imported, skipped, name: f.name });
    } catch (e) { flash(e instanceof Error ? e.message : "Arquivo não reconhecido."); }
  };
  const applyImport = (mode: "add" | "replace") => {
    if (!pendingImport) return;
    const inc = pendingImport.els;
    if (mode === "replace") commitEls(inc);
    else {
      // ids repetidos ganham ids novos (e as referências acompanham)
      const taken = new Set(els.map((e) => e.id)), ren = new Map<string, string>();
      inc.forEach((e) => { if (taken.has(e.id)) ren.set(e.id, uid(e.kind)); });
      const fix = (id?: string) => (id && ren.has(id) ? ren.get(id) : id);
      commitEls([...els, ...inc.map((e) => ({ ...e, id: fix(e.id)!, parentId: fix(e.parentId), sourceId: fix(e.sourceId), targetId: fix(e.targetId) }))]);
    }
    flash(`${inc.length} elementos importados${pendingImport.skipped ? ` (${pendingImport.skipped} ignorados)` : ""}. Ctrl+Z desfaz.`);
    setPendingImport(null); setTimeout(() => fitRef.current(), 50);
  };

  // teclado: atalhos no estilo draw.io / Excalidraw
  useEffect(() => {
    const onUpKey = (ev: KeyboardEvent) => { if (ev.code === "Space") spaceDown.current = false; };
    const onKey = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
      if (ev.code === "Space") { spaceDown.current = true; ev.preventDefault(); return; }
      if (mod && k === "z") { ev.preventDefault(); if (ev.shiftKey) redo(); else undo(); return; }
      if (mod && k === "y") { ev.preventDefault(); redo(); return; }
      if (mod && k === "c") { ev.preventDefault(); copy(); return; }
      if (mod && k === "x") { ev.preventDefault(); copy(true); return; }
      if (mod && k === "v") { ev.preventDefault(); paste(); return; }
      if (mod && k === "d") { ev.preventDefault(); duplicate(); return; }
      if (mod && ev.shiftKey && k === "l") { ev.preventDefault(); toggleLock(); return; }
      if (ev.key === "Escape") { setTool("select"); setLinkFrom(null); setSel(null); setMenu(null); return; }
      if (mod && k === "a") { ev.preventDefault(); setSelIds(els.filter((e) => e.kind !== "spacer").map((e) => e.id)); return; }
      if (ev.shiftKey && ev.key === "!") { fit(); return; } // Shift+1: ajustar tudo
      if (ev.shiftKey && ev.key === "@") { zoomTo(selIds); return; } // Shift+2: ajustar à seleção
      if (!mod && !ev.altKey && TOOL_BY_KEY.has(k) && !(selIds.length && k.startsWith("arrow"))) { setTool(TOOL_BY_KEY.get(k)!); setLinkFrom(null); return; }
      if (ev.key === "F2" || ev.key === "Enter") { if (sel) { ev.preventDefault(); ev.key === "Enter" && ev.shiftKey ? zoomTo([sel]) : startInline(sel); } return; }
      if (!selIds.length) return;
      if (ev.key === "Delete" || ev.key === "Backspace") {
        ev.preventDefault();
        if (selIds.length === 1) removeSel(false); else { commitEls(removeEls(els, selIds)); setSel(null); }
        return;
      }
      const step = ev.shiftKey ? 10 : 2, arrows: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (arrows[ev.key]) { ev.preventDefault(); commitEls(moveMany(els, M, selIds, ...arrows[ev.key])); }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onUpKey);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onUpKey); };
  });

  /* --- versões ---------------------------------------------------------------------------- */

  const saveVersion = async (comment: string) => {
    setAskVersion(null);
    try { const v = await saveMapVersion(comment, els); flash(v.duplicate ? "Nada mudou desde a última versão." : "Versão salva."); }
    catch { flash("Não foi possível salvar a versão."); }
  };
  const openVersions = async () => { try { setVersions(await listMapVersions()); } catch { flash("Não foi possível carregar as versões."); } };
  const restore = async (v: MapVersionRow) => {
    if (!window.confirm(`Voltar o desenho para a versão de ${new Date(v.createdAt).toLocaleString("pt-BR")}? O cadastro não muda.`)) return;
    try { await restoreMapVersion(v.id); await onRefresh(); past.current = []; future.current = []; setVersions(null); setSel(null); flash("Desenho restaurado."); }
    catch { flash("Não foi possível restaurar."); }
  };

  /* --- desenho de seleção e áreas de clique -------------------------------------------------- */

  const hits = M.list.filter((n) => n.box && visibleAt(level, n.kind, n.spine)).map((n) => (
    <rect key={n.id} data-hit={n.id} x={n.box!.x} y={n.box!.y} width={n.box!.w} height={n.box!.h} fill="transparent"
      className={cn(tool === "link" ? "cursor-crosshair" : tool === "select" ? "cursor-move" : "cursor-crosshair", linkFrom === n.id && "outline")}
      stroke={linkFrom === n.id ? "#6366f1" : "none"} strokeWidth={linkFrom === n.id ? 2 / view.k : 0} />
  ));
  const freeHits = els.filter((e) => FREE.has(e.kind)).map((e) => {
    if (e.kind === "link") {
      const a = e.sourceId && boxOf(M, els, e.sourceId), b = e.targetId && boxOf(M, els, e.targetId);
      if (!a || !b) return null;
      return <path key={e.id} data-hit={e.id} d={linkGeom(a, b, e.style?.route).d} fill="none" stroke="transparent" strokeWidth={10 / view.k} className="cursor-pointer" />;
    }
    if (e.style?.points) {
      const [x1, y1, x2, y2] = e.style.points;
      return <line key={e.id} data-hit={e.id} x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={10 / view.k} className="cursor-move" />;
    }
    return e.at ? <rect key={e.id} data-hit={e.id} x={e.at[0]} y={e.at[1]} width={e.at[2]} height={e.at[3]} fill="transparent" className="cursor-move" /> : null;
  });

  const multiOutline = selIds.length > 1 ? selIds.map((id) => {
    const b = boxOf(M, els, id); if (!b) return null;
    return <rect key={`ms-${id}`} x={b.x} y={b.y} width={b.w} height={b.h} fill="#6366f1" fillOpacity={0.06} stroke="#6366f1" strokeWidth={1.5 / view.k} pointerEvents="none" />;
  }) : null;
  // alças dos selecionados: puxar uma muda o tamanho de todos
  const multiHandles = selIds.length > 1 && tool === "select" ? resizable(els, M, selIds).map(({ id, b }) => {
    const hs = 7 / view.k;
    return ([["e", b.x + b.w, b.y + b.h / 2, "ew-resize"], ["s", b.x + b.w / 2, b.y + b.h, "ns-resize"], ["se", b.x + b.w, b.y + b.h, "nwse-resize"]] as [string, number, number, string][]).map(([h, x, y, cur]) => (
      <rect key={`${id}-${h}`} data-handle={h} data-of={id} x={x - hs / 2} y={y - hs / 2} width={hs} height={hs} rx={1.5 / view.k} fill="#fff" stroke="#6366f1" strokeWidth={1.5 / view.k} style={{ cursor: cur }} />
    ));
  }) : null;
  const marqueeRect = marquee && (
    <rect x={Math.min(marquee.x0, marquee.x1)} y={Math.min(marquee.y0, marquee.y1)} width={Math.abs(marquee.x1 - marquee.x0)} height={Math.abs(marquee.y1 - marquee.y0)}
      fill="#6366f1" fillOpacity={0.05} stroke="#6366f1" strokeWidth={1 / view.k} strokeDasharray={`${4 / view.k} ${3 / view.k}`} pointerEvents="none" />
  );

  const selection = (() => {
    if (!selEl) return null;
    const hs = 7 / view.k, sw = 1.5 / view.k;
    if (selEl.kind === "link") {
      const a = selEl.sourceId && boxOf(M, els, selEl.sourceId), b = selEl.targetId && boxOf(M, els, selEl.targetId);
      if (!a || !b) return null;
      return <path d={linkGeom(a, b, selEl.style?.route).d} fill="none" stroke="#6366f1" strokeWidth={3 / view.k} strokeOpacity={0.45} pointerEvents="none" />;
    }
    if (selEl.style?.points) {
      const [x1, y1, x2, y2] = selEl.style.points;
      return <g>{[[x1, y1, "p0"], [x2, y2, "p1"]].map(([x, y, h]) => <circle key={h as string} data-handle={h} cx={x as number} cy={y as number} r={hs / 1.4} fill="#fff" stroke="#6366f1" strokeWidth={sw} className="cursor-pointer" />)}</g>;
    }
    const b = boxOf(M, els, selEl.id); if (!b) return null;
    const pts: [string, number, number, string][] = [
      ["nw", b.x, b.y, "nwse-resize"], ["n", b.x + b.w / 2, b.y, "ns-resize"], ["ne", b.x + b.w, b.y, "nesw-resize"], ["e", b.x + b.w, b.y + b.h / 2, "ew-resize"],
      ["se", b.x + b.w, b.y + b.h, "nwse-resize"], ["s", b.x + b.w / 2, b.y + b.h, "ns-resize"], ["sw", b.x, b.y + b.h, "nesw-resize"], ["w", b.x, b.y + b.h / 2, "ew-resize"],
    ];
    return (
      <g>
        <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="none" stroke="#6366f1" strokeWidth={sw} strokeDasharray={`${4 / view.k} ${3 / view.k}`} pointerEvents="none" />
        {pts.map(([h, x, y, cur]) => <rect key={h} data-handle={h} x={x - hs / 2} y={y - hs / 2} width={hs} height={hs} rx={1.5 / view.k} fill="#fff" stroke="#6366f1" strokeWidth={sw} style={{ cursor: cur }} />)}
      </g>
    );
  })();

  const preview = drawBox && (() => {
    const { x0, y0, x1, y1 } = drawBox;
    if (tool === "line" || tool === "arrow") return <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="#6366f1" strokeWidth={1.5 / view.k} strokeDasharray="4 3" />;
    return <rect x={Math.min(x0, x1)} y={Math.min(y0, y1)} width={Math.abs(x1 - x0)} height={Math.abs(y1 - y0)} fill="#6366f1" fillOpacity={0.06} stroke="#6366f1" strokeWidth={1.5 / view.k} strokeDasharray="4 3" />;
  })();

  const hint = linkFrom ? "Clique na caixa de destino (Esc cancela)" : TOOLS.find((t) => t.id === tool)!.hint;

  return (
    <section className="bg-white border border-indigo-200 rounded-2xl overflow-hidden ring-2 ring-indigo-100" aria-label="Modo desenho">
      {/* barra de ferramentas */}
      <div ref={barRef} className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-slate-100 bg-slate-50/60">
        <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600 mr-1">Modo desenho</span>
        <div className="flex flex-wrap gap-0.5 bg-white border border-slate-200 rounded-xl p-[3px]" role="toolbar" aria-label="Ferramentas">
          {TOOLS.map((t, i) => (
            <React.Fragment key={t.id}>
              {(i === 1 || i === 5 || i === 10) && <span className="w-px bg-slate-200 mx-0.5" />}
              <button title={`${t.label} (${t.key}) — ${t.hint}`} aria-label={t.label} aria-pressed={tool === t.id}
                onClick={() => { setTool(t.id); setLinkFrom(null); }}
                className={cn("h-8 px-2 rounded-lg flex items-center gap-1 text-[11px] font-bold transition-colors",
                  tool === t.id ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100")}>
                <t.icon size={14} /><span className="hidden 2xl:inline">{t.label}</span>
              </button>
            </React.Fragment>
          ))}
        </div>
        <div className="flex gap-0.5 bg-white border border-slate-200 rounded-xl p-[3px]" role="group" aria-label="Nível que está sendo editado">
          {(["auto", 0, 1, 2] as LevelMode[]).map((l) => (
            <button key={String(l)} aria-pressed={levelMode === l} onClick={() => { setLevelMode(l); setSelIds([]); }}
              title={l === "auto" ? "O nível acompanha o zoom: aproxime para entrar nos componentes e nos sistemas" : `Ver e editar a aparência do nível ${l} (${LEVEL_NAMES[l]})`}
              className={cn("h-8 px-2.5 rounded-lg text-[11px] font-bold whitespace-nowrap", levelMode === l ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}>
              {l === "auto" ? <>Auto <span className="opacity-70">· {level}</span></> : <>{l} · {LEVEL_NAMES[l]}</>}
            </button>
          ))}
        </div>
        <div className="flex gap-0.5 bg-white border border-slate-200 rounded-xl p-[3px]">
          <IconBtn label="Desfazer (Ctrl+Z)" onClick={undo} disabled={!past.current.length}><Undo2 size={14} /></IconBtn>
          <IconBtn label="Refazer (Ctrl+Shift+Z)" onClick={redo} disabled={!future.current.length}><Redo2 size={14} /></IconBtn>
          <IconBtn label="Diminuir zoom" onClick={() => zoom(1 / 1.25)}><ZoomOut size={14} /></IconBtn>
          <span className="text-[10px] font-bold text-slate-500 w-10 text-center self-center">{Math.round(view.k * 100)}%</span>
          <IconBtn label="Aumentar zoom" onClick={() => zoom(1.25)}><ZoomIn size={14} /></IconBtn>
          <IconBtn label="Ajustar à tela (Shift+1)" onClick={fit}><Maximize2 size={14} /></IconBtn>
          <IconBtn label="Ajustar à seleção (Shift+2)" onClick={() => zoomTo(selIds)} disabled={!selIds.length}><Focus size={14} /></IconBtn>
          <button title="Guias inteligentes: encaixar nas bordas e centros das outras caixas (Alt ao arrastar desliga)" aria-pressed={snapOn} onClick={() => setSnapOn((v) => !v)}
            className={cn("h-8 w-8 rounded-lg flex items-center justify-center", snapOn ? "bg-indigo-50 text-indigo-600" : "text-slate-400 hover:bg-slate-100")}><Magnet size={14} /></button>
        </div>
        <div className="flex gap-1 ml-auto">
          <div className="relative">
            <button onClick={() => setIoMenu(ioMenu === "export" ? null : "export")} aria-expanded={ioMenu === "export"} className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1"><Download size={13} /> Exportar</button>
            {ioMenu === "export" && (
              <div className="absolute right-0 top-10 z-30 w-64 bg-white border border-slate-200 rounded-xl shadow-xl p-1 text-[12px]" role="menu">
                <MenuItem onClick={() => doExport("drawio")} label="draw.io (.drawio)" hint="Abre no app.diagrams.net com camadas, módulos e sistemas" />
                <MenuItem onClick={() => doExport("svg")} label={`SVG · nível ${level}`} hint="Imagem vetorial do nível que está na tela" />
                <MenuItem onClick={() => doExport("png")} label={`PNG · nível ${level}`} hint="Imagem em alta resolução (2x)" />
                <MenuItem onClick={() => doExport("json")} label="Desenho (JSON)" hint="Elementos do desenho, para reimportar" />
                <p className="px-2.5 py-1.5 text-[10.5px] text-slate-500 border-t border-slate-100 mt-1">Cadastro completo: menu <b>Planilha</b> no cabeçalho.</p>
              </div>
            )}
          </div>
          <button onClick={() => fileRef.current?.click()} title="Importar um arquivo do draw.io (.drawio/.xml) ou um desenho JSON" className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1"><Upload size={13} /> Importar</button>
          <input ref={fileRef} type="file" accept=".drawio,.xml,.json,application/xml,application/json" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onImportFile(f); }} />
          <div className="relative">
            <button onClick={() => setAskVersion(askVersion === null ? "" : null)} aria-expanded={askVersion !== null} className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1"><Save size={13} /> Salvar versão</button>
            {askVersion !== null && (
              <form onSubmit={(e) => { e.preventDefault(); saveVersion(askVersion); }} className="absolute right-0 top-10 z-20 w-72 bg-white border border-slate-200 rounded-xl shadow-xl p-3 space-y-2">
                <label className="block text-[11px] font-bold text-slate-600">Descrição da versão
                  <input autoFocus value={askVersion} onChange={(e) => setAskVersion(e.target.value)} placeholder="ex.: antes de reorganizar Resource" className="mt-1 w-full h-8 px-2.5 rounded-lg border border-slate-200 text-[12px]" />
                </label>
                <div className="flex justify-end gap-1">
                  <button type="button" onClick={() => setAskVersion(null)} className="h-7 px-2.5 rounded-lg text-[11px] font-bold text-slate-600 hover:bg-slate-100">Cancelar</button>
                  <button type="submit" className="h-7 px-3 rounded-lg bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700">Salvar</button>
                </div>
              </form>
            )}
          </div>
          <button onClick={openVersions} className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1"><History size={13} /> Versões</button>
          <button onClick={onExit} className="h-8 px-3 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-700 flex items-center gap-1"><X size={13} /> Sair do modo desenho</button>
        </div>
      </div>

      <div className="flex">
        {/* canvas */}
        <div ref={stageRef} className="e2e-canvas relative flex-1 overflow-hidden min-w-0 select-none" style={{ height: stageH }}>
          <svg ref={svgRef} className="e2e-svg absolute inset-0 w-full h-full touch-none" data-lod={level === 0 ? "overview" : "detail"} data-level={level}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            onDoubleClick={(ev) => {
              // a captura do ponteiro redireciona o evento para o <svg>: procura o elemento sob o cursor
              const under = document.elementFromPoint(ev.clientX, ev.clientY);
              const hit = (under?.closest("[data-hit]") as HTMLElement | null)?.dataset.hit;
              if (hit) startInline(hit); else if (tool === "select") { const p = toCanvas(ev); create("text", p.x, p.y, p.x, p.y); }
            }}
            onContextMenu={(ev) => {
              ev.preventDefault();
              const under = document.elementFromPoint(ev.clientX, ev.clientY);
              const hit = (under?.closest("[data-hit]") as HTMLElement | null)?.dataset.hit;
              if (hit && !selIds.includes(hit)) setSel(hit);
              const r = stageRef.current!.getBoundingClientRect(), mh = hit || selIds.length ? 470 : 50;
              // o menu abre para cima/esquerda quando não cabe abaixo/à direita
              setMenu({ x: Math.min(ev.clientX - r.left, r.width - 250), y: Math.max(4, Math.min(ev.clientY - r.top, r.height - mh)) });
            }}>
            <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
              <rect x={M.root.box!.x} y={M.root.box!.y} width={M.root.box!.w} height={M.root.box!.h} fill="none" stroke="#e2e8f0" strokeDasharray="6 6" pointerEvents="none" />
              <g pointerEvents="none" dangerouslySetInnerHTML={{ __html: svgHtml }} />
              <g>{hits}{freeHits}</g>
              {multiOutline}
              {multiHandles}
              {selection}
              {preview}
              {marqueeRect}
              {guides.map((g, i) => g.x !== undefined
                ? <line key={i} x1={g.x} x2={g.x} y1={g.from} y2={g.to} stroke="#ec4899" strokeWidth={1 / view.k} strokeDasharray={`${3 / view.k} ${2 / view.k}`} pointerEvents="none" />
                : <line key={i} y1={g.y} y2={g.y} x1={g.from} x2={g.to} stroke="#ec4899" strokeWidth={1 / view.k} strokeDasharray={`${3 / view.k} ${2 / view.k}`} pointerEvents="none" />)}
            </g>
          </svg>
          {inline && (() => {
            const b = boxOf(M, els, inline.id), el = els.find((e) => e.id === inline.id);
            if (!b || !el) return null;
            const done = (save: boolean) => { if (save) renameEl(inline.id, inline.value.trim() || el.name, !!linkedName(el)); setInline(null); };
            return (
              <textarea autoFocus value={inline.value} aria-label="Editar nome"
                onChange={(e) => setInline({ ...inline, value: e.target.value })}
                onBlur={() => done(true)}
                onKeyDown={(e) => { if (e.key === "Escape") done(false); else if (e.key === "Enter" && !e.shiftKey && el.kind !== "text") { e.preventDefault(); done(true); } }}
                onFocus={(e) => e.target.select()}
                className="absolute z-20 resize-none rounded-md border-2 border-indigo-500 bg-white/95 px-2 py-1 text-[13px] font-semibold text-slate-800 shadow-lg outline-none"
                style={{ left: view.x + b.x * view.k, top: view.y + b.y * view.k, width: Math.max(140, b.w * view.k), height: Math.max(34, Math.min(120, b.h * view.k)) }} />
            );
          })()}
          {menu && (
            <ContextMenu x={menu.x} y={menu.y} n={selIds.length} locked={selIds.some((id) => els.find((e) => e.id === id)?.style?.locked)}
              onClose={() => setMenu(null)}
              act={{
                copy: () => copy(), cut: () => copy(true), paste: () => paste(), duplicate, lock: toggleLock,
                front: () => reorder(true), back: () => reorder(false), rename: () => sel && startInline(sel), zoom: () => zoomTo(selIds),
                align, distribute,
                remove: () => { if (selIds.length === 1) removeSel(false); else { commitEls(removeEls(els, selIds)); setSel(null); } },
              }} />
          )}
          <button onClick={togglePanel} aria-expanded={panelOpen} title={panelOpen ? "Recolher o painel" : "Mostrar o painel (propriedades e estrutura)"} aria-label={panelOpen ? "Recolher o painel" : "Mostrar o painel"}
            className="absolute right-2 top-2 z-10 h-8 w-8 rounded-lg border border-slate-200 bg-white shadow-sm flex items-center justify-center text-slate-600 hover:bg-slate-100">
            {panelOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
          </button>
          <div className="absolute left-3 bottom-3 max-w-[70%] bg-white/95 border border-slate-200 rounded-xl px-3 py-1.5 text-[11px] text-slate-600 shadow-sm">
            {msg || hint}
          </div>
        </div>

        {/* propriedades */}
        {panelOpen && <aside style={{ height: stageH }} className="w-72 shrink-0 border-l border-slate-100 overflow-y-auto p-4 space-y-4 text-[12px]" aria-label="Propriedades">
          <div className="flex gap-0.5 bg-slate-100 rounded-lg p-[3px] -mt-1" role="tablist">
            {([["props", "Propriedades", SlidersHorizontal], ["tree", "Estrutura", ListTree]] as const).map(([id, label, Icon]) => (
              <button key={id} role="tab" aria-selected={panel === id} onClick={() => setPanel(id)}
                className={cn("flex-1 h-7 rounded-md text-[11px] font-bold flex items-center justify-center gap-1", panel === id ? "bg-white text-slate-800 shadow-sm" : "text-slate-500")}>
                <Icon size={12} /> {label}
              </button>
            ))}
          </div>
          {panel === "tree" ? (
            <Outline els={els} selIds={selIds} onPick={(id, add) => { setSelIds((cur) => (add ? (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]) : [id])); zoomTo([id]); }} />
          ) : selIds.length > 1 ? (
            <MultiProperties M={M} onResize={(ids, size) => commitEls(resizeAll(els, M, resizable(els, M, ids), size))} level={level} els={els} ids={selIds} onStyle={(p) => styleMany(selIds, p)} onSelectKind={selectKind}
              onAlign={align} onDistribute={distribute} onSame={same} onLock={toggleLock} onDuplicate={duplicate}
              onRemove={() => { commitEls(removeEls(els, selIds)); setSel(null); }} onClear={() => setSel(null)} />
          ) : !selEl ? (
            <>
              {level === 2 && (() => {
                const boxes = els.filter((e) => e.kind === "box" || e.kind === "actor"), ids = boxes.map((e) => e.id);
                const common = <K extends "sysSize" | "size">(k: K) => { const v = boxes.map((e) => e.style?.[k]); return v.every((x) => x === v[0]) ? { value: v[0], mixed: false } : { value: undefined, mixed: true }; };
                const sys = common("sysSize"), tit = common("size");
                const withSys = M.caps.filter((c) => c.systems.length), over = withSys.filter((c) => !c.chip || c.chip.items.some((i) => i.more)).length;
                return (
                  <Section title="Padrão para todos os módulos">
                    <SizeSelect label="Tamanho dos sistemas" value={sys.value} mixed={sys.mixed} onChange={(v) => styleMany(ids, { sysSize: v })} />
                    <SizeSelect label="Tamanho do título" value={tit.value} mixed={tit.mixed} onChange={(v) => styleMany(ids, { size: v })} />
                    <p className={cn("text-[10.5px] rounded-lg px-2 py-1.5 border", over ? "text-amber-800 bg-amber-50 border-amber-200" : "text-slate-500 bg-slate-50 border-slate-200")}>
                      {over ? `${over} de ${withSys.length} módulos com sistemas não comportam todas as etiquetas nesse tamanho (mostram "+N"). Aumente essas caixas ou reduza a fonte.`
                        : `Todos os ${withSys.length} módulos com sistemas comportam as etiquetas.`}
                    </p>
                    <p className="text-[10.5px] text-slate-500">Vale para os {ids.length} módulos de uma vez (Ctrl+Z desfaz). "Padrão" volta ao tamanho automático.</p>
                  </Section>
                );
              })()}
              <Help level={level} onSelectKind={selectKind} />
            </>
          ) : (
            <Properties key={selEl.id} level={level} el={selEl} data={data} els={els} M={M}
              onPatch={(p) => patch(selEl.id, p)} onStyle={(p) => patchStyle(selEl.id, p)}
              onRename={(name, cadastro) => renameEl(selEl.id, name, cadastro)}
              onLock={toggleLock} onDuplicate={duplicate} onZoom={() => zoomTo([selEl.id])}
              onRemove={removeSel} onReorder={reorder} onOpenSystem={onOpenSystem} onAddSystem={onAddSystem}
              onSelect={(id) => setSel(id)} />
          )}
        </aside>}
      </div>

      {pendingImport && (
        <div className="fixed inset-0 z-[80] bg-slate-900/30 flex items-center justify-center p-4" onClick={() => setPendingImport(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5 space-y-3" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Importar desenho">
            <h3 className="text-[15px] font-extrabold text-slate-800">Importar “{pendingImport.name}”</h3>
            <p className="text-[12px] text-slate-600">{pendingImport.els.length} elementos encontrados{pendingImport.skipped ? `, ${pendingImport.skipped} ignorados (formas que o mapa não representa)` : ""}.
              Camadas e componentes do cadastro <b>não</b> são criados: caixas sem ligação ficam só no desenho e podem ser ligadas pelo painel do módulo.</p>
            <div className="grid gap-2">
              <button onClick={() => applyImport("add")} className="h-9 rounded-lg bg-indigo-600 text-white text-[12px] font-bold hover:bg-indigo-700">Adicionar ao desenho atual</button>
              <button onClick={() => { if (window.confirm("Substituir todo o desenho pelo arquivo? O cadastro não muda e Ctrl+Z desfaz.")) applyImport("replace"); }}
                className="h-9 rounded-lg border border-rose-200 text-rose-700 text-[12px] font-bold hover:bg-rose-50">Substituir o desenho</button>
              <button onClick={() => setPendingImport(null)} className="h-8 rounded-lg text-[12px] font-bold text-slate-600 hover:bg-slate-100">Cancelar</button>
            </div>
          </div>
        </div>
      )}

      {versions && (
        <div className="fixed inset-0 z-[80] bg-slate-900/30 flex items-center justify-center p-4" onClick={() => setVersions(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] overflow-y-auto p-5" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Versões do desenho">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[15px] font-extrabold text-slate-800">Versões do desenho</h3>
              <button onClick={() => setVersions(null)} aria-label="Fechar" className="p-1 rounded-lg hover:bg-slate-100"><X size={16} /></button>
            </div>
            <p className="text-[11px] text-slate-500 mb-3">Restaurar volta só o desenho; camadas, componentes e sistemas não mudam.</p>
            {!versions.length && <p className="text-slate-500 text-sm">Nenhuma versão salva ainda.</p>}
            <ul className="divide-y divide-slate-100">
              {versions.map((v) => (
                <li key={v.id} className="py-2.5 flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-bold text-slate-800 truncate">{v.comment || "Sem descrição"}</div>
                    <div className="text-[10.5px] text-slate-500">{new Date(v.createdAt).toLocaleString("pt-BR")} · {v.author || "—"} · {v.elements} elementos</div>
                  </div>
                  <button onClick={() => restore(v)} className="h-8 px-3 rounded-lg border border-indigo-200 text-indigo-700 text-[11px] font-bold hover:bg-indigo-50">Restaurar</button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
};

const IconBtn: React.FC<{ label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }> = ({ label, onClick, disabled, children }) => (
  <button title={label} aria-label={label} onClick={onClick} disabled={disabled}
    className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:hover:bg-transparent">{children}</button>
);

const SelectKindButtons: React.FC<{ onSelectKind: (k: MapElementKind[]) => void }> = ({ onSelectKind }) => (
  <div className="grid grid-cols-2 gap-1">
    {([["Todas as camadas", ["layer"]], ["Todos os módulos", ["box", "actor"]], ["Todos os blocos", ["block"]], ["Todas as molduras", ["zone"]], ["Todos os textos", ["text"]], ["Tudo", ["zone", "layer", "block", "box", "actor", "text", "shape"]]] as [string, MapElementKind[]][]).map(([label, kinds]) => (
      <button key={label} onClick={() => onSelectKind(kinds)} className="h-7 px-2 rounded-lg border border-slate-200 text-[10.5px] font-bold text-slate-600 hover:bg-slate-50">{label}</button>
    ))}
  </div>
);

const SIZES = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 32];
const SizeSelect: React.FC<{ label: string; value?: number; mixed?: boolean; onChange: (v: number | undefined) => void }> = ({ label, value, mixed, onChange }) => (
  <label className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-600">{label}
    <select value={mixed ? "mixed" : value ?? ""} onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
      className="h-8 px-2 rounded-lg border border-slate-200 text-[12px] font-normal w-28" aria-label={label}>
      {mixed && <option value="mixed" disabled>vários</option>}
      <option value="">Padrão</option>
      {SIZES.map((s) => <option key={s} value={s}>{s} pt</option>)}
    </select>
  </label>
);

const MultiProperties: React.FC<{
  onAlign: (m: AlignMode) => void; onDistribute: (a: "h" | "v") => void; onSame: (d: "w" | "h") => void; onLock: () => void; onDuplicate: () => void;
  M: ReturnType<typeof buildModel>; onResize: (ids: string[], size: { w?: number; h?: number }) => void;
  level: Level; els: MapElement[]; ids: string[]; onStyle: (p: Partial<MapStyle>) => void;
  onSelectKind: (k: MapElementKind[]) => void; onRemove: () => void; onClear: () => void;
}> = ({ M, onResize, level, els, ids, onStyle, onSelectKind, onRemove, onClear, onAlign, onDistribute, onSame, onLock, onDuplicate }) => {
  const sel = els.filter((e) => ids.includes(e.id));
  const count = new Map<string, number>(); sel.forEach((e) => count.set(KIND_LABEL[e.kind], (count.get(KIND_LABEL[e.kind]) || 0) + 1));
  const same = <K extends keyof MapStyle>(k: K) => { const v = sel.map((e) => e.style?.[k]); return v.every((x) => x === v[0]) ? { value: v[0], mixed: false } : { value: undefined, mixed: true }; };
  const K = LEVEL_KEYS[level];
  const size = same(K.size), sys = same("sysSize"), hasBoxes = level === 2 && sel.some((e) => e.kind === "box" || e.kind === "actor");
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600">{sel.length} selecionados</span>
        <button onClick={onClear} className="text-[10.5px] text-indigo-600 hover:underline">limpar</button>
      </div>
      <p className="text-[11px] text-slate-500">{[...count.entries()].map(([k, n]) => `${n} ${k.toLowerCase()}`).join(" · ")}</p>
      <Section title="Tamanho de todos">
        {[...new Set(resizable(els, M, ids).map((i) => i.el.kind))].map((kind) => {
          const items = resizable(els, M, ids).filter((i) => i.el.kind === kind);
          return (
            <div key={kind} className="space-y-1">
              <p className="text-[10.5px] text-slate-500">{items.length} {KIND_LABEL[kind].toLowerCase()}</p>
              <div className="grid grid-cols-2 gap-1">
                {([["w", "Largura"], ["h", "Altura"]] as const).map(([dim, label]) => {
                  const v = items.map((i) => Math.round(i.b[dim])), cur = v.every((x) => x === v[0]) ? v[0] : undefined;
                  return (
                    <label key={dim} className="text-[10.5px] font-bold text-slate-600">{label}
                      <input type="number" min={12} key={`${items.map((i) => i.id).join()}-${cur}`} defaultValue={cur ?? ""} placeholder="vários" aria-label={`${label}: ${KIND_LABEL[kind]}`}
                        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                        onBlur={(e) => { const n = Number(e.target.value); if (e.target.value && Number.isFinite(n) && n > 0 && n !== cur) onResize(items.map((i) => i.id), { [dim]: n }); }}
                        className={cn(inputCls, "px-1.5 mt-0.5")} />
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
        <p className="text-[10.5px] text-slate-500">Digite e tecle Enter, ou puxe a alça de qualquer caixa selecionada: todas do mesmo tipo ficam com o mesmo tamanho.</p>
      </Section>
      <Section title="Organizar">
        <AlignBar n={sel.length} onAlign={onAlign} onDistribute={onDistribute} />
        <div className="grid grid-cols-2 gap-1">
          <button onClick={() => onSame("w")} className="h-7 rounded-lg border border-slate-200 text-[10.5px] font-bold text-slate-600 hover:bg-slate-50">Mesma largura</button>
          <button onClick={() => onSame("h")} className="h-7 rounded-lg border border-slate-200 text-[10.5px] font-bold text-slate-600 hover:bg-slate-50">Mesma altura</button>
          <button onClick={onDuplicate} className="h-7 rounded-lg border border-slate-200 text-[10.5px] font-bold text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-1"><CopyPlus size={11} /> Duplicar</button>
          <button onClick={onLock} className="h-7 rounded-lg border border-slate-200 text-[10.5px] font-bold text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-1"><Lock size={11} /> Travar/destravar</button>
        </div>
        <p className="text-[10.5px] text-slate-500">Referência para "mesma largura/altura": o primeiro selecionado.</p>
      </Section>
      <Section title="Fonte">
        <LevelNote level={level} />
        <SizeSelect label="Tamanho do título/nome" value={size.value as number | undefined} mixed={size.mixed} onChange={(v) => onStyle({ [K.size]: v })} />
        {hasBoxes && <SizeSelect label="Tamanho dos sistemas" value={sys.value as number | undefined} mixed={sys.mixed} onChange={(v) => onStyle({ sysSize: v })} />}
        <p className="text-[10.5px] text-slate-500">"Padrão" volta ao tamanho automático do mapa (igual para todas as caixas do mesmo tipo).</p>
      </Section>
      <Section title="Cores">
        <ColorRow label="Fundo" value={same(K.fill).value as string | undefined} onChange={(v) => onStyle({ [K.fill]: v })} />
        <ColorRow label="Borda" value={same(K.stroke).value as string | undefined} onChange={(v) => onStyle({ [K.stroke]: v })} />
        <ColorRow label="Texto" value={same(K.color).value as string | undefined} onChange={(v) => onStyle({ [K.color]: v })} />
        {hasBoxes && <ColorRow label="Fundo dos sistemas" value={same("sysFill").value as string | undefined} onChange={(v) => onStyle({ sysFill: v })} />}
        {hasBoxes && <ColorRow label="Texto dos sistemas" value={same("sysColor").value as string | undefined} onChange={(v) => onStyle({ sysColor: v })} />}
      </Section>
      <Section title="Selecionar">
        <SelectKindButtons onSelectKind={onSelectKind} />
      </Section>
      <Section title="Excluir">
        <button onClick={onRemove} className="w-full h-8 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1"><Trash2 size={12} /> Remover {sel.length} do desenho</button>
      </Section>
      <p className="text-[10.5px] text-slate-500">Arraste qualquer um dos selecionados para mover todos juntos; setas também movem.</p>
    </div>
  );
};

const Help: React.FC<{ level: Level; onSelectKind: (k: MapElementKind[]) => void }> = ({ level, onSelectKind }) => (
  <div className="space-y-3 text-slate-600">
    <LevelNote level={level} />
    <h3 className="text-[11px] font-black uppercase tracking-widest text-slate-400">Como desenhar</h3>
    <ol className="list-decimal pl-4 space-y-1.5 leading-relaxed">
      <li><b>Camada</b>: escolha a ferramenta e arraste no canvas. Ela já entra no cadastro.</li>
      <li><b>Módulo</b>: clique ou arraste dentro da camada. Vira um componente do cadastro.</li>
      <li><b>Sistemas</b>: selecione o módulo e use <i>Adicionar sistema</i> aqui ao lado.</li>
      <li><b>Conexão</b>: clique na origem e depois no destino; dê um rótulo se quiser.</li>
      <li>Arraste para mover, puxe os quadradinhos para redimensionar. Soltar uma caixa sobre outra camada muda o lugar dela no desenho.</li>
    </ol>
    <h3 className="text-[11px] font-black uppercase tracking-widest text-slate-400 pt-1">Selecionar vários</h3>
    <p className="text-[11px] leading-relaxed">Shift (ou Ctrl/Cmd) + clique soma à seleção; Shift + arrastar no fundo seleciona tudo o que estiver dentro do retângulo; Ctrl+A seleciona tudo. Com vários selecionados, mude fonte e cores de todos de uma vez.</p>
    <SelectKindButtons onSelectKind={onSelectKind} />
    <h3 className="text-[11px] font-black uppercase tracking-widest text-slate-400 pt-1">Atalhos</h3>
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
      {([["V · 1–4 · T R O L A C", "ferramentas (selecionar, camada, módulo, bloco, moldura, texto, retângulo, elipse, linha, seta, conexão)"],
        ["Espaço + arrastar", "navegar (ou botão do meio)"], ["Duplo clique", "editar o nome no lugar; no fundo, novo texto"],
        ["F2 / Enter", "renomear o selecionado"], ["Ctrl C · X · V · D", "copiar, recortar, colar, duplicar"],
        ["Ctrl Z / Ctrl ⇧ Z", "desfazer / refazer"], ["Ctrl ⇧ L", "travar / destravar"], ["⇧1 / ⇧2", "ajustar tudo / à seleção"],
        ["Setas (⇧ = 10)", "mover"], ["Alt ao arrastar", "sem guias"], ["Botão direito", "menu de ações"]] as [string, string][]).map(([k, v]) => (
        <React.Fragment key={k}><dt className="font-mono text-[10px] text-slate-500 whitespace-nowrap">{k}</dt><dd>{v}</dd></React.Fragment>
      ))}
    </dl>
    <p className="text-[11px] text-slate-500 leading-relaxed">No nível <b>Auto</b> o zoom troca o nível: aproxime para entrar nos componentes e depois nos sistemas. Tudo grava sozinho; use <b>Salvar versão</b> antes de mudanças grandes. <b>Exportar</b> gera draw.io, SVG, PNG ou JSON; <b>Importar</b> lê arquivos do draw.io.</p>
  </div>
);

/* --- painel de propriedades ------------------------------------------------------------------ */

interface PropsPanel {
  level: Level; el: MapElement; data: LandscapeData; els: MapElement[]; M: ReturnType<typeof buildModel>;
  onPatch: (p: Partial<MapElement>) => void; onStyle: (p: Partial<MapStyle>) => void;
  onRename: (name: string, cadastro: boolean) => void;
  onRemove: (withCadastro: boolean) => void; onReorder: (front: boolean) => void;
  onOpenSystem: (id: string) => void; onAddSystem: (categoryId: string) => void; onSelect: (id: string) => void;
  onLock: () => void; onDuplicate: () => void; onZoom: () => void;
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="space-y-2"><h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400">{title}</h4>{children}</div>
);
const inputCls = "w-full h-8 px-2.5 rounded-lg border border-slate-200 text-[12px] focus:outline-none focus:ring-2 focus:ring-indigo-200";

const ColorRow: React.FC<{ label: string; value?: string; onChange: (v: string | undefined) => void }> = ({ label, value, onChange }) => (
  <div>
    <div className="flex items-center justify-between mb-1"><span className="text-[11px] font-bold text-slate-600">{label}</span>
      {value && <button onClick={() => onChange(undefined)} className="text-[10px] text-indigo-600 hover:underline">padrão</button>}</div>
    <div className="flex flex-wrap gap-1">
      {SWATCH.map((c) => (
        <button key={c} title={c} aria-label={`${label} ${c}`} onClick={() => onChange(c)}
          className={cn("w-5 h-5 rounded-md border", value === c ? "ring-2 ring-indigo-500 border-white" : "border-slate-200")} style={{ background: c }} />
      ))}
      <input type="color" aria-label={`${label}: outra cor`} value={value || "#ffffff"} onChange={(e) => onChange(e.target.value)} className="w-5 h-5 rounded-md border border-slate-200 p-0 bg-transparent cursor-pointer" />
    </div>
  </div>
);

const Properties: React.FC<PropsPanel> = ({ level, el, data, els, M, onPatch, onStyle, onRename, onRemove, onReorder, onOpenSystem, onAddSystem, onSelect, onLock, onDuplicate, onZoom }) => {
  const [name, setName] = useState(el.name);
  const st = el.style || {};
  const linkedGroup = el.kind === "layer" && el.groupId ? data.groups.find((g) => g.id === el.groupId) : undefined;
  const cats = (el.categoryIds || []).map((id) => data.categories.find((c) => c.id === id)).filter(Boolean) as Category[];
  const singleCat = el.kind === "box" && cats.length === 1 ? cats[0] : undefined;
  const syncsCadastro = (linkedGroup && linkedGroup.title === el.name) || (singleCat && singleCat.title === el.name);
  const [alsoCadastro, setAlsoCadastro] = useState(!!syncsCadastro);
  const groupOf = (gid: string) => data.groups.find((g) => g.id === gid)?.title || "";
  const n = M.byId.get(el.id);
  const commitName = () => { if (name !== el.name) onRename(name, alsoCadastro); };
  const isLine = !!st.points;
  const K = LEVEL_KEYS[level], isBox = el.kind === "box" || el.kind === "actor";
  const leveled = el.kind !== "text" && el.kind !== "link" && el.kind !== "shape"; // elementos livres são iguais em todos os níveis
  const fk = leveled ? K.fill : "fill", sk = leveled ? K.stroke : "stroke", ck = leveled ? K.color : "color";

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600">{KIND_LABEL[el.kind]}</span>
        <span className="text-[10px] text-slate-400 font-mono truncate max-w-[150px]" title={el.id}>{el.id}</span>
      </div>
      <div className="grid grid-cols-3 gap-1">
        <button onClick={onZoom} title="Aproximar (Shift+2): no Auto, mostra o nível de dentro" className="h-7 rounded-lg border border-slate-200 text-[10.5px] font-bold text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-1"><Focus size={11} /> Entrar</button>
        <button onClick={onDuplicate} title="Duplicar (Ctrl+D)" className="h-7 rounded-lg border border-slate-200 text-[10.5px] font-bold text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-1"><CopyPlus size={11} /> Duplicar</button>
        <button onClick={onLock} title="Travar/destravar (Ctrl+Shift+L)" aria-pressed={!!st.locked} className={cn("h-7 rounded-lg border text-[10.5px] font-bold flex items-center justify-center gap-1", st.locked ? "border-amber-300 bg-amber-50 text-amber-800" : "border-slate-200 text-slate-600 hover:bg-slate-50")}>
          {st.locked ? <><Lock size={11} /> Travado</> : <><Unlock size={11} /> Travar</>}</button>
      </div>

      {el.kind !== "spacer" && (
        <Section title={el.kind === "link" ? "Rótulo" : el.kind === "text" ? "Texto" : "Nome"}>
          {el.kind === "text"
            ? <textarea id="designer-name" value={name} rows={3} onChange={(e) => setName(e.target.value)} onBlur={commitName} className={cn(inputCls, "h-auto py-1.5")} />
            : <input id="designer-name" value={name} onChange={(e) => setName(e.target.value)} onBlur={commitName} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} className={inputCls} placeholder={el.kind === "link" ? "ex.: API REST" : ""} />}
          {(linkedGroup || singleCat) && (
            <label className="flex items-center gap-2 text-[11px] text-slate-600"><input type="checkbox" checked={alsoCadastro} onChange={(e) => setAlsoCadastro(e.target.checked)} />
              Renomear também no cadastro</label>
          )}
        </Section>
      )}

      {(CONTAINERS_UI.has(el.kind) || el.kind === "box" || el.kind === "actor") && (
        <Section title="Descrição (dica ao passar o mouse)">
          <textarea defaultValue={el.description || ""} rows={2} onBlur={(e) => e.target.value !== (el.description || "") && onPatch({ description: e.target.value || undefined })} className={cn(inputCls, "h-auto py-1.5")} />
        </Section>
      )}

      {el.kind === "layer" && (
        <Section title="Camada do cadastro">
          <select value={el.groupId || ""} onChange={(e) => onPatch({ groupId: e.target.value || undefined })} className={inputCls}>
            <option value="">— identificar pelo nome —</option>
            {data.groups.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
          <p className="text-[10.5px] text-slate-500">Módulos novos desenhados aqui entram nesta camada do cadastro.</p>
        </Section>
      )}

      {(el.kind === "box" || el.kind === "actor") && (
        <Section title="Componentes e sistemas">
          {!cats.length && <p className="text-[11px] text-slate-500">Caixa só de desenho (sem componente do cadastro).</p>}
          {cats.map((c) => {
            const tools = data.tools.filter((t) => t.categoryId === c.id);
            return (
              <div key={c.id} className="border border-slate-200 rounded-xl p-2 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><div className="text-[11.5px] font-bold text-slate-800 truncate">{c.title}</div><div className="text-[10px] text-slate-500 truncate">{groupOf(c.groupId)}</div></div>
                  <button title="Tirar este componente da caixa (continua no cadastro)" aria-label={`Desligar ${c.title}`} onClick={() => onPatch({ categoryIds: (el.categoryIds || []).filter((x) => x !== c.id) })} className="p-1 rounded hover:bg-slate-100 text-slate-400"><X size={12} /></button>
                </div>
                <ul className="space-y-0.5">
                  {tools.map((t) => <li key={t.id}><button onClick={() => onOpenSystem(t.id)} className="text-[11px] text-indigo-700 hover:underline text-left">{t.name}</button></li>)}
                  {!tools.length && <li className="text-[10.5px] italic text-slate-400">Nenhum sistema</li>}
                </ul>
                <button onClick={() => onAddSystem(c.id)} className="w-full h-7 rounded-lg bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700 flex items-center justify-center gap-1"><Plus size={12} /> Adicionar sistema</button>
              </div>
            );
          })}
          <select value="" onChange={(e) => e.target.value && onPatch({ categoryIds: [...(el.categoryIds || []), e.target.value] })} className={inputCls} aria-label="Mostrar outro componente nesta caixa">
            <option value="">+ Mostrar outro componente nesta caixa…</option>
            {data.groups.map((g) => (
              <optgroup key={g.id} label={g.title}>
                {data.categories.filter((c) => c.groupId === g.id && !(el.categoryIds || []).includes(c.id)).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </optgroup>
            ))}
          </select>
        </Section>
      )}

      {el.kind === "link" && (
        <Section title="Conexão">
          <div className="text-[11px] text-slate-600 space-y-1">
            <div>De: <button className="text-indigo-700 hover:underline" onClick={() => onSelect(el.sourceId!)}>{els.find((e) => e.id === el.sourceId)?.name || el.sourceId}</button></div>
            <div>Para: <button className="text-indigo-700 hover:underline" onClick={() => onSelect(el.targetId!)}>{els.find((e) => e.id === el.targetId)?.name || el.targetId}</button></div>
          </div>
          <div className="flex gap-1">
            {(["straight", "orth"] as const).map((r) => (
              <button key={r} onClick={() => onStyle({ route: r === "straight" ? undefined : r })}
                className={cn("flex-1 h-7 rounded-lg border text-[10.5px] font-bold", (st.route || "straight") === r ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-600")}>
                {r === "straight" ? "╱ Reta" : "┘ Cotovelo"}
              </button>
            ))}
          </div>
          <button onClick={() => onPatch({ sourceId: el.targetId, targetId: el.sourceId })} className="h-7 px-2 rounded-lg border border-slate-200 text-[11px] font-bold hover:bg-slate-50 flex items-center gap-1"><Link2 size={12} /> Inverter sentido</button>
        </Section>
      )}

      {/* aparência */}
      {el.kind !== "spacer" && (
        <Section title={leveled ? `Aparência no nível ${level}` : "Aparência"}>
          {leveled && <LevelNote level={level} />}
          {el.kind === "shape" && (
            <div className="grid grid-cols-4 gap-1">
              {(["rect", "ellipse", "line", "arrow"] as const).map((s) => (
                <button key={s} onClick={() => {
                  if ((s === "line" || s === "arrow") && !st.points && el.at) onStyle({ shape: s, points: [el.at[0], el.at[1] + el.at[3] / 2, el.at[0] + el.at[2], el.at[1] + el.at[3] / 2] });
                  else if ((s === "rect" || s === "ellipse") && st.points) onStyle({ shape: s, points: undefined });
                  else onStyle({ shape: s });
                }} className={cn("h-7 rounded-lg border text-[10.5px] font-bold", (st.shape || "rect") === s ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-600")}>
                  {{ rect: "Retâng.", ellipse: "Elipse", line: "Linha", arrow: "Seta" }[s]}
                </button>
              ))}
            </div>
          )}
          {el.kind !== "link" && el.kind !== "text" && !isLine && <ColorRow label="Fundo" value={st[fk] as string | undefined} onChange={(v) => onStyle({ [fk]: v })} />}
          {el.kind !== "text" && <ColorRow label={el.kind === "link" || isLine ? "Cor da linha" : "Borda"} value={st[sk] as string | undefined} onChange={(v) => onStyle({ [sk]: v })} />}
          {el.kind !== "link" && !isLine && <ColorRow label="Texto" value={st[ck] as string | undefined} onChange={(v) => onStyle({ [ck]: v })} />}
          {isBox && level === 2 && <ColorRow label="Fundo dos sistemas" value={st.sysFill} onChange={(v) => onStyle({ sysFill: v })} />}
          {isBox && level === 2 && <ColorRow label="Texto dos sistemas" value={st.sysColor} onChange={(v) => onStyle({ sysColor: v })} />}
          {el.kind !== "text" && (
            <label className="flex items-center gap-2 text-[11px] text-slate-600"><input type="checkbox" checked={!!st.dashed} onChange={(e) => onStyle({ dashed: e.target.checked })} /> Tracejado</label>
          )}
          {(el.kind === "link" || st.shape === "arrow") && (
            <div className="flex gap-1">
              {(["end", "both", "none"] as const).map((a) => (
                <button key={a} onClick={() => onStyle({ arrow: a === "end" ? undefined : a })}
                  className={cn("flex-1 h-7 rounded-lg border text-[10.5px] font-bold", (st.arrow || "end") === a ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-600")}>
                  {{ end: "→ fim", both: "↔ ambas", none: "— sem" }[a]}
                </button>
              ))}
            </div>
          )}
          {el.kind !== "text" && el.kind !== "link" && el.kind !== "shape" && (
            <SizeSelect label="Tamanho do título/nome" value={st[K.size] as number | undefined} onChange={(v) => onStyle({ [K.size]: v })} />
          )}
          {isBox && level === 2 && (
            <SizeSelect label="Tamanho dos sistemas" value={st.sysSize} onChange={(v) => onStyle({ sysSize: v })} />
          )}
          {isBox && level === 2 && (() => {
            const more = n?.chip?.items.find((c) => c.more)?.more, total = n?.systems.length || 0;
            if (!total) return null;
            return more || !n?.chip
              ? <p className="text-[10.5px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1.5">Nesse tamanho {more ? `${more} de ${total} sistemas não cabem (aparece "+${more}")` : "nenhum sistema cabe"}: aumente a altura da caixa ou reduza as fontes.</p>
              : <p className="text-[10.5px] text-slate-500">Os {total} sistemas cabem na caixa (fonte {n.chip.font.toFixed(1).replace(".", ",")} pt).</p>;
          })()}
          {el.kind === "text" && (
            <div className="flex items-center gap-2">
              <select value={st.size || 10} onChange={(e) => onStyle({ size: Number(e.target.value) === 10 ? undefined : Number(e.target.value) })} className={cn(inputCls, "w-24")} aria-label="Tamanho da fonte">
                {[7, 8, 9, 10, 12, 14, 16, 20, 24, 32].map((s) => <option key={s} value={s}>{s} pt</option>)}
              </select>
              <label className="flex items-center gap-1 text-[11px]"><input type="checkbox" checked={!!st.bold} onChange={(e) => onStyle({ bold: e.target.checked })} /> Negrito</label>
              <label className="flex items-center gap-1 text-[11px]"><input type="checkbox" checked={st.align === "center"} onChange={(e) => onStyle({ align: e.target.checked ? "center" : undefined })} /> Centro</label>
            </div>
          )}
        </Section>
      )}

      {/* posição */}
      {el.kind !== "link" && !isLine && (
        <Section title="Posição e tamanho">
          {el.at || n?.box ? (
            <div className="grid grid-cols-4 gap-1">
              {(["X", "Y", "L", "A"] as const).map((lbl, i) => {
                const cur = el.at ? el.at[i] : [n!.box!.x, n!.box!.y, n!.box!.w, n!.box!.h][i];
                return (
                  <label key={lbl} className="text-[10px] font-bold text-slate-500">{lbl}
                    <input type="number" defaultValue={Math.round(cur)} key={`${lbl}-${Math.round(cur)}`}
                      onBlur={(e) => {
                        const v = Number(e.target.value); if (!Number.isFinite(v) || v === Math.round(cur)) return;
                        const base = el.at || [n!.box!.x, n!.box!.y, n!.box!.w, n!.box!.h];
                        const at = [...base] as [number, number, number, number]; at[i] = i > 1 ? Math.max(12, v) : v;
                        onPatch({ at });
                      }} className={cn(inputCls, "px-1.5 mt-0.5")} />
                  </label>
                );
              })}
            </div>
          ) : null}
          {CONTAINERS_UI.has(el.kind) && (
            <label className="block text-[11px] font-bold text-slate-600">Colunas internas (caixas sem posição fluem nesta grade)
              <input type="number" min={1} max={24} defaultValue={el.cols || ""} placeholder="1" onBlur={(e) => onPatch({ cols: Number(e.target.value) || undefined })} className={cn(inputCls, "mt-1")} />
            </label>
          )}
          <div className="flex gap-1">
            <button onClick={() => onReorder(true)} className="flex-1 h-7 rounded-lg border border-slate-200 text-[10.5px] font-bold hover:bg-slate-50 flex items-center justify-center gap-1"><ArrowUpToLine size={12} /> Frente</button>
            <button onClick={() => onReorder(false)} className="flex-1 h-7 rounded-lg border border-slate-200 text-[10.5px] font-bold hover:bg-slate-50 flex items-center justify-center gap-1"><ArrowDownToLine size={12} /> Trás</button>
          </div>
        </Section>
      )}

      <Section title="Excluir">
        <button onClick={() => onRemove(false)} className="w-full h-8 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1"><Trash2 size={12} /> Remover do desenho</button>
        {(el.kind === "layer" && el.groupId) || cats.length || (CONTAINERS_UI.has(el.kind) && [...descendants(els, el.id)].some((d) => els.find((e) => e.id === d)?.categoryIds?.length)) ? (
          <button onClick={() => onRemove(true)} className="w-full h-8 rounded-lg border border-rose-200 text-[11px] font-bold text-rose-700 hover:bg-rose-50 flex items-center justify-center gap-1"><Trash2 size={12} /> Excluir também do cadastro</button>
        ) : null}
        <p className="text-[10.5px] text-slate-500">"Remover do desenho" mantém componentes e sistemas no cadastro (aparecem nas visões por camada).</p>
      </Section>
    </div>
  );
};

const CONTAINERS_UI = new Set<MapElementKind>(["zone", "layer", "block"]);

const LevelNote: React.FC<{ level: Level }> = ({ level }) => (
  <p className="text-[10.5px] leading-relaxed text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5">
    {level === 0 && <>Editando o <b>nível 0</b> (visão das camadas): cores e fonte valem só quando o mapa mostra as camadas.</>}
    {level === 1 && <>Editando o <b>nível 1</b> (componentes): cores e fonte das camadas, blocos e módulos; também valem no nível 2.</>}
    {level === 2 && <>Editando o <b>nível 2</b> (sistemas): módulos abertos com as etiquetas; fundo, texto e fonte dos sistemas são deste nível.</>}
  </p>
);
