/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Motor do mapa E2E, desenhado a partir do cadastro (planilha v2, ADR-007).
 *
 * - `buildModel()` transforma camadas, blocos, componentes e sistemas do `LandscapeData` numa
 *   árvore de caixas. A página é uma grade de 24 colunas com linhas de 40 px; cada camada usa
 *   `gridRow/gridCol/gridW/gridH` (ou é posicionada automaticamente), camadas com a mesma `zone`
 *   ganham uma moldura, e dentro da camada blocos e componentes ocupam células de uma grade interna.
 * - `MapEngine` desenha o SVG e cuida de zoom, pan e foco. O desenho é imperativo (innerHTML de
 *   um <g>) para manter a navegação fluida com centenas de caixas; o React só cuida da casca.
 *
 * Níveis de detalhe:
 *   0 = visão camadas, 1 = visão componentes, 2 = visão sistemas dentro dos componentes.
 *   Em "auto" o nível segue o zoom.
 */

import type { Group, LandscapeData, MapElement, MapStyle } from "../types";

export type Kind = "root" | "zone" | "layer" | "block" | "capability" | "actor";
export type LevelMode = "auto" | 0 | 1 | 2;

export interface Sys { name: string; tags: string[]; tagIds: string[]; toolId: string }
export interface Box { x: number; y: number; w: number; h: number }
export interface MapNode {
  id: string; name: string; kind: Kind; desc?: string;
  at?: number[]; grid?: { cols?: number }; span?: number; rows?: number; spacer?: boolean;
  children?: MapNode[]; parent: MapNode | null; depth: number; box?: Box;
  systems: Sys[]; vertical?: boolean; spine?: boolean;
  /** camada no estilo "barra" (título girado à esquerda) ou "externo" (caixas escuras) */
  bar?: boolean; ext?: boolean; groupId?: string; categoryId?: string; categoryIds?: string[];
  /** cores escolhidas no editor do desenho (RF-150) */
  style?: MapStyle;
  /** etiquetas de sistema (nível 2); `more` = etiqueta "+N sistemas" quando nem todos cabem */
  chip?: { font: number; items: { x: number; y: number; w: number; h: number; label: string; s: Sys; more?: number }[] } | null;
  stats: { caps: number; sys: number; gaps: number };
  el?: SVGGElement; _o?: boolean;
  /** espaço livre entre o topo do contêiner e o primeiro filho (limita o tamanho do título) */
  head?: number;
}
export interface Model {
  title: string; root: MapNode; byId: Map<string, MapNode>; list: MapNode[]; caps: MapNode[];
  /** textos, formas livres e conexões do desenho exato (fora da árvore de níveis) */
  extras: MapElement[];
}

const HEAD: Record<string, number> = { root: 0, zone: 20, layer: 24, block: 14 };
const AV = ["#f59e0b", "#ec4899", "#6366f1", "#0ea5e9", "#10b981", "#8b5cf6", "#f43f5e", "#14b8a6"];
export const avatarColor = (n: string) => { let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return AV[h % AV.length]; };
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export const subtree = (n: MapNode): MapNode[] => [n, ...(n.children || []).filter((c) => !c.spacer).flatMap(subtree)];
export const ancestors = (n: MapNode) => { const a: MapNode[] = []; let p = n.parent; while (p) { a.push(p); p = p.parent; } return a; };

/* --- Modelo ------------------------------------------------------------------------------ */

function wrap(text: string, w: number, h: number, maxFs: number, minFs: number, cw = 0.62) {
  const words = String(text).split(/\s+/);
  for (let fs = maxFs; fs >= minFs; fs -= 0.5) {
    const maxC = Math.max(1, Math.floor(w / (fs * cw)));
    const lines: string[] = []; let cur = "";
    for (const wd of words) { const t = cur ? cur + " " + wd : wd; if (t.length <= maxC) cur = t; else { if (cur) lines.push(cur); cur = wd; } }
    if (cur) lines.push(cur);
    if (lines.every((l) => l.length <= maxC) && lines.length * fs * 1.15 <= h) return { fs, lines };
  }
  const fs = minFs, maxC = Math.max(2, Math.floor(w / (fs * cw))), n = Math.max(1, Math.floor(h / (fs * 1.15)));
  const lines: string[] = []; let cur = "";
  for (const wd of words) { const t = cur ? cur + " " + wd : wd; if (t.length <= maxC) cur = t; else { if (cur) lines.push(cur); cur = wd.slice(0, maxC); } }
  if (cur) lines.push(cur);
  if (lines.length > n) { lines.length = n; lines[n - 1] = lines[n - 1].slice(0, maxC - 1) + "…"; }
  return { fs, lines };
}
const fit = (t: string, w: number, fs: number, cw = 0.64) => { const c = Math.max(2, Math.floor(w / (fs * cw))); return t.length > c ? t.slice(0, c - 1) + "…" : t; };

/** Grade da página: 24 colunas em 1600 px; linhas de 40 px (incluindo o espaço entre linhas). */
export const GRID = { cols: 24, width: 1600, margin: 24, gap: 14, row: 40, rowGap: 12 };
const CELL_H = 34, CELL_W = 130;
const ZONE_TOP = 26, ZONE_PAD = 9, ZONE_BOTTOM = 12;

const blank = (over: Partial<MapNode>): MapNode =>
  ({ id: "", name: "", kind: "capability", parent: null, depth: 0, systems: [], stats: { caps: 0, sys: 0, gaps: 0 }, ...over } as MapNode);

/** Itens da grade interna de uma camada: blocos (com seus componentes) e componentes soltos, na ordem do cadastro. */
function layerItems(g: Group, data: LandscapeData, sys: Map<string, Sys[]>) {
  const cats = data.categories.filter((c) => c.groupId === g.id);
  const items: MapNode[] = [];
  const blocks = new Map<string, MapNode>();
  for (const c of cats) {
    const cap = blank({ id: c.id, name: c.title, desc: c.description, kind: g.style === "external" ? "actor" : "capability",
      span: c.spanW, rows: c.spanH, systems: sys.get(c.id) || [], categoryId: c.id, groupId: g.id });
    const bname = (c.block || "").trim();
    if (!bname || g.style === "external" || g.style === "bar") { items.push(cap); continue; }
    const key = bname.toLocaleLowerCase();
    let b = blocks.get(key);
    if (!b) {
      b = blank({ id: `${g.id}::${key}`, name: bname, kind: "block", children: [], groupId: g.id });
      blocks.set(key, b); items.push(b);
    }
    if (c.blockCols && !b.grid) b.grid = { cols: c.blockCols };
    b.children!.push(cap);
  }
  // bloco: ocupa na camada tantas colunas quanto as suas colunas internas, e tantas linhas quanto precisar
  for (const b of blocks.values()) {
    const kids = b.children!, cols = b.grid?.cols || Math.min(kids.length, 3);
    b.grid = { cols };
    b.span = cols;
    b.rows = packRows(kids, cols) + 0.4; // cabeçalho do bloco
  }
  return items;
}

/** Quantas linhas um conjunto de itens ocupa numa grade de `cols` colunas (mesmo algoritmo de `layout`). */
function packRows(items: MapNode[], cols: number) {
  const occ: number[][] = []; let rows = 0;
  const free = (r: number, c: number, rs: number, cs: number) => { for (let i = r; i < r + rs; i++) for (let j = c; j < c + cs; j++) if (occ[i]?.[j]) return false; return true; };
  for (const it of items) {
    const cs = Math.min(it.span || 1, cols), rs = Math.ceil(it.rows || 1);
    let r = 0, c = 0, ok = false;
    for (r = 0; r < 400; r++) { for (c = 0; c <= cols - cs; c++) if (free(r, c, rs, cs)) { ok = true; break; } if (ok) break; }
    for (let i = r; i < r + rs; i++) { occ[i] = occ[i] || []; for (let j = c; j < c + cs; j++) occ[i][j] = 1; }
    rows = Math.max(rows, r + rs);
  }
  return rows;
}

const colX = (col: number) => GRID.margin + (col - 1) * ((GRID.width - 2 * GRID.margin + GRID.gap) / GRID.cols);
const colW = (w: number) => w * ((GRID.width - 2 * GRID.margin + GRID.gap) / GRID.cols) - GRID.gap;

