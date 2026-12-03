/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Motor do mapa E2E (arquitetura como código).
 *
 * - `buildModel()` lê o YAML do modelo, valida, calcula o layout em grid e liga cada capacidade
 *   aos sistemas do cadastro pela chave `portal:` (título da categoria, sem diferenciar
 *   maiúsculas, acentos ou espaços repetidos).
 * - `MapEngine` desenha o SVG e cuida de zoom, pan, foco e camadas de leitura. O desenho é
 *   imperativo (innerHTML de um <g>) para manter 60 fps com centenas de caixas; o React só
 *   cuida dos painéis em volta.
 *
 * Níveis de detalhe:
 *   0 = visão camadas (macro camadas sólidas), 1 = visão componentes (capacidades),
 *   2 = visão sistemas dentro dos componentes. Em "auto" o nível segue o zoom.
 */

import jsyaml from "js-yaml";
import type { LandscapeData } from "../types";

export type Kind = "root" | "zone" | "layer" | "block" | "capability" | "actor";
export type Overlay = "struct" | "cover" | "obs" | "dom";
export type LevelMode = "auto" | 0 | 1 | 2;

export interface Sys { name: string; tags: string[]; tagIds: string[]; obsolete: boolean; toolId: string }
export interface Box { x: number; y: number; w: number; h: number }
export interface MapNode {
  id: string; name: string; kind: Kind; desc?: string; portal?: string | string[];
  at?: number[]; grid?: { cols?: number }; span?: number; rows?: number; spacer?: boolean;
  children?: MapNode[]; parent: MapNode | null; depth: number; box?: Box;
  systems: Sys[]; missingPortal: string[]; vertical?: boolean; spine?: boolean;
  chip?: { font: number; items: { x: number; y: number; w: number; h: number; label: string; s: Sys }[] } | null;
  stats: { caps: number; sys: number; gaps: number };
  el?: SVGGElement; _o?: boolean;
}
export interface Relation { from: string; to: string; label: string; both?: boolean; via?: number[][]; labelAt?: number[]; i: number }
export interface Model {
  title: string; root: MapNode; byId: Map<string, MapNode>; list: MapNode[]; caps: MapNode[]; rels: Relation[];
}

const HEAD: Record<string, number> = { root: 0, zone: 20, layer: 24, block: 14 };
const AV = ["#f59e0b", "#ec4899", "#6366f1", "#0ea5e9", "#10b981", "#8b5cf6", "#f43f5e", "#14b8a6"];
export const avatarColor = (n: string) => { let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return AV[h % AV.length]; };
export const normKey = (s: string) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export const isObsoleteTag = (name: string) => normKey(name).startsWith("obsolet");

export const subtree = (n: MapNode): MapNode[] => [n, ...(n.children || []).filter((c) => !c.spacer).flatMap(subtree)];
export const ancestors = (n: MapNode) => { const a: MapNode[] = []; let p = n.parent; while (p) { a.push(p); p = p.parent; } return a; };

/* --- Modelo ------------------------------------------------------------------------------ */

export function catalogFrom(data: LandscapeData) {
  const tagName = new Map(data.tags.map((t) => [t.id, t.name]));
  const byCat = new Map<string, Sys[]>();
  const titles = new Map<string, string>();
  for (const c of data.categories) {
    titles.set(c.id, normKey(c.title));
    if (!byCat.has(normKey(c.title))) byCat.set(normKey(c.title), []);
  }
  for (const t of data.tools) {
    const key = titles.get(t.categoryId);
    if (!key) continue;
    const tags = (t.tagIds || []).map((id) => tagName.get(id)).filter(Boolean) as string[];
    byCat.get(key)!.push({ name: t.name.trim(), tags, tagIds: t.tagIds || [], obsolete: tags.some(isObsoleteTag), toolId: t.id });
  }
  return byCat;
}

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

