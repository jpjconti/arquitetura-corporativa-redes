/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Exportar e importar o desenho (RF-175): draw.io (.drawio), SVG, PNG e JSON.
 *
 * - draw.io: cada caixa vira uma célula (contêineres com `container=1`, posições relativas ao pai),
 *   sistemas viram células dentro do módulo e conexões viram arestas. Os dados do portal vão em
 *   atributos `acd*` de um `UserObject`, então um arquivo exportado e reimportado volta igual
 *   (ligações com camadas e componentes do cadastro inclusive). Arquivos feitos no próprio draw.io
 *   são lidos por inferência: contêiner na raiz = camada (tracejado = moldura), contêiner aninhado =
 *   bloco, caixa dentro de contêiner = módulo, texto, elipse, linha/seta e conexões.
 * - SVG/PNG: o desenho como está na tela, no nível escolhido, com a folha de estilo embutida.
 */
import type { MapElement, MapElementKind, MapStyle } from "../types";
import { FREE, renderStatic, type Box, type MapNode, type Model } from "./engine";
import mapCss from "./e2emap.css?raw";

const xmlEsc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]!));
const r1 = (v: number) => Math.round(v * 10) / 10;

/* --- draw.io: exportar ---------------------------------------------------------------------- */

const BASE: Record<string, string> = {
  zone: "rounded=1;arcSize=3;dashed=1;fillColor=none;strokeColor=#9aa9bf;fontColor=#64748b;verticalAlign=top;align=left;spacingLeft=8;fontStyle=1;fontSize=10;container=1;collapsible=0;",
  layer: "rounded=1;arcSize=3;fillColor=#ffffff;strokeColor=#9fb2cc;fontColor=#0f2547;verticalAlign=top;align=left;spacingLeft=8;fontStyle=1;fontSize=12;container=1;collapsible=0;",
  block: "rounded=1;arcSize=4;fillColor=#f3f6fb;strokeColor=none;fontColor=#5b6b82;verticalAlign=top;align=left;spacingLeft=5;fontStyle=1;fontSize=8;container=1;collapsible=0;",
  box: "rounded=1;arcSize=6;fillColor=#edf3fe;strokeColor=#a9c0e6;fontColor=#13325f;whiteSpace=wrap;fontStyle=1;fontSize=10;",
  actor: "rounded=1;arcSize=6;dashed=1;fillColor=#ffffff;strokeColor=#9aa9bf;fontColor=#1e293b;whiteSpace=wrap;fontSize=10;",
  system: "rounded=1;arcSize=20;fillColor=#ffffff;strokeColor=#d3dcea;fontColor=#1e293b;align=left;spacingLeft=4;fontSize=7;whiteSpace=nowrap;",
};

function nodeStyle(n: MapNode, kind: string): string {
  let st = BASE[kind] || BASE.box;
  if ((kind === "box" || kind === "actor") && n.systems.length) st += "verticalAlign=top;align=left;spacingLeft=4;container=1;collapsible=0;";
  if (n.spine) st += "horizontal=0;";
  if (n.bar) st += "horizontal=0;verticalAlign=middle;";
  return withColors(st, n.style);
}
function withColors(st: string, s?: MapStyle) {
  if (!s) return st;
  const set = (k: string, v?: string | number | boolean) => { if (v === undefined || v === "" || v === false) return; st = st.replace(new RegExp(`(^|;)${k}=[^;]*;`), "$1") + `${k}=${v === true ? 1 : v};`; };
  set("fillColor", s.fill); set("strokeColor", s.stroke); set("fontColor", s.color); set("fontSize", s.size);
  if (s.dashed) set("dashed", 1);
  return st;
}

const kindOf = (n: MapNode): MapElementKind => (n.kind === "capability" ? "box" : n.kind === "root" ? "zone" : n.kind) as MapElementKind;

