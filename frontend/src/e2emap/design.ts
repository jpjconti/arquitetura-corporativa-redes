/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Operações puras do editor do desenho (RF-150 a RF-156): criar, mover, redimensionar, aninhar e
 * excluir elementos. O desenho é a lista `mapElements`; posições `at` são absolutas no canvas.
 * Um elemento que fluía na grade do pai é "congelado" (ganha `at` com a posição atual, junto com
 * os irmãos) na primeira vez que é movido ou redimensionado, para nada mais sair do lugar.
 */
import type { LandscapeData, MapElement, MapElementKind } from "../types";
import { buildModel, FREE, type Box, type Model, type MapNode } from "./engine";

export const CONTAINERS = new Set<MapElementKind>(["zone", "layer", "block"]);
export const snap = (v: number) => Math.round(v / 2) * 2;
export const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const rnd = (b: Box): [number, number, number, number] => [snap(b.x), snap(b.y), Math.max(8, snap(b.w)), Math.max(8, snap(b.h))];
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

/** Desenho automático → elementos editáveis com a posição atual de cada caixa. */
export function materialize(data: LandscapeData): MapElement[] {
  const M = buildModel({ ...data, mapElements: [] });
  return M.list.filter((n) => n.box).map((n) => {
    const kind: MapElementKind = n.kind === "capability" ? "box" : (n.kind as MapElementKind);
    const el: MapElement = {
      id: n.id.slice(0, 64), kind, name: n.name, at: rnd(n.box!),
      parentId: n.parent && n.parent.kind !== "root" ? n.parent.id.slice(0, 64) : undefined,
    };
    if (n.desc) el.description = n.desc;
    if (n.categoryIds?.length) el.categoryIds = n.categoryIds;
    else if (n.categoryId && kind === "box") el.categoryIds = [n.categoryId];
    if (n.groupId && kind === "layer") el.groupId = n.groupId;
    return el;
  });
}

export function descendants(els: MapElement[], id: string): Set<string> {
  const out = new Set<string>(), stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const e of els) if (e.parentId === cur && !out.has(e.id)) { out.add(e.id); stack.push(e.id); }
  }
  return out;
}

export const boxOf = (M: Model, els: MapElement[], id: string): Box | undefined => {
  const n = M.byId.get(id); if (n?.box) return n.box;
  const e = els.find((x) => x.id === id);
  return e?.at ? { x: e.at[0], y: e.at[1], w: e.at[2], h: e.at[3] } : undefined;
};

/** Dá posição fixa ao elemento e aos irmãos que fluíam na grade (espaços vazios saem). */
export function freeze(els: MapElement[], M: Model, id: string): MapElement[] {
  const el = els.find((e) => e.id === id);
  if (!el || el.at || FREE.has(el.kind)) return els;
  const parent = el.parentId;
  return els
    .filter((e) => !(e.kind === "spacer" && e.parentId === parent))
    .map((e) => {
      if (e.parentId !== parent || e.at || FREE.has(e.kind)) return e;
      const b = M.byId.get(e.id)?.box;
      return b ? { ...e, at: rnd(b) } : e;
    });
}

export function moveBy(els: MapElement[], M: Model, id: string, dx: number, dy: number): MapElement[] {
  const base = freeze(els, M, id), moving = new Set([id, ...descendants(base, id)]);
  return base.map((e) => {
    if (!moving.has(e.id)) return e;
    const next: MapElement = { ...e };
    if (e.at) next.at = [snap(e.at[0] + dx), snap(e.at[1] + dy), e.at[2], e.at[3]];
    if (e.style?.points) {
      const [x1, y1, x2, y2] = e.style.points;
      next.style = { ...e.style, points: [snap(x1 + dx), snap(y1 + dy), snap(x2 + dx), snap(y2 + dy)] };
    }
    return next;
  });
}

/** move vários juntos (ignora quem já se move por estar dentro de outro selecionado) */
export function moveMany(els: MapElement[], M: Model, ids: string[], dx: number, dy: number): MapElement[] {
  const all = new Set(ids);
  const roots = ids.filter((id) => { let p = els.find((e) => e.id === id)?.parentId; while (p) { if (all.has(p)) return false; p = els.find((e) => e.id === p)?.parentId; } return true; });
  return roots.reduce((acc, id) => (acc.find((e) => e.id === id)?.kind === "link" ? acc : moveBy(acc, M, id, dx, dy)), els);
}