export function buildModel(data: LandscapeData, title = "Arquitetura"): Model {
  const tagName = new Map(data.tags.map((t) => [t.id, t.name]));
  const sys = new Map<string, Sys[]>();
  for (const t of data.tools) {
    const tags = (t.tagIds || []).map((id) => tagName.get(id)).filter(Boolean) as string[];
    (sys.get(t.categoryId) || sys.set(t.categoryId, []).get(t.categoryId)!).push({ name: t.name.trim(), tags, tagIds: t.tagIds || [], toolId: t.id });
  }
  if (data.mapElements?.length) {
    const M = finish(exactTree(data.mapElements, sys, title), title, true);
    M.extras = data.mapElements.filter((e) => FREE.has(e.kind));
    return M;
  }

  // 1) cada camada vira um nó com a sua grade interna e uma altura natural (se gridH não vier)
  type Placed = { g: Group; node: MapNode; row: number; col: number; w: number; h: number };
  const placed: Placed[] = [];
  for (const g of data.groups) {
    const items = layerItems(g, data, sys);
    const ext = g.style === "external", bar = g.style === "bar";
    const node = blank({ id: g.id, name: g.title, desc: g.description, kind: ext ? "zone" : "layer", children: items, ext, bar, groupId: g.id });
    const w = Math.min(GRID.cols, Math.max(1, g.gridW || GRID.cols));
    const widthPx = colW(w) - (bar ? 28 : 12);
    const maxSpan = Math.max(1, ...items.map((i) => i.span || 1));
    const cols = bar ? 1 : Math.max(maxSpan, g.innerCols || Math.max(1, Math.min(items.reduce((n, i) => n + (i.span || 1), 0) || 1, Math.floor(widthPx / CELL_W))));
    node.grid = { cols };
    const rows = Math.max(1, packRows(items, cols));
    const natural = (bar || ext ? 12 : 30) + rows * CELL_H + (rows - 1) * 5 + 8;
    const h = g.gridH || Math.max(2, Math.ceil((natural + GRID.rowGap) / GRID.row));
    placed.push({ g, node, row: g.gridRow || 0, col: g.gridCol || 0, w, h });
  }

  // 2) camadas sem posição: prateleiras logo abaixo de tudo que já tem posição
  let shelfRow = Math.max(1, ...placed.filter((p) => p.row).map((p) => p.row + p.h));
  let shelfCol = 1, shelfH = 0;
  for (const p of placed) {
    if (p.row && p.col) continue;
    if (p.row && !p.col) { p.col = 1; continue; }
    if (shelfCol + p.w - 1 > GRID.cols) { shelfRow += shelfH; shelfCol = 1; shelfH = 0; }
    p.row = shelfRow; p.col = shelfCol; shelfCol += p.w; shelfH = Math.max(shelfH, p.h);
    if (p.col + p.w - 1 > GRID.cols) p.w = GRID.cols - p.col + 1;
  }

  // 3) linhas da grade -> pixels, abrindo espaço para o título e a borda das zonas
  const zoneOf = (p: Placed) => (p.g.zone || "").trim();
  const zones = new Map<string, Placed[]>();
  placed.forEach((p) => { const z = zoneOf(p); if (z) (zones.get(z) || zones.set(z, []).get(z)!).push(p); });
  const maxRow = Math.max(1, ...placed.map((p) => p.row + p.h));
  const zoneStart = new Set<number>(), zoneEnd = new Set<number>();
  zones.forEach((ps) => { zoneStart.add(Math.min(...ps.map((p) => p.row))); zoneEnd.add(Math.max(...ps.map((p) => p.row + p.h))); });
  const rowY: number[] = [];
  let y = GRID.margin;
  for (let r = 1; r <= maxRow; r++) {
    if (zoneEnd.has(r)) y += ZONE_BOTTOM;
    if (zoneStart.has(r)) y += ZONE_TOP;
    rowY[r] = y; y += GRID.row;
  }
  const root = blank({ id: "e2e", name: title, kind: "root", children: [], depth: 0 });
  for (const p of placed) {
    const top = rowY[p.row], bottom = rowY[p.row + p.h - 1] + GRID.row - GRID.rowGap; // fim da última linha da camada
    p.node.at = [colX(p.col), top, colW(p.w), bottom - top];
  }

  // 4) zonas: moldura em volta das camadas da mesma zona
  const zoneNodes = new Map<string, MapNode>();
  zones.forEach((ps, z) => {
    const x0 = Math.min(...ps.map((p) => p.node.at![0])) - ZONE_PAD, y0 = Math.min(...ps.map((p) => p.node.at![1])) - ZONE_TOP + 6;
    const x1 = Math.max(...ps.map((p) => p.node.at![0] + p.node.at![2])) + ZONE_PAD;
    const y1 = Math.max(...ps.map((p) => p.node.at![1] + p.node.at![3])) + ZONE_PAD;
    zoneNodes.set(z, blank({ id: `zone::${z.toLocaleLowerCase()}`, name: z, kind: "zone", at: [x0, y0, x1 - x0, y1 - y0], children: [] }));
  });
  zoneNodes.forEach((zn) => root.children!.push(zn));
  for (const p of placed) {
    const z = zoneOf(p);
    (z ? zoneNodes.get(z)!.children! : root.children!).push(p.node);
  }
  const height = Math.max(400, y + GRID.margin);
  root.box = { x: 0, y: 0, w: GRID.width, h: height };
  return finish(root, title, false);
}

/**
 * Desenho exato (RF-140): a árvore de elementos da planilha, com as mesmas regras de posição do
 * desenho original (`at` no canvas, ou grade `cols` do pai com `span`/`rows`). Nada é recalculado.
 */
function exactTree(els: MapElement[], sys: Map<string, Sys[]>, title: string): MapNode {
  const root = blank({ id: "e2e", name: title, kind: "root", children: [], depth: 0 });
  const nodes = new Map<string, MapNode>();
  const tree = els.filter((e) => !FREE.has(e.kind));
  for (const e of tree) {
    const kind = e.kind === "box" ? "capability" : e.kind === "spacer" ? "capability" : e.kind;
    const seen = new Set<string>(), systems: Sys[] = [];
    (e.categoryIds || []).forEach((c) => (sys.get(c) || []).forEach((s) => { if (!seen.has(s.toolId)) { seen.add(s.toolId); systems.push(s); } }));
    nodes.set(e.id, blank({
      id: e.id, name: e.name || e.id, desc: e.description, kind: kind as Kind, at: e.at ? [...e.at] : undefined,
      grid: e.cols ? { cols: e.cols } : undefined, span: e.span, rows: e.rows, spacer: e.kind === "spacer",
      children: e.kind === "box" || e.kind === "actor" || e.kind === "spacer" ? undefined : [],
      systems, categoryIds: e.categoryIds, categoryId: e.categoryIds?.[0], groupId: e.groupId, style: e.style,
    }));
  }
  for (const e of tree) {
    const n = nodes.get(e.id)!, p = e.parentId ? nodes.get(e.parentId) : undefined;
    ((p && p.children) || root.children!).push(n);
  }
  // canvas: até a borda mais distante, com a mesma margem do elemento mais à esquerda
  const top = root.children!.filter((n) => n.at);
  const m = Math.max(0, Math.min(...top.map((n) => n.at![0]), 12));
  let w = Math.max(...top.map((n) => n.at![0] + n.at![2]), 400) + m;
  let h = Math.max(...top.map((n) => n.at![1] + n.at![3]), 300) + m;
  // textos e formas também contam para o tamanho do canvas
  for (const e of els) if (FREE.has(e.kind) && e.at) {
    w = Math.max(w, e.at[0] + e.at[2] + m); h = Math.max(h, e.at[1] + e.at[3] + m);
  }
  root.box = { x: 0, y: 0, w, h };
  return root;
}

/** elementos livres: desenhados por cima, sem entrar nos níveis 0/1/2 */
export const FREE = new Set(["text", "shape", "link"]);