export function toDrawio(M: Model, els: MapElement[], title: string): string {
  const cells: string[] = [];
  const parentOf = (n: MapNode) => (n.parent && n.parent.kind !== "root" && n.parent.box ? n.parent : null);
  const obj = (id: string, label: string, attrs: Record<string, string | undefined>, cell: string) => {
    const a = Object.entries(attrs).filter(([, v]) => v).map(([k, v]) => ` ${k}="${xmlEsc(v)}"`).join("");
    return `<UserObject id="${xmlEsc(id)}" label="${xmlEsc(label)}"${a}>${cell}</UserObject>`;
  };
  const geo = (b: Box, p: Box | null) => `<mxGeometry x="${r1(b.x - (p?.x ?? 0))}" y="${r1(b.y - (p?.y ?? 0))}" width="${r1(b.w)}" height="${r1(b.h)}" as="geometry"/>`;

  for (const n of M.list) {
    if (!n.box) continue;
    const p = parentOf(n), kind = kindOf(n), el = els.find((e) => e.id === n.id);
    cells.push(obj(n.id, n.name, {
      acdKind: el?.kind || kind, acdCats: n.categoryIds?.join(",") || (kind === "box" && n.categoryId ? n.categoryId : undefined),
      acdGroup: el?.groupId || (kind === "layer" ? n.groupId : undefined), tooltip: n.desc,
      acdStyle: el?.style ? JSON.stringify(el.style) : undefined,
    }, `<mxCell style="${xmlEsc(nodeStyle(n, kind))}" vertex="1" parent="${xmlEsc(p ? p.id : "1")}">${geo(n.box, p?.box ?? null)}</mxCell>`));
    // sistemas do módulo (nível 2): uma célula por sistema, dentro da caixa
    if ((kind === "box" || kind === "actor") && n.systems.length) {
      const items = n.chip && !n.chip.items.some((c) => c.more) ? n.chip.items : n.systems.map((s, i) => ({ x: n.box!.x + 4, y: n.box!.y + 14 + i * 13, w: Math.max(20, n.box!.w - 8), h: 11, label: s.name, s }));
      items.forEach((c, i) => cells.push(obj(`${n.id}__sys${i}`, c.s.name, { acdKind: "system", acdTool: c.s.toolId },
        `<mxCell style="${xmlEsc(BASE.system)}" vertex="1" parent="${xmlEsc(n.id)}">${geo(c, n.box!)}</mxCell>`)));
    }
  }
  for (const e of els.filter((x) => FREE.has(x.kind))) {
    const st = e.style || {}, attrs = { acdKind: e.kind, acdStyle: e.style ? JSON.stringify(e.style) : undefined };
    if (e.kind === "link") {
      if (!e.sourceId || !e.targetId || !M.byId.has(e.sourceId) && !els.some((x) => x.id === e.sourceId)) continue;
      const s = `${st.route === "orth" ? "edgeStyle=orthogonalEdgeStyle;" : ""}rounded=1;html=1;strokeColor=${st.stroke || "#5f7186"};endArrow=${st.arrow === "none" ? "none" : "block"};startArrow=${st.arrow === "both" ? "block" : "none"};${st.dashed ? "dashed=1;" : ""}fontSize=8;`;
      cells.push(obj(e.id, e.name, attrs, `<mxCell style="${xmlEsc(s)}" edge="1" parent="1" source="${xmlEsc(e.sourceId)}" target="${xmlEsc(e.targetId)}"><mxGeometry relative="1" as="geometry"/></mxCell>`));
      continue;
    }
    if (!e.at) continue;
    const b = { x: e.at[0], y: e.at[1], w: e.at[2], h: e.at[3] };
    if (st.points) {
      const [x1, y1, x2, y2] = st.points;
      const s = `endArrow=${st.shape === "arrow" ? "block" : "none"};html=1;strokeColor=${st.stroke || "#8a9bb0"};${st.dashed ? "dashed=1;" : ""}`;
      cells.push(obj(e.id, e.name, attrs, `<mxCell style="${xmlEsc(s)}" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="${x1}" y="${y1}" as="sourcePoint"/><mxPoint x="${x2}" y="${y2}" as="targetPoint"/></mxGeometry></mxCell>`));
      continue;
    }
    const s = e.kind === "text"
      ? `text;html=1;strokeColor=none;fillColor=none;align=${st.align === "center" ? "center" : "left"};verticalAlign=top;whiteSpace=wrap;fontSize=${st.size || 10};fontColor=${st.color || "#1f2d3d"};${st.bold ? "fontStyle=1;" : ""}`
      : withColors(`${st.shape === "ellipse" ? "ellipse;" : "rounded=1;arcSize=6;"}whiteSpace=wrap;html=1;fillColor=none;strokeColor=#8a9bb0;`, st);
    cells.push(obj(e.id, e.name, attrs, `<mxCell style="${xmlEsc(s)}" vertex="1" parent="1">${geo(b, null)}</mxCell>`));
  }
  const b = M.root.box!;
  return `<mxfile host="Arquitetura Corporativa" type="device"><diagram id="acd" name="${xmlEsc(title)}"><mxGraphModel dx="0" dy="0" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="${Math.ceil(b.w)}" pageHeight="${Math.ceil(b.h)}" math="0" shadow="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join("")}</root></mxGraphModel></diagram></mxfile>`;
}