export function setRect(els: MapElement[], M: Model, id: string, r: Box): MapElement[] {
  const base = freeze(els, M, id);
  return base.map((e) => (e.id === id ? { ...e, at: rnd({ x: r.x, y: r.y, w: Math.max(16, r.w), h: Math.max(12, r.h) }) } : e));
}

/** Linha/seta livre: move uma das pontas. */
export function setPoint(els: MapElement[], id: string, idx: 0 | 1, x: number, y: number): MapElement[] {
  return els.map((e) => {
    if (e.id !== id || !e.style?.points) return e;
    const p = [...e.style.points] as [number, number, number, number];
    p[idx * 2] = snap(x); p[idx * 2 + 1] = snap(y);
    return { ...e, style: { ...e.style, points: p }, at: lineBox(p) };
  });
}

export const lineBox = (p: number[]): [number, number, number, number] =>
  [Math.min(p[0], p[2]), Math.min(p[1], p[3]) - 4, Math.max(8, Math.abs(p[2] - p[0])), Math.max(8, Math.abs(p[3] - p[1]) + 8)];

/** Contêiner mais interno (zona, camada, bloco) sob o ponto, que aceite o tipo informado. */
export function containerAt(M: Model, els: MapElement[], x: number, y: number, kind: MapElementKind, exclude = new Set<string>()): string | undefined {
  const accepts = (k: string) =>
    kind === "layer" ? k === "zone" : kind === "zone" ? false : kind === "block" ? k === "layer" || k === "block" : CONTAINERS.has(k as MapElementKind);
  let best: MapNode | undefined;
  for (const n of M.list) {
    const el = els.find((e) => e.id === n.id);
    if (!el || exclude.has(n.id) || !n.box || !accepts(el.kind)) continue;
    const b = n.box;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h && (!best || b.w * b.h < best.box!.w * best.box!.h)) best = n;
  }
  return best?.id;
}

/** Depois de soltar: o elemento passa a pertencer ao contêiner sob o seu centro. */
export function reparent(els: MapElement[], M: Model, id: string): MapElement[] {
  const el = els.find((e) => e.id === id);
  if (!el || FREE.has(el.kind) || !el.at) return els;
  const cx = el.at[0] + el.at[2] / 2, cy = el.at[1] + el.at[3] / 2;
  const parent = containerAt(M, els, cx, cy, el.kind, new Set([id, ...descendants(els, id)]));
  return parent === el.parentId ? els : els.map((e) => (e.id === id ? { ...e, parentId: parent } : e));
}

/** Remove os elementos, os filhos e as conexões que tocam neles. */
export function removeEls(els: MapElement[], ids: string[]): MapElement[] {
  const gone = new Set(ids);
  ids.forEach((id) => descendants(els, id).forEach((d) => gone.add(d)));
  return els.filter((e) => !gone.has(e.id) && !(e.kind === "link" && (gone.has(e.sourceId || "") || gone.has(e.targetId || ""))));
}

/** Camada do cadastro que um contêiner representa: ligação explícita, nome igual ou a dos módulos. */
export function groupFor(data: LandscapeData, els: MapElement[], id: string | undefined): string | undefined {
  let cur = id ? els.find((e) => e.id === id) : undefined;
  while (cur) {
    if (cur.groupId && data.groups.some((g) => g.id === cur!.groupId)) return cur.groupId;
    if (cur.kind === "layer") {
      const byName = data.groups.find((g) => norm(g.title) === norm(cur!.name));
      if (byName) return byName.id;
      const inside = [...descendants(els, cur.id)].flatMap((d) => els.find((e) => e.id === d)?.categoryIds || []);
      const count = new Map<string, number>();
      inside.forEach((c) => { const g = data.categories.find((x) => x.id === c)?.groupId; if (g) count.set(g, (count.get(g) || 0) + 1); });
      const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
      if (top) return top[0];
    }
    cur = cur.parentId ? els.find((e) => e.id === cur!.parentId) : undefined;
  }
  return undefined;
}

export function bringToFront(els: MapElement[], id: string): MapElement[] {
  const el = els.find((e) => e.id === id); return el ? [...els.filter((e) => e.id !== id), el] : els;
}
export function sendToBack(els: MapElement[], id: string): MapElement[] {
  const el = els.find((e) => e.id === id); return el ? [el, ...els.filter((e) => e.id !== id)] : els;
}

/* --- Edição estilo draw.io / Excalidraw (RF-170 a RF-176) ------------------------------------ */