function finish(root: MapNode, title: string, exact: boolean): Model {
  // 5) índices, layout interno e estatísticas
  const byId = new Map<string, MapNode>([["e2e", root]]), list: MapNode[] = [], caps: MapNode[] = [];
  const walk = (n: MapNode, parent: MapNode, depth: number) => {
    n.parent = parent; n.depth = depth;
    if (n.spacer) return; // espaço vazio: ocupa células da grade, não é desenhado
    byId.set(n.id, n); list.push(n);
    (n.children || []).forEach((c) => walk(c, n, depth + 1));
    if (n.kind === "capability" || n.kind === "actor") caps.push(n);
  };
  root.children!.forEach((c) => walk(c, root, 1));
  layout(root);
  // elementos sem posição (pai sem "at" nem grade) ficam fora do desenho
  const drawn = (n: MapNode) => !!n.box;
  for (let i = list.length - 1; i >= 0; i--) if (!drawn(list[i])) { byId.delete(list[i].id); list.splice(i, 1); }
  for (let i = caps.length - 1; i >= 0; i--) if (!drawn(caps[i])) caps.splice(i, 1);
  const prune = (n: MapNode) => { if (n.children) { n.children = n.children.filter((c) => c.spacer || drawn(c)); n.children.forEach(prune); } };
  prune(root);
  caps.forEach((c) => { c.vertical = c.box!.h > c.box!.w * 3; c.spine = exact && !!c.at && !!c.vertical; /* barramento vertical com posição própria */ });
  // fonte dos sistemas: uma só no mapa (a que cabe em ~70% dos módulos), menor só onde não cabe
  const fits = caps.filter((c) => c.systems.length && !c.spine).map((c) => chipFit(c, TYPE.chipMax)?.f ?? 0).sort((a, b) => a - b);
  const chipG = typoFrozen ? chipGlobal : fits.length ? Math.max(TYPE.chipMin, fits[Math.floor((fits.length - 1) * 0.3)]) : TYPE.chipMax;
  caps.forEach((c) => { c.chip = chipLayout(c, chipG); });
  chipGlobal = chipG;
  // espaço livre acima do primeiro filho: o título do contêiner não pode passar dele (sem sobreposição)
  list.forEach((n) => {
    // só filhos desenhados dentro do contêiner (no desenho exato um filho pode estar em outro lugar)
    const kids = (n.children || []).filter((c) => c.box && !c.spacer && n.box && c.box.y >= n.box.y - 0.5 && c.box.y < n.box.y + n.box.h
      && c.box.x >= n.box.x - 0.5 && c.box.x + c.box.w <= n.box.x + n.box.w + 0.5);
    if (n.box && kids.length) n.head = Math.min(...kids.map((c) => c.box!.y)) - n.box.y;
  });
  [root, ...list].forEach((n) => {
    const cs = subtree(n).filter((x) => x.kind === "capability" || x.kind === "actor");
    const names = new Set(cs.flatMap((c) => c.systems.map((s) => s.toolId)));
    n.stats = { caps: cs.length, sys: names.size, gaps: cs.filter((c) => !c.systems.length).length };
  });
  return { title, root, byId, list, caps, extras: [] };
}

function layout(n: MapNode) {
  const kids = n.children || []; if (!kids.length) return;
  kids.filter((c) => c.at).forEach((c) => { const [x, y, w, h] = c.at!; c.box = { x, y, w, h }; });
  const grid = kids.filter((c) => !c.at);
  if (grid.length && n.box) {
    const cols = (n.grid && n.grid.cols) || 1, occ: number[][] = [], place: [MapNode, number, number, number, number][] = [];
    let rows = 0;
    const free = (r: number, c: number, rs: number, cs: number) => { for (let i = r; i < r + rs; i++) for (let j = c; j < c + cs; j++) if (occ[i] && occ[i][j]) return false; return true; };
    grid.forEach((ch) => {
      const cs = Math.min(ch.span || 1, cols), rs = ch.rows || 1;
      let r = 0, c = 0, ok = false;
      for (r = 0; !ok && r < 400; r++) { for (c = 0; c <= cols - cs; c++) { if (free(r, c, rs, cs)) { ok = true; break; } } if (ok) break; }
      for (let i = r; i < r + rs; i++) { occ[i] = occ[i] || []; for (let j = c; j < c + cs; j++) occ[i][j] = 1; }
      place.push([ch, r, c, rs, cs]); rows = Math.max(rows, r + rs);
    });
    const head = n.bar ? 6 : n.ext ? 22 : HEAD[n.kind] ?? 0, pad = n.kind === "root" ? 0 : 6, gap = 5, b = n.box;
    const left = n.bar ? 26 : pad;
    const ix = b.x + left, iy = b.y + (head || pad), iw = b.w - left - pad, ih = b.h - (head || pad) - pad;
    const cw = (iw - gap * (cols - 1)) / cols, rh = (ih - gap * (rows - 1)) / rows;
    place.forEach(([ch, r, c, rs, cs]) => { ch.box = { x: ix + c * (cw + gap), y: iy + r * (rh + gap), w: cw * cs + gap * (cs - 1), h: rh * rs + gap * (rs - 1) }; });
  }
  kids.forEach(layout);
}

/** título do módulo aberto (nível 2): acompanha a fonte dos sistemas */
const openTitle = (f: number) => Math.min(8, Math.max(5.2, f * 1.12));
const CHIP_GAP = 1.8;
/** título do módulo aberto: o tamanho escolhido no Modo desenho (limitado à altura da caixa) ou o automático */
const openTitleSize = (n: MapNode, global: number) =>
  n.style?.size ? Math.min(n.style.size, Math.max(4, (n.box!.h - 8) * 0.45)) : openTitle(n.style?.sysSize ?? global);

/** área livre para as etiquetas de sistema e a maior fonte (≤ max) em que todas cabem */
function chipFit(n: MapNode, max: number) {
  // primeiro com etiquetas largas (nome legível); se não couber, aceita etiquetas mais estreitas
  return chipFitW(n, max, 6.5) ?? chipFitW(n, max, 3.5);
}
function chipFitW(n: MapNode, max: number, minChars: number) {
  const S = n.systems, b = n.box!, v = n.vertical;
  for (let f = max; f >= 2.6; f -= 0.2) {
    const head = v ? 4 : openTitleSize(n, max) + 5.5;
    const ix = b.x + (v ? 16 : 4), iy = b.y + head, iw = b.w - (v ? 20 : 8), ih = b.h - head - 4;
    const chH = f * 1.95;
    for (let c = 1; c <= S.length; c++) {
      const r = Math.ceil(S.length / c), cw = (iw - (c - 1) * CHIP_GAP) / c;
      if (cw < chH + f * minChars) break; // etiqueta estreita demais: melhor reduzir a fonte do que cortar o nome
      if (r * chH + (r - 1) * CHIP_GAP <= ih) return { c, r, cw, chH, f, ix, iy };
    }
  }
  return null;
}

/**
 * Etiquetas na fonte exata `f` (tamanho escolhido no Modo desenho, ou o mínimo quando nada cabe):
 * tantas colunas quanto a largura permite e, se faltar altura, a última vira "+N sistemas".
 */
function chipFixed(n: MapNode, f: number) {
  const S = n.systems, b = n.box!, v = n.vertical;
  const head = v ? 4 : openTitleSize(n, f) + 5.5;
  const ix = b.x + (v ? 16 : 4), iy = b.y + head, iw = b.w - (v ? 20 : 8), ih = b.h - head - 4, chH = f * 1.95;
  let c = 1;
  while (c < S.length && (iw - c * CHIP_GAP) / (c + 1) >= chH + f * 6.5) c++;
  const cw = (iw - (c - 1) * CHIP_GAP) / c, rFit = Math.floor((ih + CHIP_GAP) / (chH + CHIP_GAP));
  if (rFit < 1 || cw < chH + f * 2) return null;
  const slots = rFit * c, shown = S.length <= slots ? S.length : slots - 1;
  const pos = (i: number) => ({ x: ix + (i % c) * (cw + CHIP_GAP), y: iy + Math.floor(i / c) * (chH + CHIP_GAP), w: cw, h: chH });
  const items: NonNullable<MapNode["chip"]>["items"] = S.slice(0, shown).map((s, i) => ({ ...pos(i), label: fit(s.name, cw - chH - 4, f, 0.58), s }));
  if (shown < S.length) items.push({ ...pos(shown), label: `+${S.length - shown} sistemas`, s: S[shown], more: S.length - shown });
  return { font: f, items };
}