/* --- draw.io: importar ---------------------------------------------------------------------- */

interface Cell {
  id: string; label: string; style: Record<string, string>; vertex: boolean; edge: boolean; parent: string;
  source?: string; target?: string; g?: { x: number; y: number; w: number; h: number; sp?: [number, number]; tp?: [number, number] };
  attrs: Record<string, string>;
}

async function inflate(b64: string): Promise<string> {
  const bin = Uint8Array.from(atob(b64.trim()), (c) => c.charCodeAt(0));
  const stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const txt = await new Response(stream).text();
  try { return decodeURIComponent(txt); } catch { return txt; }
}

const parseStyle = (s: string) => Object.fromEntries((s || "").split(";").filter(Boolean).map((kv) => {
  const i = kv.indexOf("="); return i < 0 ? [kv, "1"] : [kv.slice(0, i), kv.slice(i + 1)];
}));
const plain = (html: string) => {
  if (!/[<&]/.test(html)) return html.trim();
  const d = new DOMParser().parseFromString(`<body>${html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(div|p)>/gi, "\n")}</body>`, "text/html");
  return (d.body.textContent || "").replace(/\n{2,}/g, "\n").trim();
};

async function graphModel(text: string): Promise<Element> {
  const doc = new DOMParser().parseFromString(text, "text/xml");
  if (doc.querySelector("parsererror")) throw new Error("Arquivo inválido: não é um XML do draw.io.");
  const direct = doc.getElementsByTagName("mxGraphModel")[0];
  if (direct) return direct;
  const diagram = doc.getElementsByTagName("diagram")[0];
  if (!diagram?.textContent?.trim()) throw new Error("Nenhum diagrama encontrado no arquivo.");
  const inner = new DOMParser().parseFromString(await inflate(diagram.textContent), "text/xml");
  const gm = inner.getElementsByTagName("mxGraphModel")[0];
  if (!gm) throw new Error("Não foi possível ler o diagrama compactado.");
  return gm;
}

function readCells(gm: Element): Cell[] {
  const root = gm.getElementsByTagName("root")[0];
  if (!root) return [];
  const out: Cell[] = [];
  for (const node of Array.from(root.children)) {
    const wrap = node.tagName === "mxCell" ? null : node;
    const cell = wrap ? wrap.getElementsByTagName("mxCell")[0] : node;
    if (!cell) continue;
    const id = (wrap || cell).getAttribute("id") || "";
    const attrs: Record<string, string> = {};
    if (wrap) for (const a of Array.from(wrap.attributes)) attrs[a.name] = a.value;
    const geoEl = cell.getElementsByTagName("mxGeometry")[0];
    let g: Cell["g"];
    if (geoEl) {
      const num = (k: string) => Number(geoEl.getAttribute(k) || 0);
      g = { x: num("x"), y: num("y"), w: num("width"), h: num("height") };
      for (const pt of Array.from(geoEl.getElementsByTagName("mxPoint"))) {
        const v: [number, number] = [Number(pt.getAttribute("x") || 0), Number(pt.getAttribute("y") || 0)];
        if (pt.getAttribute("as") === "sourcePoint") g.sp = v; else if (pt.getAttribute("as") === "targetPoint") g.tp = v;
      }
    }
    out.push({
      id, label: plain(attrs.label ?? cell.getAttribute("value") ?? ""), style: parseStyle(cell.getAttribute("style") || ""),
      vertex: cell.getAttribute("vertex") === "1", edge: cell.getAttribute("edge") === "1", parent: cell.getAttribute("parent") || "",
      source: cell.getAttribute("source") || undefined, target: cell.getAttribute("target") || undefined, g, attrs,
    });
  }
  return out;
}