export function buildModel(text: string, data: LandscapeData): Model {
  const doc: any = jsyaml.load(text);
  if (!doc || !Array.isArray(doc.elements)) throw new Error('O modelo precisa de uma lista "elements".');
  const catalog = catalogFrom(data);
  const cv = doc.canvas || { width: 1600, height: 1120 };
  const byId = new Map<string, MapNode>(), list: MapNode[] = [], caps: MapNode[] = [];
  const root: MapNode = { id: "e2e", name: doc.title || "E2E", kind: "root", children: doc.elements, box: { x: 0, y: 0, w: cv.width, h: cv.height }, depth: 0, parent: null, systems: [], missingPortal: [], stats: { caps: 0, sys: 0, gaps: 0 } };
  byId.set("e2e", root);
  const walk = (n: MapNode, parent: MapNode, depth: number) => {
    n.parent = parent; n.depth = depth;
    if (n.spacer) return;
    if (!n.id) throw new Error("Há um elemento sem id" + (n.name ? ": " + n.name : "") + ".");
    n.id = String(n.id);
    if (!/^[a-z0-9-]+$/i.test(n.id)) throw new Error(`id inválido: "${n.id}" (use letras, números e hífen).`);
    if (byId.has(n.id)) throw new Error(`id duplicado: "${n.id}".`);
    if (!n.kind) n.kind = n.children ? "block" : "capability";
    n.name = String(n.name ?? n.id);
    n.systems = []; n.missingPortal = [];
    byId.set(n.id, n); list.push(n);
    (n.children || []).forEach((c) => walk(c, n, depth + 1));
    if (n.kind === "capability") {
      const seen = new Set<string>();
      ([] as string[]).concat((n.portal as any) || []).forEach((k) => {
        const found = catalog.get(normKey(k));
        if (!found) { n.missingPortal.push(k); return; }
        found.forEach((s) => { if (!seen.has(s.name)) { seen.add(s.name); n.systems.push(s); } });
      });
      caps.push(n);
    }
  };
  root.children!.forEach((c) => walk(c, root, 1));
  layout(root);
  const missing = list.find((n) => !n.box);
  if (missing) throw new Error(`"${missing.id}" ficou sem posição: dê um "at" ao elemento ou ao seu pai.`);
  caps.forEach((c) => { c.vertical = c.box!.h > c.box!.w * 3; c.spine = !!c.at; c.chip = chipLayout(c); });
  const rels: Relation[] = (doc.relations || []).map((r: any, i: number) => {
    if (!byId.has(r.from) || !byId.has(r.to)) throw new Error(`Relação ${i + 1}: "${byId.has(r.from) ? r.to : r.from}" não existe.`);
    return { ...r, i, label: r.label ? String(r.label) : "" };
  });
  [root, ...list].forEach((n) => {
    const cs = subtree(n).filter((x) => x.kind === "capability");
    const names = new Set(cs.flatMap((c) => c.systems.map((s) => s.name)));
    n.stats = { caps: cs.length, sys: names.size, gaps: cs.filter((c) => !c.systems.length).length };
  });
  return { title: root.name, root, byId, list, caps, rels };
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
    const head = HEAD[n.kind] ?? 0, pad = n.kind === "root" ? 0 : 6, gap = 5, b = n.box;
    const ix = b.x + pad, iy = b.y + (head || pad), iw = b.w - pad * 2, ih = b.h - (head || pad) - pad;
    const cw = (iw - gap * (cols - 1)) / cols, rh = (ih - gap * (rows - 1)) / rows;
    place.forEach(([ch, r, c, rs, cs]) => { ch.box = { x: ix + c * (cw + gap), y: iy + r * (rh + gap), w: cw * cs + gap * (cs - 1), h: rh * rs + gap * (rs - 1) }; });
  }
  kids.forEach(layout);
}