function chipLayout(n: MapNode, global: number) {
  const S = n.systems; if (!S.length) return null;
  // tamanho escolhido no Modo desenho: respeitado exatamente
  if (n.style?.sysSize) return chipFixed(n, n.style.sysSize);
  const B = chipFit(n, global);
  if (!B) return chipFixed(n, TYPE.chipMin); // não cabe nem reduzindo: mostra o que cabe e "+N"
  return {
    font: B.f,
    items: S.map((s, i) => {
      const col = i % B.c, row = Math.floor(i / B.c);
      return { x: B.ix + col * (B.cw + CHIP_GAP), y: B.iy + row * (B.chH + CHIP_GAP), w: B.cw, h: B.chH, label: fit(s.name, B.cw - B.chH - 4, B.f, 0.58), s };
    }),
  };
}

/* --- Desenho -------------------------------------------------------------------------------- */

/**
 * Escala tipográfica do mapa (unidades do canvas). Em vez de cada texto encher a própria caixa,
 * todos os títulos de um mesmo tipo usam o mesmo tamanho; só encolhem onde a caixa não comporta.
 * - visão geral (nível 0): um tamanho para todas as camadas;
 * - componentes (nível 1): um tamanho por grupo de irmãos (mesma camada ou bloco).
 */
/* Escala tipográfica ÚNICA no mapa inteiro: todas as camadas com o mesmo tamanho de título, todos
   os módulos com o mesmo tamanho de nome, todos os sistemas com o mesmo tamanho; o que não cabe
   quebra linha ou ganha reticências (o nome inteiro fica na dica ao passar o mouse). */
const TYPE = { ov: 26, ovMin: 9, sub: 10, layer: 11.5, layerMin: 8, block: 6.8, capMax: 10, capMin: 5.5, chipMax: 6.5, chipMin: 3.6, rel: 7 };
/** nível forçado no desenho estático do editor (2 = módulos abertos com os sistemas) */
let staticLevel: 0 | 1 | 2 = 1;
/** fonte das etiquetas de sistema no mapa inteiro (o título do módulo aberto acompanha) */
let chipGlobal: number = TYPE.chipMax;
let capFs = new Map<string, number>();
let ovFs: number = TYPE.ov, capG = 7;
const capLabelBox = (b: Box) => ({ w: b.w - 10, h: b.h - 6 });
/** durante um arraste no editor, os tamanhos automáticos ficam parados: sem isso, mexer numa caixa
 * muda a fonte do mapa inteiro a cada quadro (a tela pisca) */
let typoFrozen = false;
export const freezeTypography = (on: boolean) => { typoFrozen = on; };
function computeTypography(M: Model) {
  if (typoFrozen) return;
  capFs = new Map();
  const groups = new Map<string, MapNode[]>();
  M.list.forEach((n) => {
    if (n.kind !== "capability" || n.vertical || !n.parent) return;
    const k = n.parent.id; (groups.get(k) || groups.set(k, []).get(k)!).push(n);
  });
  // módulos: um tamanho para o mapa todo (o maior que cabe em ~70% das caixas); as caixas
  // pequenas demais reduzem só o próprio texto, em vez de puxar o mapa inteiro para baixo
  const all = [...groups.values()].flat();
  const fits = all.map((c) => { const lb = capLabelBox(c.box!); return wrap(c.name, lb.w, lb.h, TYPE.capMax, TYPE.capMin, 0.6).fs; }).sort((a, b) => a - b);
  capG = fits.length ? fits[Math.floor((fits.length - 1) * 0.3)] : TYPE.capMax;
  groups.forEach((_, k) => capFs.set(k, capG));
  // visão geral (nível 0): um tamanho para os títulos de camada (o que cabe na maioria);
  // camada estreita demais reduz só o próprio título
  const ovs = M.list.filter((n) => n.box && n.kind === "layer" && !n.bar).map((n) => {
    const b = n.box!; return wrap(n.name, b.w - 24, b.h * 0.62, TYPE.ov, TYPE.ovMin, 0.6).fs;
  }).sort((a, b) => a - b);
  ovFs = ovs.length ? ovs[Math.floor((ovs.length - 1) * 0.5)] : TYPE.ov;
}

function textLines(lines: string[], cx: number, cy: number, fs: number, cls = "") {
  const y0 = cy - (lines.length - 1) * fs * 1.15 / 2 + fs * 0.35;
  return `<text class="${cls}" x="${cx}" y="${y0}" font-size="${fs}" text-anchor="middle">${lines.map((l, i) => `<tspan x="${cx}" dy="${i ? fs * 1.15 : 0}">${esc(l)}</tspan>`).join("")}</text>`;
}
function badge(x: number, y: number, txt: string | number, fs: number) {
  const w = String(txt).length * fs * 0.62 + fs * 1.4, h = fs * 1.7;
  return `<g class="lb"><rect x="${x - w}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}"/><text x="${x - w / 2}" y="${y + fs * 0.36}" font-size="${fs}" text-anchor="middle">${esc(txt)}</text></g>`;
}
/** quebra o texto em até `max` linhas de largura `w` (reticências na última) */
function clampLines(text: string, w: number, fs: number, max: number, cw = 0.55) {
  const maxC = Math.max(4, Math.floor(w / (fs * cw))), out: string[] = [];
  let cur = "";
  for (const wd of String(text).trim().split(/\s+/)) {
    const t = cur ? cur + " " + wd : wd;
    if (t.length <= maxC) { cur = t; continue; }
    if (cur) out.push(cur);
    cur = wd.length > maxC ? wd.slice(0, maxC - 1) + "…" : wd;
    if (out.length === max) break;
  }
  if (cur && out.length < max) out.push(cur);
  if (out.length === max && out.join(" ").length < text.trim().length) out[max - 1] = out[max - 1].replace(/\s*\S*$/, "").slice(0, maxC - 1) + "…";
  return out;
}

/** nível 0: subtítulo da caixa = descrição (ou, sem descrição, a contagem) */
const ovSub = (n: MapNode, counts: string) => (n.desc || "").trim() || counts;

function overviewBlock(n: MapNode, title: string, sub: string, rot = false) {
  const b = n.box!;
  // tamanho escolhido no Modo desenho: a visão geral acompanha na mesma proporção
  // nível 0: tamanho próprio (ovSize) ou, sem ele, o do nível 1 na mesma proporção
  const base = n.kind === "zone" ? 7.5 : n.kind === "layer" ? TYPE.layer : 0;
  const ovF = n.style?.ovSize ?? (n.style?.size && base ? ovFs * (n.style.size / base) : ovFs);
  if (rot) {
    const t = wrap(title, b.h - 24, b.w - 8, n.style?.ovSize ?? Math.min(16, ovF), 6, 0.6), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    return `<g class="ov" transform="rotate(-90 ${cx} ${cy})">${textLines(t.lines, cx, cy, t.fs, "ot")}</g>`;
  }
  const ov = wrap(title, b.w - 24, b.h * 0.62, ovF, Math.min(ovF, TYPE.ovMin), 0.6);
  const sfs = Math.min(13, Math.max(9, ov.fs * 0.5));
  const titleH = ov.lines.length * ov.fs * 1.15, room = b.h - titleH - 14;
  // descrição em até 3 linhas, no espaço que sobra abaixo do título
  const maxL = Math.max(0, Math.min(3, Math.floor((room - sfs * 0.6) / (sfs * 1.3))));
  const subLines = sub && maxL ? clampLines(sub, b.w - 28, sfs, maxL) : [];
  const subH = subLines.length ? subLines.length * sfs * 1.3 + sfs * 0.6 : 0;
  const top = b.y + b.h / 2 - (titleH + subH) / 2;
  const cy = top + titleH / 2, cx = b.x + b.w / 2;
  const subEl = subLines.length ? `<text class="os" x="${cx}" y="${top + titleH + sfs * 1.35}" font-size="${sfs}" text-anchor="middle">${subLines.map((l, i) => `<tspan x="${cx}" dy="${i ? sfs * 1.3 : 0}">${esc(l)}</tspan>`).join("")}</text>` : "";
  return `<g class="ov">${textLines(ov.lines, cx, cy, ov.fs, "ot")}${subEl}</g>`;
}