/** Elementos selecionados + filhos, prontos para copiar (sem os que já vêm dentro de outro). */
export function copyEls(els: MapElement[], ids: string[]): MapElement[] {
  const all = new Set<string>();
  ids.forEach((id) => { all.add(id); descendants(els, id).forEach((d) => all.add(d)); });
  // conexões só vão junto se as duas pontas foram copiadas
  els.forEach((e) => { if (e.kind === "link" && all.has(e.sourceId || "") && all.has(e.targetId || "")) all.add(e.id); });
  return els.filter((e) => all.has(e.id) && (e.kind !== "link" || (all.has(e.sourceId || "") && all.has(e.targetId || ""))));
}

/**
 * Cola uma cópia com ids novos, deslocada (dx, dy). Caixas que fluíam na grade ganham a posição
 * atual (`at`). A cópia de uma camada não fica ligada à camada do cadastro (para não haver duas
 * camadas com a mesma ligação); módulos continuam mostrando os mesmos componentes.
 */
export function pasteEls(els: MapElement[], M: Model, clip: MapElement[], dx: number, dy: number): { els: MapElement[]; ids: string[] } {
  const map = new Map<string, string>();
  clip.forEach((e) => map.set(e.id, uid(e.kind === "link" ? "conexao" : e.kind)));
  const roots: string[] = [];
  const copies = clip.map((e) => {
    const b = e.at ? { x: e.at[0], y: e.at[1], w: e.at[2], h: e.at[3] } : M.byId.get(e.id)?.box;
    const c: MapElement = { ...e, id: map.get(e.id)! };
    if (b && e.kind !== "link" && !e.style?.points) c.at = rnd({ x: b.x + dx, y: b.y + dy, w: b.w, h: b.h });
    if (e.style?.points) {
      const [x1, y1, x2, y2] = e.style.points;
      c.style = { ...e.style, points: [x1 + dx, y1 + dy, x2 + dx, y2 + dy] };
      c.at = lineBox(c.style.points!);
    }
    c.parentId = e.parentId && map.has(e.parentId) ? map.get(e.parentId) : e.parentId;
    if (e.kind === "link") { c.sourceId = map.get(e.sourceId!); c.targetId = map.get(e.targetId!); }
    if (e.kind === "layer") delete c.groupId;
    if (!e.parentId || !map.has(e.parentId)) roots.push(c.id);
    return c;
  });
  return { els: [...els, ...copies], ids: roots.filter((id) => copies.find((c) => c.id === id)?.kind !== "link") };
}

export type AlignMode = "left" | "center" | "right" | "top" | "middle" | "bottom";

/** Alinha os selecionados pela borda/centro do conjunto (como o draw.io). Travados não se movem. */
export function alignEls(els: MapElement[], M: Model, ids: string[], mode: AlignMode): MapElement[] {
  const items = movable(els, M, ids);
  if (items.length < 2) return els;
  const x0 = Math.min(...items.map((i) => i.b.x)), x1 = Math.max(...items.map((i) => i.b.x + i.b.w));
  const y0 = Math.min(...items.map((i) => i.b.y)), y1 = Math.max(...items.map((i) => i.b.y + i.b.h));
  return items.reduce((acc, { id, b }) => {
    const dx = mode === "left" ? x0 - b.x : mode === "right" ? x1 - (b.x + b.w) : mode === "center" ? (x0 + x1) / 2 - (b.x + b.w / 2) : 0;
    const dy = mode === "top" ? y0 - b.y : mode === "bottom" ? y1 - (b.y + b.h) : mode === "middle" ? (y0 + y1) / 2 - (b.y + b.h / 2) : 0;
    return dx || dy ? moveBy(acc, M, id, dx, dy) : acc;
  }, els);
}

/** Distribui os selecionados com o mesmo espaço entre eles, na horizontal ou na vertical. */
export function distributeEls(els: MapElement[], M: Model, ids: string[], axis: "h" | "v"): MapElement[] {
  const items = movable(els, M, ids).sort((a, b) => (axis === "h" ? a.b.x - b.b.x : a.b.y - b.b.y));
  if (items.length < 3) return els;
  const first = items[0].b, last = items[items.length - 1].b;
  const total = axis === "h" ? last.x + last.w - first.x : last.y + last.h - first.y;
  const sizes = items.reduce((n, i) => n + (axis === "h" ? i.b.w : i.b.h), 0);
  const gap = (total - sizes) / (items.length - 1);
  let pos = axis === "h" ? first.x : first.y;
  return items.reduce((acc, { id, b }) => {
    const d = pos - (axis === "h" ? b.x : b.y);
    pos += (axis === "h" ? b.w : b.h) + gap;
    return Math.abs(d) > 0.5 ? moveBy(acc, M, id, axis === "h" ? d : 0, axis === "v" ? d : 0) : acc;
  }, els);
}