const KINDS = new Set<MapElementKind>(["zone", "layer", "block", "box", "actor", "text", "shape", "link"]);

/** Lê um arquivo .drawio/.xml e devolve os elementos do desenho (posições absolutas). */
export async function fromDrawio(text: string, taken: Set<string>, newId: (p: string) => string): Promise<{ els: MapElement[]; skipped: number }> {
  const cells = readCells(await graphModel(text));
  const byId = new Map(cells.map((c) => [c.id, c]));
  const layerRoots = new Set(cells.filter((c) => !c.vertex && !c.edge).map((c) => c.id)); // células "0"/"1" e camadas do draw.io
  const isSys = (c: Cell) => c.attrs.acdKind === "system";
  const kids = new Map<string, Cell[]>();
  cells.forEach((c) => { if (c.vertex && !isSys(c)) (kids.get(c.parent) || kids.set(c.parent, []).get(c.parent)!).push(c); });
  const abs = (c: Cell): [number, number] => {
    const p = byId.get(c.parent); const [px, py] = p && p.vertex ? abs(p) : [0, 0];
    return [px + (c.g?.x || 0), py + (c.g?.y || 0)];
  };
  const depth = (c: Cell): number => { const p = byId.get(c.parent); return p && p.vertex ? 1 + depth(p) : 0; };
  const ids = new Map<string, string>();
  cells.forEach((c) => {
    if (layerRoots.has(c.id) || isSys(c)) return;
    const want = (c.id || "").slice(0, 64);
    ids.set(c.id, want && !taken.has(want) ? want : newId(c.edge ? "conexao" : "el"));
    taken.add(ids.get(c.id)!);
  });
  let skipped = 0;
  const els: MapElement[] = [];
  for (const c of cells) {
    if (layerRoots.has(c.id) || isSys(c)) continue;
    const s = c.style, id = ids.get(c.id)!;
    let saved: MapStyle | undefined;
    try { saved = c.attrs.acdStyle ? JSON.parse(c.attrs.acdStyle) : undefined; } catch { saved = undefined; }
    const color = (k: string) => (s[k] && s[k] !== "none" && s[k] !== "default" ? s[k] : undefined);
    const style: MapStyle = saved ?? Object.fromEntries(Object.entries({
      fill: color("fillColor"), stroke: color("strokeColor"), color: color("fontColor"), dashed: s.dashed === "1" || undefined,
    }).filter(([, v]) => v !== undefined));
    if (c.edge) {
      const st: MapStyle = saved ?? { ...(color("strokeColor") ? { stroke: color("strokeColor") } : {}), ...(s.dashed === "1" ? { dashed: true } : {}) };
      if (!saved && s.edgeStyle === "orthogonalEdgeStyle") st.route = "orth";
      if (!saved && s.startArrow && s.startArrow !== "none") st.arrow = "both"; else if (!saved && s.endArrow === "none") st.arrow = "none";
      if (c.source && c.target && ids.has(c.source) && ids.has(c.target)) {
        els.push({ id, kind: "link", name: c.label, sourceId: ids.get(c.source), targetId: ids.get(c.target), ...(Object.keys(st).length ? { style: st } : {}) });
      } else if (c.g?.sp && c.g?.tp) {
        const pts: [number, number, number, number] = [c.g.sp[0], c.g.sp[1], c.g.tp[0], c.g.tp[1]];
        const at: [number, number, number, number] = [Math.min(pts[0], pts[2]), Math.min(pts[1], pts[3]) - 4, Math.max(8, Math.abs(pts[2] - pts[0])), Math.max(8, Math.abs(pts[3] - pts[1]) + 8)];
        els.push({ id, kind: "shape", name: c.label, at, style: { ...st, shape: s.endArrow === "none" ? "line" : "arrow", points: pts } });
      } else skipped++;
      continue;
    }
    if (!c.vertex || !c.g) { skipped++; continue; }
    const [x, y] = abs(c), at: [number, number, number, number] = [Math.round(x), Math.round(y), Math.max(8, Math.round(c.g.w)), Math.max(8, Math.round(c.g.h))];
    const hasKids = !!kids.get(c.id)?.length, d = depth(c);
    let kind = c.attrs.acdKind as MapElementKind;
    if (!KINDS.has(kind)) {
      kind = "text" in s ? "text" : "ellipse" in s ? "shape" : hasKids || s.container === "1" || s.swimlane !== undefined
        ? (d === 0 ? (s.dashed === "1" ? "zone" : "layer") : "block")
        : d > 0 ? "box" : "shape";
    }
    const el: MapElement = { id, kind, name: c.label, at };
    const parent = byId.get(c.parent);
    if (parent?.vertex && ids.has(parent.id)) el.parentId = ids.get(parent.id);
    if (c.attrs.tooltip) el.description = c.attrs.tooltip;
    if (c.attrs.acdCats) el.categoryIds = c.attrs.acdCats.split(",").filter(Boolean);
    if (c.attrs.acdGroup) el.groupId = c.attrs.acdGroup;
    if (kind === "shape") el.style = { ...style, shape: "ellipse" in s ? "ellipse" : "rect" };
    else if (kind === "text") el.style = saved ?? { ...(color("fontColor") ? { color: color("fontColor") } : {}), ...(s.fontSize ? { size: Number(s.fontSize) } : {}), ...(s.align === "center" ? { align: "center" as const } : {}) };
    else if (Object.keys(style).length) el.style = style;
    els.push(el);
  }
  // pais antes dos filhos (a ordem define o que fica na frente)
  const order = new Map(els.map((e, i) => [e.id, i]));
  const lvl = (e: MapElement): number => (e.parentId ? 1 + lvl(els[order.get(e.parentId)!] || { kind: "zone", id: "", name: "" }) : 0);
  return { els: els.map((e, i) => ({ e, i, l: lvl(e) })).sort((a, b) => a.l - b.l || a.i - b.i).map((x) => x.e), skipped };
}