/** Dica nativa (<title>) ao passar o mouse: nome, descrição e situação no cadastro. */
function tip(n: MapNode) {
  const lines = [n.name];
  if (n.desc && (n.kind === "capability" || n.kind === "actor" || n.kind === "block")) lines.push(n.desc);
  if (n.kind === "capability" || n.kind === "actor") lines.push(n.systems.length ? `${n.systems.length} sistema(s): ${n.systems.map((s) => s.name).join(", ")}`
    : "Nenhum sistema cadastrado");
  else if (n.stats) lines.push(`${n.stats.caps} componentes · ${n.stats.sys} sistemas · ${n.stats.gaps} lacunas`);
  return `<title>${esc(lines.join("\n"))}</title>`;
}

/**
 * Cores escolhidas no Modo desenho, por nível, como variáveis CSS no grupo do elemento
 * (e2emap.css usa var(--x, padrão)): nível 1+ fill/stroke/color; nível 0 ovFill/ovStroke/ovColor;
 * nível 2 sysFill/sysColor nas etiquetas de sistema. Os grupos do mapa são irmãos (não aninhados),
 * então as variáveis não vazam para outros elementos.
 */
const VARS: [keyof MapStyle, string][] = [["fill", "--sf"], ["stroke", "--ss"], ["color", "--fc"], ["ovFill", "--of"], ["ovStroke", "--os"], ["ovColor", "--oc"], ["sysFill", "--cf"], ["sysColor", "--cc"]];
const SAFE = /^[#a-z0-9(),.%\s-]{1,40}$/i;
const colorAttr = (st?: MapStyle) => {
  if (!st) return "";
  const v = VARS.filter(([k]) => typeof st[k] === "string" && SAFE.test(st[k] as string)).map(([k, css]) => `${css}:${st[k]}`);
  return v.length ? ` style="${esc(v.join(";"))}"` : "";
};
const withColor = (html: string, st?: MapStyle) => {
  if (!st) return html;
  const cls = `${st.color ? " cst" : ""}${st.ovColor ? " ocst" : ""}${st.dashed ? " dsh" : ""}`;
  return html.replace(/^<g class="([^"]*)"/, `<g class="$1${cls}"${colorAttr(st)}`);
};

function drawNode(n: MapNode) {
  const html = withColor(drawNodeBase(n), n.style);
  return staticLevel === 2 && n.chip ? html.replace(/^<g class="n cap/, '<g class="n cap open') : html;
}

function drawNodeBase(n: MapNode) {
  const b = n.box!, rx = n.kind === "capability" || n.kind === "actor" ? (n.spine ? 6 : 3.5) : n.kind === "block" ? 5 : n.kind === "zone" ? 10 : 8;
  const base = `<rect class="b" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${rx}"/>`;
  if (n.kind === "zone") {
    // cartão escuro: camada no estilo "externo", ou zona da raiz só com caixas em grade (desenho exato)
    // zona da raiz que só tem caixas (sem camadas dentro) vira um cartão no nível 0, como as camadas
    const top = !!n.ext || (n.parent?.kind === "root" && !!n.children?.length && !n.children.some((c) => c.kind === "layer" || c.kind === "zone"));
    const zf = Math.min(n.style?.size ?? 8.5, n.head ? Math.max(5, n.head * 0.62) : 99);
    return `<g class="n zone${top ? " top" : ""}" data-id="${esc(n.id)}">${tip(n)}${base}<text class="zt" x="${b.x + 10}" y="${b.y + Math.min(6, (n.head ?? 99) * 0.2) + zf}" font-size="${zf}">${esc(fit(n.name.toUpperCase(), b.w - 16, zf, 0.72))}</text>${top ? overviewBlock(n, n.name, ovSub(n, `${n.children!.length} itens`)) : ""}</g>`;
  }
  if (n.kind === "layer" && n.bar) {
    const t = wrap(n.name, b.h - 24, 18 + ((n.style?.size ?? 0) > TYPE.layer ? n.style!.size! - TYPE.layer : 0), n.style?.size ?? TYPE.layer + 1, 6, 0.58), cx = b.x + 13, cy = b.y + b.h / 2;
    return `<g class="n layer bar" data-id="${esc(n.id)}">${tip(n)}${base}<g class="lt-bar" transform="rotate(-90 ${cx} ${cy})">${textLines(t.lines.slice(0, 1), cx, cy, t.fs, "lt")}</g>${overviewBlock(n, n.name, "", true)}</g>`;
  }
  if (n.kind === "layer") {
    const bw = String(n.stats.caps).length * 6.5 * 0.62 + 6.5 * 1.4 + 14, room = b.w - 9 - bw;
    // tamanho pedido (Modo desenho) ou padrão, limitado à largura e ao espaço acima dos filhos
    const cap = n.head ? Math.max(6, (n.head - 4) / 1.05) : 99, want = Math.min(n.style?.size ?? TYPE.layer, cap);
    const lf = Math.max(Math.min(TYPE.layerMin, want), Math.min(want, room / (n.name.length * 0.58)));
    const t = fit(n.name, room, lf, 0.58), ty = b.y + Math.min(5, Math.max(2, ((n.head ?? 99) - want) / 2)) + want * 0.92;
    return `<g class="n layer" data-id="${esc(n.id)}">${tip(n)}${base}<text class="lt" x="${b.x + 9}" y="${ty}" font-size="${lf}">${esc(t)}</text>${badge(b.x + b.w - 8, ty - want * 0.33, n.stats.caps, Math.min(6.5, want * 0.7))}${overviewBlock(n, n.name, ovSub(n, `${n.stats.caps} componentes · ${n.stats.sys} sistemas`))}</g>`;
  }
  if (n.kind === "block") {
    const bf = Math.min(n.style?.size ?? TYPE.block, n.head ? Math.max(4, (n.head - 2.5) / 1.1) : 99);
    return `<g class="n block" data-id="${esc(n.id)}">${tip(n)}${base}<text class="bt" x="${b.x + 5}" y="${b.y + Math.min(3.9, Math.max(1.5, ((n.head ?? 99) - bf) / 2)) + bf * 0.9}" font-size="${bf}">${esc(fit(n.name.toUpperCase(), b.w - 10, bf, 0.72))}</text></g>`;
  }
  const up = n.name.toUpperCase();
  let lbl: string, tl: string;
  if (n.vertical) {
    const t = wrap(n.name, b.h - 16, b.w - 8, n.style?.size ?? 12, n.style?.size ?? 5, 0.6), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    lbl = `<g class="vl"><g class="lbl" transform="rotate(-90 ${cx} ${cy})">${textLines(t.lines, cx, cy, t.fs)}</g></g>`;
    const lx = b.x + 9, ly = b.y + b.h / 2;
    tl = `<text class="tl" transform="rotate(-90 ${lx} ${ly})" x="${lx}" y="${ly + 2}" font-size="6" text-anchor="middle">${esc(fit(up, b.h - 12, 6))}</text>`;
  } else {
    const lb = capLabelBox(b), g = n.style?.size ?? capFs.get(n.parent!.id) ?? capG;
    const t = wrap(n.name, lb.w, lb.h, g, n.style?.size ?? Math.min(g, TYPE.capMin), 0.6);
    lbl = textLines(t.lines, b.x + b.w / 2, b.y + b.h / 2, t.fs, "lbl");
    const tf = openTitleSize(n, chipGlobal);
    tl = `<text class="tl" x="${b.x + 4}" y="${b.y + 2.6 + tf}" font-size="${tf}">${esc(fit(n.name, b.w - 8, tf, 0.62))}</text>`;
  }
  const chips = n.chip ? `<g class="chips">${n.chip.items.map((c) => {
    const p = c.h * 0.16, sq = c.h - 2 * p, f = n.chip!.font;
    if (c.more) return `<g class="chip more" data-more="${c.more}"><rect class="cb" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="${Math.min(2.2, c.h / 3)}"/><text class="cn" x="${c.x + c.w / 2}" y="${c.y + c.h / 2 + f * 0.36}" font-size="${f}" text-anchor="middle">${esc(c.label)}</text></g>`;
    return `<g class="chip" data-tool="${esc(c.s.toolId)}"><rect class="cb" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="${Math.min(2.2, c.h / 3)}"/><rect class="av" x="${c.x + p}" y="${c.y + p}" width="${sq}" height="${sq}" rx="${sq / 4}" fill="${avatarColor(c.s.name)}"/><text class="avt" x="${c.x + p + sq / 2}" y="${c.y + c.h / 2 + f * 0.33}" font-size="${f * 0.85}" text-anchor="middle">${esc(c.s.name[0]?.toUpperCase())}</text><text class="cn" x="${c.x + c.h + 1}" y="${c.y + c.h / 2 + f * 0.36}" font-size="${f}">${esc(c.label)}</text></g>`;
  }).join("")}</g>` : "";
  const nS = n.systems.length;
  const empTxt = !nS ? (b.w > 60 ? "Nenhum sistema cadastrado" : "Sem sistemas") : b.w > 70 ? `${nS} sistemas · aproxime para ver` : `${nS} sistemas`;
  const ef = Math.min(5.5, Math.max(3.6, b.w / 26));
  const emp = !n.vertical && n.kind !== "actor" && !n.spine
    ? `<text class="emp" x="${b.x + b.w / 2}" y="${b.y + b.h / 2 + ef * 0.9}" font-size="${ef}" text-anchor="middle">${esc(fit(empTxt, b.w - 8, ef, 0.56))}</text>` : "";
  const cls = `n cap${n.kind === "actor" ? " actor" : ""}${n.vertical ? " vert" : ""}${n.spine ? " spine" : ""}`;
  return `<g class="${cls}${n.systems.length ? "" : " none"}" data-id="${esc(n.id)}">${tip(n)}${base}${lbl}${tl}${chips}${emp}${n.spine ? overviewBlock(n, n.name, "", true) : ""}</g>`;
}

/* --- Elementos livres: textos, formas e conexões (RF-150) --------------------------------- */

export const boxOfElement = (M: Model, id: string): Box | undefined => {
  const n = M.byId.get(id); if (n?.box) return n.box;
  const e = M.extras.find((x) => x.id === id);
  return e?.at ? { x: e.at[0], y: e.at[1], w: e.at[2], h: e.at[3] } : undefined;
};

/** ponto na borda do retângulo `b` na direção de (tx, ty) */
export function edgePoint(b: Box, tx: number, ty: number) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, dx = tx - cx, dy = ty - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const sx = dx ? (b.w / 2) / Math.abs(dx) : Infinity, sy = dy ? (b.h / 2) / Math.abs(dy) : Infinity, k = Math.min(sx, sy);
  return { x: cx + dx * k, y: cy + dy * k };
}