/** Mesma largura/altura do primeiro selecionado. */
export function sameSize(els: MapElement[], M: Model, ids: string[], dim: "w" | "h"): MapElement[] {
  const items = movable(els, M, ids);
  if (items.length < 2) return els;
  const ref = items[0].b;
  return items.slice(1).reduce((acc, { id, b }) => setRect(acc, M, id, { ...b, w: dim === "w" ? ref.w : b.w, h: dim === "h" ? ref.h : b.h }), els);
}

/** Caixas dos selecionados que podem mudar de tamanho juntas (sem travados, conexões e linhas). */
export const resizable = (els: MapElement[], M: Model, ids: string[]) => movable(els, M, ids).filter((i) => !i.el.style?.points);

/** Mesmo tamanho para várias caixas (RF-180). `dir` diz a borda puxada: a oposta fica parada. */
export function resizeAll(els: MapElement[], M: Model, items: { id: string; b: Box }[], size: { w?: number; h?: number }, dir = "se"): MapElement[] {
  return items.reduce((acc, { id, b }) => {
    const w = size.w === undefined ? b.w : Math.max(16, size.w), h = size.h === undefined ? b.h : Math.max(12, size.h);
    return setRect(acc, M, id, { x: dir.includes("w") ? b.x + b.w - w : b.x, y: dir.includes("n") ? b.y + b.h - h : b.y, w, h });
  }, els);
}

function movable(els: MapElement[], M: Model, ids: string[]) {
  return ids.map((id) => ({ id, el: els.find((e) => e.id === id), b: boxOf(M, els, id) }))
    .filter((i): i is { id: string; el: MapElement; b: Box } => !!i.el && !!i.b && i.el.kind !== "link" && !i.el.style?.locked);
}

export interface Guide { x?: number; y?: number; from: number; to: number }

/**
 * Guias inteligentes (como no draw.io): ao mover, encaixa as bordas e o centro do conjunto nas
 * bordas e centros das outras caixas visíveis, se estiverem a menos de `tol`. Devolve o deslocamento
 * corrigido e as linhas-guia para desenhar.
 */
export function smartSnap(moving: Box, others: Box[], dx: number, dy: number, tol: number) {
  const b = { x: moving.x + dx, y: moving.y + dy, w: moving.w, h: moving.h };
  const xs = [b.x, b.x + b.w / 2, b.x + b.w], ys = [b.y, b.y + b.h / 2, b.y + b.h];
  let bestX: { d: number; v: number; o: Box } | null = null, bestY: { d: number; v: number; o: Box } | null = null;
  for (const o of others) {
    for (const ox of [o.x, o.x + o.w / 2, o.x + o.w]) for (const x of xs) {
      const d = ox - x; if (Math.abs(d) <= tol && (!bestX || Math.abs(d) < Math.abs(bestX.d))) bestX = { d, v: ox, o };
    }
    for (const oy of [o.y, o.y + o.h / 2, o.y + o.h]) for (const y of ys) {
      const d = oy - y; if (Math.abs(d) <= tol && (!bestY || Math.abs(d) < Math.abs(bestY.d))) bestY = { d, v: oy, o };
    }
  }
  const ndx = dx + (bestX?.d ?? 0), ndy = dy + (bestY?.d ?? 0), guides: Guide[] = [];
  const fb = { x: moving.x + ndx, y: moving.y + ndy, w: moving.w, h: moving.h };
  if (bestX) guides.push({ x: bestX.v, from: Math.min(fb.y, bestX.o.y) - 6, to: Math.max(fb.y + fb.h, bestX.o.y + bestX.o.h) + 6 });
  if (bestY) guides.push({ y: bestY.v, from: Math.min(fb.x, bestY.o.x) - 6, to: Math.max(fb.x + fb.w, bestY.o.x + bestY.o.w) + 6 });
  return { dx: ndx, dy: ndy, guides };
}

/** Caixa que envolve vários retângulos. */
export function unionBox(bs: Box[]): Box | null {
  if (!bs.length) return null;
  const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y));
  return { x: x0, y: y0, w: Math.max(...bs.map((b) => b.x + b.w)) - x0, h: Math.max(...bs.map((b) => b.y + b.h)) - y0 };
}
