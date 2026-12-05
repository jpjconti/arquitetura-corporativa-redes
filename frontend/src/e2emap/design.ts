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