export function linkPoints(a: Box, b: Box) {
  const p1 = edgePoint(a, b.x + b.w / 2, b.y + b.h / 2), p2 = edgePoint(b, a.x + a.w / 2, a.y + a.h / 2);
  return { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y };
}

/**
 * Geometria da conexão: reta entre as bordas ("straight", padrão) ou em cotovelo ("orth", como o
 * conector ortogonal do draw.io), saindo pelo lado voltado para o destino. `d` é o caminho SVG,
 * (mx, my) o ponto do rótulo.
 */
export function linkGeom(a: Box, b: Box, route?: string) {
  if (route !== "orth") {
    const p = linkPoints(a, b);
    return { d: `M${p.x1},${p.y1} L${p.x2},${p.y2}`, mx: (p.x1 + p.x2) / 2, my: (p.y1 + p.y2) / 2 };
  }
  const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const dx = bc.x - ac.x, dy = bc.y - ac.y;
  // sem sobreposição na horizontal: sai pelos lados; senão, por cima/baixo
  const horiz = a.x + a.w < b.x || b.x + b.w < a.x ? true : a.y + a.h < b.y || b.y + b.h < a.y ? false : Math.abs(dx) >= Math.abs(dy);
  if (horiz) {
    const x1 = dx >= 0 ? a.x + a.w : a.x, x2 = dx >= 0 ? b.x : b.x + b.w, mx = (x1 + x2) / 2;
    return { d: `M${x1},${ac.y} H${mx} V${bc.y} H${x2}`, mx, my: (ac.y + bc.y) / 2 };
  }
  const y1 = dy >= 0 ? a.y + a.h : a.y, y2 = dy >= 0 ? b.y : b.y + b.h, my = (y1 + y2) / 2;
  return { d: `M${ac.x},${y1} V${my} H${bc.x} V${y2}`, mx: (ac.x + bc.x) / 2, my };
}

const markerId = (c: string) => "ah-" + c.replace(/[^a-z0-9]/gi, "");
export function markerDefs(colors: string[]) {
  return `<defs>${[...new Set(colors)].map((c) => `<marker id="${markerId(c)}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${esc(c)}"/></marker>`).join("")}</defs>`;
}
const LINK_C = "#5f7186", SHAPE_C = "#8a9bb0", TEXT_C = "#1f2d3d";

export function drawLine(x1: number, y1: number, x2: number, y2: number, st: MapStyle | undefined, arrowDefault: "end" | "none", cls = "") {
  const c = st?.stroke || LINK_C, ar = st?.arrow || arrowDefault;
  const m = `marker-end="url(#${markerId(c)})"`, ms = ar === "both" ? ` marker-start="url(#${markerId(c)})"` : "";
  return `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${esc(c)}" stroke-width="1.3"${st?.dashed ? ' stroke-dasharray="4 3"' : ""}${ar === "none" ? "" : " " + m + ms}/>`;
}

export function drawFree(M: Model, e: MapElement): string {
  const st = e.style;
  if (e.kind === "link") {
    const a = e.sourceId && boxOfElement(M, e.sourceId), b = e.targetId && boxOfElement(M, e.targetId);
    if (!a || !b) return "";
    const g = linkGeom(a, b, st?.route), mx = g.mx, my = g.my;
    const lbl = e.name ? (() => { const w = Math.min(160, e.name.length * 3.9 + 10); return `<rect class="lkb" x="${mx - w / 2}" y="${my - 6}" width="${w}" height="12" rx="6"/><text class="lkt" x="${mx}" y="${my + 2.4}" font-size="6.6" text-anchor="middle">${esc(fit(e.name, w - 6, 6.6))}</text>`; })() : "";
    const c = st?.stroke || LINK_C, ar = st?.arrow || "end";
    const mk = ar === "none" ? "" : ` marker-end="url(#${markerId(c)})"${ar === "both" ? ` marker-start="url(#${markerId(c)})"` : ""}`;
    return `<g class="lk" data-el="${esc(e.id)}"><path d="${g.d}" fill="none" stroke="${esc(c)}" stroke-width="1.3" stroke-linejoin="round"${st?.dashed ? ' stroke-dasharray="4 3"' : ""}${mk}/>${lbl}</g>`;
  }
  if (!e.at) return "";
  const [x, y, w, h] = e.at;
  if (e.kind === "text") {
    const fs = st?.size || 10, lines = (e.name || "").split("\n");
    const anchor = st?.align === "center" ? "middle" : "start", tx = anchor === "middle" ? x + w / 2 : x;
    return `<g class="ftx" data-el="${esc(e.id)}"><text x="${tx}" y="${y + fs}" font-size="${fs}" fill="${esc(st?.color || TEXT_C)}" font-weight="${st?.bold ? 800 : 500}" text-anchor="${anchor}">${lines.map((l, i) => `<tspan x="${tx}" dy="${i ? fs * 1.25 : 0}">${esc(l)}</tspan>`).join("")}</text></g>`;
  }
  const sh = st?.shape || "rect";
  if (sh === "line" || sh === "arrow") {
    const [x1, y1, x2, y2] = st?.points || [x, y + h / 2, x + w, y + h / 2];
    return `<g class="fsh" data-el="${esc(e.id)}">${drawLine(x1, y1, x2, y2, { stroke: SHAPE_C, ...st }, sh === "arrow" ? "end" : "none")}</g>`;
  }
  const fill = st?.fill || "none", stroke = st?.stroke || SHAPE_C, dash = st?.dashed ? ' stroke-dasharray="4 3"' : "";
  const shape = sh === "ellipse"
    ? `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${esc(fill)}" stroke="${esc(stroke)}" stroke-width="1.2"${dash}/>`
    : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${esc(fill)}" stroke="${esc(stroke)}" stroke-width="1.2"${dash}/>`;
  const label = e.name ? textLines(wrap(e.name, w - 8, h - 6, 9, 5).lines, x + w / 2, y + h / 2, wrap(e.name, w - 8, h - 6, 9, 5).fs, "") : "";
  return `<g class="fsh"${colorAttr(st)}>${shape}${label ? label.replace("<text", `<text fill="${esc(st?.color || TEXT_C)}"`) : ""}</g>`;
}