/* --- SVG / PNG ------------------------------------------------------------------------------ */

export function toSvg(M: Model, level: 0 | 1 | 2): string {
  const b = M.root.box!, pad = 16;
  const css = mapCss.replace(".e2e-canvas {", ".e2e-canvas, svg.e2e-export {");
  return `<svg xmlns="http://www.w3.org/2000/svg" class="e2e-svg e2e-export" data-lod="${level === 0 ? "overview" : "detail"}" data-level="${level}" viewBox="${b.x - pad} ${b.y - pad} ${b.w + pad * 2} ${b.h + pad * 2}" width="${Math.ceil(b.w + pad * 2)}" height="${Math.ceil(b.h + pad * 2)}"><style>${css}</style><rect x="${b.x - pad}" y="${b.y - pad}" width="${b.w + pad * 2}" height="${b.h + pad * 2}" fill="#fff"/>${renderStatic(M, level)}</svg>`;
}

export async function svgToPng(svg: string, scale = 2): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    await new Promise((ok, err) => { img.onload = ok; img.onerror = err; img.src = url; });
    const c = document.createElement("canvas");
    c.width = img.width * scale; c.height = img.height * scale;
    const ctx = c.getContext("2d")!; ctx.scale(scale, scale); ctx.drawImage(img, 0, 0);
    return await new Promise((ok, err) => c.toBlob((b) => (b ? ok(b) : err(new Error("PNG"))), "image/png"));
  } finally { URL.revokeObjectURL(url); }
}

export function download(name: string, data: Blob | string, type = "application/octet-stream") {
  const blob = typeof data === "string" ? new Blob([data], { type }) : data;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