function chipLayout(n: MapNode) {
  const S = n.systems; if (!S.length) return null;
  const b = n.box!, v = n.vertical;
  const ix = b.x + (v ? 16 : 3), iy = b.y + (v ? 4 : 10), iw = b.w - (v ? 20 : 6), ih = b.h - (v ? 8 : 13);
  const maxLen = Math.min(15, Math.max(...S.map((s) => s.name.length)));
  let best: { c: number; r: number; cw: number; chH: number; f: number } | null = null;
  for (let c = 1; c <= S.length; c++) {
    const r = Math.ceil(S.length / c), cw = (iw - (c - 1) * 1.6) / c, chH = Math.min(9, (ih - (r - 1) * 1.6) / r);
    if (cw < 6 || chH < 2.5) continue;
    const f = Math.min(chH * 0.56, (cw - chH) / (maxLen * 0.6), 5.2);
    if (!best || f > best.f) best = { c, r, cw, chH, f };
  }
  if (!best) return null;
  const B = best;
  return {
    font: B.f,
    items: S.map((s, i) => {
      const col = i % B.c, row = Math.floor(i / B.c);
      return { x: ix + col * (B.cw + 1.6), y: iy + row * (B.chH + 1.6), w: B.cw, h: B.chH, label: fit(s.name, B.cw - B.chH - 3, B.f, 0.6), s };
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
const TYPE = { ov: 21, ovMin: 10, sub: 11, layer: 11, block: 7, capMax: 10, capMin: 5, rel: 7 };
let capFs = new Map<string, number>();
const capLabelBox = (b: Box) => ({ w: b.w - 10, h: b.h - 6 });
function computeTypography(M: Model) {
  capFs = new Map();
  const groups = new Map<string, MapNode[]>();
  M.list.forEach((n) => {
    if (n.kind !== "capability" || n.vertical || !n.parent) return;
    const k = n.parent.id; (groups.get(k) || groups.set(k, []).get(k)!).push(n);
  });
  groups.forEach((caps, k) => {
    // tamanho comum: o maior que cabe em pelo menos 80% das caixas do grupo
    const fits = caps.map((c) => { const lb = capLabelBox(c.box!); return wrap(c.name, lb.w, lb.h, TYPE.capMax, TYPE.capMin, 0.6).fs; }).sort((a, b) => a - b);
    capFs.set(k, fits[Math.floor((fits.length - 1) * 0.2)]);
  });
}

function textLines(lines: string[], cx: number, cy: number, fs: number, cls = "") {
  const y0 = cy - (lines.length - 1) * fs * 1.15 / 2 + fs * 0.35;
  return `<text class="${cls}" x="${cx}" y="${y0}" font-size="${fs}" text-anchor="middle">${lines.map((l, i) => `<tspan x="${cx}" dy="${i ? fs * 1.15 : 0}">${esc(l)}</tspan>`).join("")}</text>`;
}
function badge(x: number, y: number, txt: string | number, fs: number) {
  const w = String(txt).length * fs * 0.62 + fs * 1.4, h = fs * 1.7;
  return `<g class="lb"><rect x="${x - w}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}"/><text x="${x - w / 2}" y="${y + fs * 0.36}" font-size="${fs}" text-anchor="middle">${esc(txt)}</text></g>`;
}
function overviewBlock(n: MapNode, title: string, sub: string, rot = false) {
  const b = n.box!;
  if (rot) {
    const t = wrap(title, b.h - 24, b.w - 10, 13, 7, 0.6), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    return `<g class="ov" transform="rotate(-90 ${cx} ${cy})">${textLines(t.lines, cx, cy, t.fs, "ot")}</g>`;
  }
  const ov = wrap(title, b.w - 24, b.h - TYPE.sub * 3, TYPE.ov, TYPE.ovMin, 0.58);
  const sfs = Math.min(TYPE.sub, Math.max(7, ov.fs * 0.55));
  const showSub = !!sub && sub.length * sfs * 0.55 < b.w - 16 && b.h > ov.lines.length * ov.fs * 1.15 + sfs * 2.6;
  const total = ov.lines.length * ov.fs * 1.15 + (showSub ? sfs * 1.9 : 0);
  const top = b.y + b.h / 2 - total / 2;
  const cy = top + ov.lines.length * ov.fs * 1.15 / 2;
  const subEl = showSub ? `<text class="os" x="${b.x + b.w / 2}" y="${top + ov.lines.length * ov.fs * 1.15 + sfs * 1.2}" font-size="${sfs}" text-anchor="middle">${esc(sub)}</text>` : "";
  return `<g class="ov">${textLines(ov.lines, b.x + b.w / 2, cy, ov.fs, "ot")}${subEl}</g>`;
}

/** Dica nativa (<title>) ao passar o mouse: nome, descrição e situação no cadastro. */
function tip(n: MapNode) {
  const lines = [n.name];
  if (n.desc) lines.push(n.desc);
  if (n.kind === "capability") lines.push(n.systems.length ? `${n.systems.length} sistema(s): ${n.systems.map((s) => s.name).join(", ")}`
    : n.missingPortal.length ? `Categoria "${n.missingPortal.join(", ")}" não existe no cadastro` : "Lacuna: nenhum sistema cadastrado");
  else if (n.kind !== "actor" && n.stats) lines.push(`${n.stats.caps} componentes · ${n.stats.sys} sistemas · ${n.stats.gaps} lacunas`);
  return `<title>${esc(lines.join("\n"))}</title>`;
}

function drawNode(n: MapNode) {
  const b = n.box!, rx = n.kind === "capability" || n.kind === "actor" ? 3 : n.kind === "block" ? 4 : 8;
  const base = `<rect class="b" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${rx}"/>`;
  if (n.kind === "zone") {
    const top = n.parent!.kind === "root" && !!n.children && !n.children.some((c) => c.at);
    return `<g class="n zone${top ? " top" : ""}" data-id="${esc(n.id)}">${tip(n)}${base}<text class="zt" x="${b.x + 10}" y="${b.y + 14}" font-size="7.5">${esc(n.name.toUpperCase())}</text>${top ? overviewBlock(n, n.name, `${n.children!.length} domínios`) : ""}</g>`;
  }
  if (n.kind === "layer") {
    const t = fit(n.name, b.w - 44, TYPE.layer, 0.58);
    return `<g class="n layer" data-id="${esc(n.id)}">${tip(n)}${base}<text class="lt" x="${b.x + 9}" y="${b.y + 16}" font-size="${TYPE.layer}">${esc(t)}</text>${badge(b.x + b.w - 8, b.y + 12.5, n.stats.caps, 6.5)}${overviewBlock(n, n.name, `${n.stats.caps} componentes · ${n.stats.sys} sistemas`)}</g>`;
  }
  if (n.kind === "block") return `<g class="n block" data-id="${esc(n.id)}">${tip(n)}${base}<text class="bt" x="${b.x + 5}" y="${b.y + 10.5}" font-size="${TYPE.block}">${esc(fit(n.name.toUpperCase(), b.w - 10, TYPE.block, 0.68))}</text></g>`;
  const up = n.name.toUpperCase();
  let lbl: string, tl: string;
  if (n.vertical) {
    const t = wrap(n.name, b.h - 16, b.w - 8, 12, 5, 0.6), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    lbl = `<g class="vl"><g class="lbl" transform="rotate(-90 ${cx} ${cy})">${textLines(t.lines, cx, cy, t.fs)}</g></g>`;
    const lx = b.x + 9, ly = b.y + b.h / 2;
    tl = `<text class="tl" transform="rotate(-90 ${lx} ${ly})" x="${lx}" y="${ly + 2}" font-size="6" text-anchor="middle">${esc(fit(up, b.h - 12, 6))}</text>`;
  } else {
    const lb = capLabelBox(b), g = capFs.get(n.parent!.id) ?? 7;
    const t = wrap(n.name, lb.w, lb.h, g, Math.min(g, TYPE.capMin), 0.6);
    lbl = textLines(t.lines, b.x + b.w / 2, b.y + b.h / 2, t.fs, "lbl");
    tl = `<text class="tl" x="${b.x + 3.5}" y="${b.y + 7.4}" font-size="5.2">${esc(fit(n.name, b.w - 7, 5.2, 0.62))}</text>`;
  }
  const chips = n.chip ? `<g class="chips">${n.chip.items.map((c) => {
    const sq = c.h - 1.6, f = n.chip!.font;
    return `<g class="chip" data-sys="${esc(c.s.name)}"><rect class="cb" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="${Math.min(1.8, c.h / 3)}"/><rect x="${c.x + 0.8}" y="${c.y + 0.8}" width="${sq}" height="${sq}" rx="${sq / 4}" fill="${avatarColor(c.s.name)}"/><text class="avt" x="${c.x + 0.8 + sq / 2}" y="${c.y + c.h / 2 + f * 0.34}" font-size="${f * 0.9}" text-anchor="middle">${esc(c.s.name[0]?.toUpperCase())}</text><text x="${c.x + c.h + 1.2}" y="${c.y + c.h / 2 + f * 0.36}" font-size="${f}">${esc(c.label)}</text></g>`;
  }).join("")}</g>` : "";
  const nS = n.systems.length;
  const empTxt = !nS ? (b.w > 60 ? "Nenhum sistema cadastrado" : "Sem sistemas") : b.w > 70 ? `${nS} sistemas · aproxime para ver` : `${nS} sistemas`;
  const emp = !n.vertical && n.kind !== "actor" && !n.spine
    ? `<text class="emp" x="${b.x + b.w / 2}" y="${b.y + b.h / 2 + 3}" font-size="4.6" text-anchor="middle">${empTxt}</text>` : "";
  const cls = `n cap${n.kind === "actor" ? " actor" : ""}${n.vertical ? " vert" : ""}${n.spine ? " spine" : ""}`;
  return `<g class="${cls}${n.systems.length ? "" : " none"}" data-id="${esc(n.id)}">${tip(n)}${base}${lbl}${tl}${chips}${emp}${n.spine ? overviewBlock(n, n.name, "", true) : ""}</g>`;
}

function side(b: Box, p: number[]) {
  const cx = Math.min(Math.max(p[0], b.x), b.x + b.w), cy = Math.min(Math.max(p[1], b.y), b.y + b.h);
  if (p[0] < b.x) return [b.x, cy]; if (p[0] > b.x + b.w) return [b.x + b.w, cy];
  if (p[1] < b.y) return [cx, b.y]; return [cx, b.y + b.h];
}
function route(M: Model, r: Relation): number[][] {
  const a = M.byId.get(r.from)!.box!, b = M.byId.get(r.to)!.box!;
  if (r.via && r.via.length) return [side(a, r.via[0]), ...r.via, side(b, r.via[r.via.length - 1])];
  const ox = [Math.max(a.x, b.x), Math.min(a.x + a.w, b.x + b.w)], oy = [Math.max(a.y, b.y), Math.min(a.y + a.h, b.y + b.h)];
  if (ox[0] < ox[1]) { const x = (ox[0] + ox[1]) / 2; return b.y >= a.y + a.h ? [[x, a.y + a.h], [x, b.y]] : [[x, a.y], [x, b.y + b.h]]; }
  if (oy[0] < oy[1]) { const y = (oy[0] + oy[1]) / 2; return b.x >= a.x + a.w ? [[a.x + a.w, y], [b.x, y]] : [[a.x, y], [b.x + b.w, y]]; }
  const sx = a.x + a.w / 2, sy = b.y > a.y ? a.y + a.h : a.y, ex = b.x > sx ? b.x : b.x + b.w, ey = b.y + b.h / 2;
  return [[sx, sy], [sx, ey], [ex, ey]];
}
function pillLabel(txt: string, x: number, y: number, fs: number, anchor: "start" | "middle", rot = false) {
  const w = txt.length * fs * 0.6 + fs * 1.6, h = fs * 1.8;
  const x0 = anchor === "middle" ? x - w / 2 : x, tx = x0 + w / 2;
  return `<g class="rl"${rot ? ` transform="rotate(-90 ${x} ${y})"` : ""}><rect x="${x0}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}"/><text x="${tx}" y="${y + fs * 0.36}" font-size="${fs}" text-anchor="middle">${esc(txt)}</text></g>`;
}
function drawRel(M: Model, r: Relation) {
  const pts = route(M, r), d = "M" + pts.map((p) => p.join(" ")).join("L");
  let lab = "";
  if (r.label) {
    const fs = TYPE.rel, tw = r.label.length * fs * 0.6 + fs * 1.6;
    if (r.labelAt) lab = pillLabel(r.label, r.labelAt[0], r.labelAt[1] - 2, fs, "start");
    else {
      let best = 0, L = 0;
      for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); if (l > L) { L = l; best = i; } }
      const p = pts[best], q = pts[best + 1], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      if (p[0] === q[0]) lab = pillLabel(r.label, mx + 5, my, fs, "start");
      else if (L >= tw + 10) lab = pillLabel(r.label, mx, my - 7, fs, "middle");
      else lab = pillLabel(r.label, mx, my - 6 - tw / 2, fs, "middle", true);
    }
  }
  // relação interna a uma mesma camada: some na visão geral (nível 0), onde a camada é um cartão só
  const topOf = (id: string) => { let n = M.byId.get(id)!; while (n.parent && n.parent.kind !== "root" && !(n.parent.kind === "zone" && n.parent.parent?.kind === "root" && n.kind === "layer")) n = n.parent; return n.id; };
  const inner = topOf(r.from) === topOf(r.to) && M.byId.get(r.from)!.kind !== "layer" && M.byId.get(r.to)!.kind !== "layer";
  return `<g class="r${inner ? " inner" : ""}" data-rel="${r.i}"><path d="${d}" marker-end="url(#e2e-ah)"${r.both ? ' marker-start="url(#e2e-ah)"' : ""}/>${lab}</g>`;
}

/* --- Controlador ------------------------------------------------------------------------- */

export interface EngineEvents {
  onSelect: (id: string, hlSys: string | null) => void;
  onView: (info: { level: 0 | 1 | 2; zoom: number }) => void;
}

const OVC = ["k1", "k2", "k3", "k4", "gap", "o0", "o1", "o2", "on", "dn", "dy"];

export class MapEngine {
  M: Model | null = null;
  view = { x: 0, y: 0, k: 1 };
  sel = "e2e";
  hlSys: string | null = null;
  overlay: Overlay = "struct";
  domTag: string | null = null;
  level: LevelMode = "auto";
  private relEls: SVGGElement[] = [];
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
    this.ro = new ResizeObserver(() => this.M && this.apply());
    this.ro.observe(stage);
  }

  dispose() { cancelAnimationFrame(this.anim); this.ro.disconnect(); this.disposers.forEach((d) => d()); }

  setModel(M: Model, keepView = false) {
    this.M = M;
    computeTypography(M);
    this.vp.innerHTML = M.list.map(drawNode).join("") + M.rels.map((r) => drawRel(M, r)).join("");
    this.vp.querySelectorAll<SVGGElement>("[data-id]").forEach((el) => { const n = M.byId.get(el.dataset.id!); if (n) n.el = el; });
    this.relEls = Array.from(this.vp.querySelectorAll<SVGGElement>(".r"));
    if (!M.byId.has(this.sel)) this.sel = "e2e";
    if (!keepView) this.view = this.fitBox(M.root.box!, 0.97);
    this.paint(); this.apply(true); this.mark();
  }

  /* camadas de leitura */
  setOverlay(o: Overlay, domTag: string | null = this.domTag) { this.overlay = o; this.domTag = domTag; this.paint(); }
  setLevel(l: LevelMode) {
    this.level = l;
    this.apply(true);
    if (l !== "auto" && this.M && this.sel === "e2e") this.animateTo(this.fitBox(this.M.root.box!, 0.97));
  }

  paint() {
    const M = this.M; if (!M) return;
    for (const c of M.caps) {
      const el = c.el!, n = c.systems.length;
      el.classList.remove(...OVC);
      if (this.overlay === "cover") el.classList.add(!n ? "gap" : n === 1 ? "k1" : n <= 3 ? "k2" : n <= 6 ? "k3" : "k4");
      else if (this.overlay === "obs") { if (!n) el.classList.add("on"); else { const t = c.systems.filter((s) => s.obsolete).length / n; el.classList.add(t === 0 ? "o0" : t < 1 ? "o1" : "o2"); } }
      else if (this.overlay === "dom" && this.domTag) el.classList.add(c.systems.some((s) => s.tagIds.includes(this.domTag!)) ? "dy" : "dn");
      el.querySelectorAll<SVGGElement>(".chip").forEach((ch) => {
        const s = c.systems.find((x) => x.name === ch.dataset.sys);
        ch.classList.toggle("obs", this.overlay === "obs" && !!s?.obsolete);
        ch.classList.toggle("dim", this.overlay === "dom" && !!this.domTag && !s?.tagIds.includes(this.domTag));
        ch.classList.toggle("hl", ch.dataset.sys === this.hlSys && c.id === this.sel);
      });
    }
  }

  private lodFor(k: number): 0 | 1 | 2 {
    if (this.level !== "auto") return this.level;
    return 7 * k < 5.4 ? 0 : 1;
  }

  apply(force = false) {
    const M = this.M; if (!M) return;
    const { x, y, k } = this.view;
    this.vp.setAttribute("transform", `translate(${x} ${y}) scale(${k})`);
    const base = this.lodFor(k), lod = base === 0 ? "overview" : "detail";
    if (this.svg.dataset.lod !== lod) this.svg.dataset.lod = lod;
    let open = 0;
    for (const c of M.caps) {
      const o = !!(c.chip && (this.level === 2 || (this.level === "auto" && lod === "detail" && c.chip.font * k >= 7)));
      if (force || c._o !== o) { c._o = o; c.el!.classList.toggle("open", o); }
      if (o) open++;
    }
    const ms = Math.max(2.5, 8 / k);
    this.svg.querySelectorAll("marker").forEach((m) => { m.setAttribute("markerWidth", String(ms)); m.setAttribute("markerHeight", String(ms)); });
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
  fitAll() { if (this.M) this.animateTo(this.fitBox(this.M.root.box!, 0.97)); }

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
    const setM = (g: SVGGElement, on: boolean) => {
      const p = g.querySelector("path")!;
      p.setAttribute("marker-end", on ? "url(#e2e-ahp)" : "url(#e2e-ah)");
      if (p.hasAttribute("marker-start")) p.setAttribute("marker-start", on ? "url(#e2e-ahp)" : "url(#e2e-ah)");
    };
    if (s.kind !== "root") {
      s.el?.classList.add("sel");
      const scope = new Set([...subtree(s).map((x) => x.id), ...ancestors(s).map((x) => x.id)]);
      scope.forEach((id) => M.byId.get(id)?.el?.classList.add("rel"));
      M.rels.forEach((r, i) => {
        if (scope.has(r.from) || scope.has(r.to)) {
          this.relEls[i].classList.add("rel");
          [r.from, r.to].forEach((id) => { const o = M.byId.get(id)!; [o, ...ancestors(o)].forEach((x) => x.el?.classList.add("rel")); });
        }
      });
      this.relEls.forEach((g) => setM(g, g.classList.contains("rel")));
    } else this.relEls.forEach((g) => setM(g, false));
    this.paint();
  }

  goUp() {
    const M = this.M; if (!M) return;
    const n = M.byId.get(this.sel);
    if (n && n.parent) { let p = n.parent; while (p.kind === "zone" && p.parent) p = p.parent; this.select(p.id); }
    else this.fitAll();
  }

  /* interação */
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
      this.ptrs.delete(e.pointerId); if (this.ptrs.size < 2) this.pinch = null; svg.classList.remove("drag");
      if (this.moved < 5 && this.ptrs.size === 0 && e.type === "pointerup" && this.M) {
        const hit = document.elementFromPoint(e.clientX, e.clientY) as Element | null, g = hit?.closest("[data-id]") as SVGGElement | null;
        if (!g) return this.select("e2e", { fly: false });
        let n = this.M.byId.get(g.dataset.id!)!;
        if (svg.dataset.lod === "overview") while (n.parent && n.kind !== "layer" && n.kind !== "zone" && !n.spine) n = n.parent;
        const chip = hit?.closest(".chip") as SVGGElement | null;
        if (chip && n.kind === "capability" && n._o) return this.select(n.id, { hlSys: chip.dataset.sys!, fly: n.id !== this.sel });
        this.select(n.id);
      }
    };
    on("pointerup", up); on("pointercancel", up);
    on("wheel", (e) => { e.preventDefault(); cancelAnimationFrame(this.anim); const r = this.rect(); this.zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    on("dblclick", (e) => { const r = this.rect(); cancelAnimationFrame(this.anim); this.zoomAt(2, e.clientX - r.left, e.clientY - r.top); });
  }
}