export function extraColors(M: Model) {
  return [LINK_C, SHAPE_C, ...M.extras.map((e) => e.style?.stroke).filter(Boolean) as string[]];
}

/** Nível que o zoom `k` mostra (mesma regra do mapa): 0 se o nome do módulo ficaria ilegível,
 * 2 se as etiquetas de sistema já ficam legíveis, 1 entre os dois. Usado no Modo desenho em "Auto". */
export function zoomLevels(M: Model) {
  computeTypography(M);
  const cap = capG, chip = chipGlobal;
  return (k: number): 0 | 1 | 2 => (cap * k < 7.5 ? 0 : chip * k >= 7.5 ? 2 : 1);
}

/** SVG estático do desenho (editor): mesmos desenhos do mapa, sem zoom semântico */
export function renderStatic(M: Model, level: 0 | 1 | 2 = 1): string {
  computeTypography(M);
  staticLevel = level;
  const html = M.list.map(drawNode).join("");
  staticLevel = 1;
  return html + (M.extras.length
    ? `${markerDefs(extraColors(M))}${M.extras.filter((e) => e.kind !== "link").map((e) => drawFree(M, e)).join("")}${M.extras.filter((e) => e.kind === "link").map((e) => drawFree(M, e)).join("")}`
    : "");
}

/* --- Controlador ------------------------------------------------------------------------- */

export interface EngineEvents {
  onSelect: (id: string, hlSys: string | null) => void;
  onView: (info: { level: 0 | 1 | 2; zoom: number }) => void;
  /** clique numa etiqueta de sistema (nível 2): abre a ficha do sistema */
  onSystem?: (toolId: string) => void;
}

export class MapEngine {
  M: Model | null = null;
  view = { x: 0, y: 0, k: 1 };
  sel = "e2e";
  hlSys: string | null = null;
  level: LevelMode = "auto";
  private anim = 0;
  private ptrs = new Map<number, number[]>();
  private downAt: number[] = [0, 0];
  private moved = 0;
  private pinch: { d: number } | null = null;
  private reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  private ro: ResizeObserver;
  private disposers: (() => void)[] = [];

  constructor(private stage: HTMLElement, private svg: SVGSVGElement, private vp: SVGGElement, private ev: EngineEvents) {
    this.bind();
    // tela mudou de tamanho (girar o celular, abrir painel): se a vista ainda é a inicial, reenquadra
    this.ro = new ResizeObserver(() => {
      if (!this.M) return;
      if (this.sel === "e2e" && Math.abs(this.view.k - this.fitK) < 1e-6) { this.view = this.fitRoot(); this.paint(); }
      this.apply();
    });
    this.ro.observe(stage);
  }

  dispose() { clearTimeout(this.tapTimer); cancelAnimationFrame(this.anim); this.ro.disconnect(); this.disposers.forEach((d) => d()); }

  setModel(M: Model, keepView = false) {
    if (!this.M) keepView = false; // primeiro desenho deste motor: sempre enquadra
    this.M = M;
    computeTypography(M);
    const extras = M.extras.length
      ? `${markerDefs(extraColors(M))}<g class="xl" pointer-events="none">${M.extras.filter((e) => e.kind !== "link").map((e) => drawFree(M, e)).join("")}${M.extras.filter((e) => e.kind === "link").map((e) => drawFree(M, e)).join("")}</g>`
      : "";
    this.vp.innerHTML = M.list.map(drawNode).join("") + extras;
    this.vp.querySelectorAll<SVGGElement>("[data-id]").forEach((el) => { const n = M.byId.get(el.dataset.id!); if (n) n.el = el; });
    if (!M.byId.has(this.sel)) this.sel = "e2e";
    if (!keepView) this.view = this.fitRoot();
    this.paint(); this.apply(true); this.mark();
  }

  setLevel(l: LevelMode) {
    this.level = l;
    this.apply(true);
    if (l !== "auto" && this.M && this.sel === "e2e") this.animateTo(this.fitRoot());
  }

  /** destaca a etiqueta do sistema selecionado */
  paint() {
    const M = this.M; if (!M) return;
    this.vp.querySelectorAll(".chip.hl").forEach((e) => e.classList.remove("hl"));
    if (this.hlSys) this.vp.querySelectorAll(`.chip[data-tool="${CSS.escape(this.hlSys)}"]`).forEach((e) => e.classList.add("hl"));
  }

  private lodFor(k: number): 0 | 1 | 2 {
    if (this.level !== "auto") return this.level;
    if (k <= this.fitK * 1.04) return 0; // desenho inteiro na tela: sempre a visão das camadas
    // muda de nível só quando o texto do nível seguinte já fica legível na tela (≈7,5 px),
    // em qualquer tamanho de tela — no celular o zoom precisa ir mais longe antes de trocar
    return capG * k < 7.5 ? 0 : 1;
  }

  apply(force = false) {
    const M = this.M; if (!M) return;
    const { x, y, k } = this.view;
    this.vp.setAttribute("transform", `translate(${x} ${y}) scale(${k})`);
    const base = this.lodFor(k), lod = base === 0 ? "overview" : "detail";
    if (this.svg.dataset.lod !== lod) this.svg.dataset.lod = lod;
    let open = 0;
    for (const c of M.caps) {
      const o = !!(c.chip && (this.level === 2 || (this.level === "auto" && lod === "detail" && c.chip.font * k >= 7.5)));
      if (force || c._o !== o) { c._o = o; c.el!.classList.toggle("open", o); }
      if (o) open++;
    }
    const level = base === 0 ? 0 : open ? 2 : 1;
    this.svg.dataset.level = String(level);
    this.ev.onView({ level, zoom: k });
  }

  /* câmera */
  rect() { return this.stage.getBoundingClientRect(); }
  fitBox(b: Box, frac: number) { const r = this.rect(); const k = Math.min((r.width * frac) / b.w, (r.height * frac) / b.h, 60); return this.at(b, k); }
  private at(b: Box, k: number) { const r = this.rect(); return { k, x: r.width / 2 - (b.x + b.w / 2) * k, y: r.height / 2 - (b.y + b.h / 2) * k }; }
  private kmin() { const r = this.rect(), b = this.M!.root.box!; return Math.min(r.width / b.w, r.height / b.h) * 0.5; }

  animateTo(t: { x: number; y: number; k: number }) {
    cancelAnimationFrame(this.anim);
    if (this.reduce) { this.view = t; this.apply(); return; }
    const r = this.rect(), s = { ...this.view }, t0 = performance.now(), D = 560;
    const c0 = [(r.width / 2 - s.x) / s.k, (r.height / 2 - s.y) / s.k], c1 = [(r.width / 2 - t.x) / t.k, (r.height / 2 - t.y) / t.k];
    const step = (now: number) => {
      const u = Math.min(1, (now - t0) / D), e = u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
      const k = Math.exp(Math.log(s.k) + (Math.log(t.k) - Math.log(s.k)) * e);
      const cx = c0[0] + (c1[0] - c0[0]) * e, cy = c0[1] + (c1[1] - c0[1]) * e;
      this.view = { k, x: r.width / 2 - cx * k, y: r.height / 2 - cy * k }; this.apply();
      if (u < 1) this.anim = requestAnimationFrame(step);
    };
    this.anim = requestAnimationFrame(step);
  }
  zoomAt(f: number, px: number, py: number) {
    const k = Math.min(60, Math.max(this.kmin(), this.view.k * f)), g = k / this.view.k;
    this.view = { k, x: px - (px - this.view.x) * g, y: py - (py - this.view.y) * g }; this.apply();
  }
  zoomCenter(f: number) {
    const r = this.rect(), k = Math.min(60, Math.max(this.kmin(), this.view.k * f)), g = k / this.view.k;
    this.animateTo({ k, x: r.width / 2 - (r.width / 2 - this.view.x) * g, y: r.height / 2 - (r.height / 2 - this.view.y) * g });
  }
  fitAll() { if (this.M) this.animateTo(this.fitRoot()); }
  /** visão geral: limpa a seleção, volta ao nível 0 e centraliza o desenho inteiro */
  home() {
    if (!this.M) return;
    this.level = "auto";
    this.sel = "e2e"; this.hlSys = null; this.mark();
    this.ev.onSelect("e2e", null);
    this.animateTo(this.fitRoot());
  }
  private fitK = -1;
  /** desenho inteiro: centrado na horizontal; alinhado ao topo quando sobra altura (celular em pé) */
  fitRoot() {
    const b = this.M!.root.box!, r = this.rect();
    const k = Math.min((r.width - 24) / b.w, (r.height - 24) / b.h, 60), v = this.at(b, k);
    this.fitK = k;
    const slack = r.height - b.h * k;
    return slack > 120 && r.width < 640 ? { ...v, y: 56 - b.y * k } : v; // celular em pé: logo abaixo da trilha
  }

  flyTo(n: MapNode) {
    if (n.kind === "root") return this.fitAll();
    if (n.kind === "capability" && n.chip) {
      const lo = this.fitBox(n.box!, n.vertical ? 0.9 : 0.55), hi = this.fitBox(n.box!, 0.96), need = 8.5 / n.chip.font;
      return this.animateTo(need <= lo.k ? lo : this.at(n.box!, Math.min(hi.k, need)));
    }
    this.animateTo(this.fitBox(n.box!, n.kind === "capability" ? 0.35 : n.kind === "actor" ? 0.3 : 0.88));
  }

  /* foco e seleção */
  select(id: string, opts: { fly?: boolean; hlSys?: string | null } = {}) {
    const M = this.M; if (!M) return;
    const n = M.byId.get(id) || M.root;
    this.sel = n.id;
    this.hlSys = opts.hlSys ?? null;
    this.mark();
    if (opts.fly !== false) this.flyTo(n);
    this.ev.onSelect(n.id, this.hlSys);
  }

  mark() {
    const M = this.M; if (!M) return;
    const s = M.byId.get(this.sel) || M.root;
    this.vp.querySelectorAll(".sel,.rel").forEach((e) => e.classList.remove("sel", "rel"));
    this.svg.classList.toggle("focusing", s.kind !== "root" && s.kind !== "zone");
    if (s.kind !== "root") {
      s.el?.classList.add("sel");
      new Set([...subtree(s).map((x) => x.id), ...ancestors(s).map((x) => x.id)]).forEach((id) => M.byId.get(id)?.el?.classList.add("rel"));
    }
    this.paint();
  }

  goUp() {
    const M = this.M; if (!M) return;
    const n = M.byId.get(this.sel);
    if (n && n.parent) { let p = n.parent; while (p.kind === "zone" && p.parent) p = p.parent; this.select(p.id); }
    else this.fitAll();
  }

  /* interação */
  private pinchEnd = 0;
  private lastType = "mouse";
  private lastTap: { t: number; x: number; y: number } | null = null;
  private tapTimer = 0;

  /** toque simples: abre a ficha se for um sistema; senão só destaca a caixa (sem mover a vista) */
  private tap(hit: Element | null, fly: boolean) {
    if (!this.M) return;
    const g = hit?.closest("[data-id]") as SVGGElement | null;
    if (!g) return this.select("e2e", { fly: false });
    let n = this.M.byId.get(g.dataset.id!); if (!n) return;
    if (this.svg.dataset.lod === "overview") while (n.parent && n.kind !== "layer" && n.kind !== "zone" && !n.spine) n = n.parent;
    const chip = hit?.closest(".chip") as SVGGElement | null;
    if (chip?.dataset.tool && n._o) { this.select(n.id, { hlSys: chip.dataset.tool!, fly }); this.ev.onSystem?.(chip.dataset.tool!); return; }
    this.select(n.id, { fly });
  }

  private bind() {
    const svg = this.svg;
    const on = <K extends keyof SVGElementEventMap>(t: K, fn: (e: SVGElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      svg.addEventListener(t, fn as any, o); this.disposers.push(() => svg.removeEventListener(t, fn as any));
    };
    on("pointerdown", (e) => {
      svg.setPointerCapture(e.pointerId); this.ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      this.downAt = [e.clientX, e.clientY]; this.moved = 0; cancelAnimationFrame(this.anim);
      if (this.ptrs.size === 2) { const [a, b] = [...this.ptrs.values()]; this.pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; }
      svg.classList.add("drag");
    });
    on("pointermove", (e) => {
      if (!this.ptrs.has(e.pointerId)) return;
      const prev = this.ptrs.get(e.pointerId)!; this.ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.ptrs.size === 2 && this.pinch) {
        const [a, b] = [...this.ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = this.rect();
        this.zoomAt(d / this.pinch.d, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); this.pinch.d = d; this.moved = 99; return;
      }
      this.view.x += e.clientX - prev[0]; this.view.y += e.clientY - prev[1];
      this.moved = Math.max(this.moved, Math.hypot(e.clientX - this.downAt[0], e.clientY - this.downAt[1])); this.apply();
    });
    const up = (e: PointerEvent) => {
      if (!this.ptrs.has(e.pointerId)) return;
      const wasPinch = this.ptrs.size > 1 || this.pinch !== null;
      this.ptrs.delete(e.pointerId); if (this.ptrs.size < 2) this.pinch = null; svg.classList.remove("drag");
      if (wasPinch) { this.pinchEnd = performance.now(); return; }
      this.lastType = e.pointerType;
      // toque (celular/tablet): toque duplo = zoom no ponto; toque simples não voa para outra camada
      if (e.pointerType === "touch" && this.moved < 10 && this.ptrs.size === 0 && e.type === "pointerup" && this.M) {
        if (performance.now() - this.pinchEnd < 350) return; // dedo que sobrou da pinça
        const now = performance.now(), last = this.lastTap;
        if (last && now - last.t < 320 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 36) {
          clearTimeout(this.tapTimer); this.lastTap = null;
          const r = this.rect(), f = 2, k = Math.min(60, this.view.k * f), g = k / this.view.k, px = e.clientX - r.left, py = e.clientY - r.top;
          this.animateTo({ k, x: px - (px - this.view.x) * g, y: py - (py - this.view.y) * g });
          return;
        }
        this.lastTap = { t: now, x: e.clientX, y: e.clientY };
        const hit = document.elementFromPoint(e.clientX, e.clientY) as Element | null;
        clearTimeout(this.tapTimer);
        this.tapTimer = window.setTimeout(() => { this.lastTap = null; this.tap(hit, false); }, 320);
        return;
      }
      if (this.moved < 5 && this.ptrs.size === 0 && e.type === "pointerup" && this.M) {
        const hit = document.elementFromPoint(e.clientX, e.clientY) as Element | null, g = hit?.closest("[data-id]") as SVGGElement | null;
        if (!g) return this.select("e2e", { fly: false });
        let n = this.M.byId.get(g.dataset.id!)!;
        if (svg.dataset.lod === "overview") while (n.parent && n.kind !== "layer" && n.kind !== "zone" && !n.spine) n = n.parent;
        const chip = hit?.closest(".chip") as SVGGElement | null;
        if (chip?.dataset.tool && n._o) {
          this.select(n.id, { hlSys: chip.dataset.tool!, fly: n.id !== this.sel });
          this.ev.onSystem?.(chip.dataset.tool!);
          return;
        }
        this.select(n.id);
      }
    };
    on("pointerup", up); on("pointercancel", up);
    on("wheel", (e) => { e.preventDefault(); cancelAnimationFrame(this.anim); const r = this.rect(); this.zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    on("dblclick", (e) => { if (this.lastType === "touch") return; const r = this.rect(); cancelAnimationFrame(this.anim); this.zoomAt(2, e.clientX - r.left, e.clientY - r.top); });
  }
}
