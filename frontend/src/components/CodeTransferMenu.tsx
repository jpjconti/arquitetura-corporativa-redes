/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Code2, FileCode2, FileSpreadsheet, Loader2, Map, Upload, X } from "lucide-react";
import { downloadFrom } from "../services/http";
import { ImportPreview, importCode, previewCodeImport } from "../services/api";

import { cn } from "../lib/utils";

/**
 * Arquitetura como código: exporta a arquitetura inteira (YAML acd/v1) e o CSV de todas as camadas;
 * importa um YAML (acd/v1) ou a planilha CSV do portal para montar qualquer arquitetura (substitui o cadastro).
 */
export const CodeTransferMenu: React.FC<{ canImport: boolean; compact?: boolean }> = ({ canImport, compact }) => {
  const [open, setOpen] = React.useState(false);
  const [importing, setImporting] = React.useState<{ text: string; name: string; preview?: ImportPreview; error?: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState("");
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setMsg("");
    try { await fn(); } catch (e: any) { setMsg(e?.message || "Falha na operação."); } finally { setBusy(false); }
  };

  const pickFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const text = String(reader.result || "");
      setOpen(false);
      setImporting({ text, name: file.name });
      try { setImporting({ text, name: file.name, preview: await previewCodeImport(text) }); }
      catch (e: any) { setImporting({ text, name: file.name, error: e?.message || "Arquivo inválido." }); }
    };
    reader.readAsText(file);
  };

  const confirmImport = () => run(async () => {
    if (!importing) return;
    await importCode(importing.text);
    window.location.reload();
  });

  const item = "w-full flex items-start gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-indigo-50 transition-colors";

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex items-center gap-1.5 rounded-lg font-extrabold border transition-all bg-white border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600",
          compact ? "px-2 py-1.5 text-[10px]" : "px-2.5 py-1.5 text-[10px]",
          open && "border-indigo-300 text-indigo-600"
        )}
        title="Arquitetura como código: importar e exportar"
        aria-expanded={open}
      >
        {busy ? <Loader2 size={13} className="animate-spin" /> : <Code2 size={13} />}
        {!compact && <span className="hidden lg:inline">Código</span>}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
            className="absolute right-0 top-10 z-50 w-[300px] max-w-[calc(100vw-24px)] bg-white border border-slate-200 rounded-2xl shadow-lg p-2"
          >
            <p className="px-3 pt-2 pb-1 text-[9px] font-black text-slate-400 uppercase tracking-widest">Exportar</p>
            <button className={item} onClick={() => run(() => downloadFrom("/api/export/code", "arquitetura.acd.yaml"))}>
              <FileCode2 size={16} className="text-indigo-600 mt-0.5 shrink-0" />
              <span><b className="block text-xs font-extrabold text-slate-800">Arquitetura como código</b><span className="text-[11px] text-slate-500">YAML com camadas, componentes, sistemas, tags, casos de uso e o mapa E2E</span></span>
            </button>
            <button className={item} onClick={() => run(() => downloadFrom("/api/export/code?images=true", "arquitetura-com-imagens.acd.yaml"))}>
              <FileCode2 size={16} className="text-slate-400 mt-0.5 shrink-0" />
              <span><b className="block text-xs font-extrabold text-slate-800">Código com imagens</b><span className="text-[11px] text-slate-500">Mesmo pacote, com os diagramas embutidos (arquivo maior)</span></span>
            </button>
            <button className={item} onClick={() => run(() => downloadFrom("/api/export/csv", "arquitetura-camadas.csv"))}>
              <FileSpreadsheet size={16} className="text-emerald-600 mt-0.5 shrink-0" />
              <span><b className="block text-xs font-extrabold text-slate-800">CSV completo das camadas</b><span className="text-[11px] text-slate-500">Uma linha por sistema, inclusive camadas e componentes vazios</span></span>
            </button>
            <button className={item} onClick={() => run(() => downloadFrom("/api/export/csv?scope=e2e", "arquitetura-mapa-e2e.csv"))}>
              <Map size={16} className="text-sky-600 mt-0.5 shrink-0" />
              <span><b className="block text-xs font-extrabold text-slate-800">CSV do mapa E2E</b><span className="text-[11px] text-slate-500">Todas as caixas e relações do modelo</span></span>
            </button>
            {canImport && (
              <>
                <p className="px-3 pt-3 pb-1 text-[9px] font-black text-slate-400 uppercase tracking-widest border-t border-slate-100 mt-1">Importar</p>
                <label className={cn(item, "cursor-pointer")}>
                  <Upload size={16} className="text-amber-600 mt-0.5 shrink-0" />
                  <span><b className="block text-xs font-extrabold text-slate-800">Importar código ou planilha</b><span className="text-[11px] text-slate-500">.yaml (acd/v1) ou .csv do portal (carga completa). Mostra uma prévia e substitui o cadastro atual.</span></span>
                  <input type="file" accept=".yaml,.yml,.csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) pickFile(f); e.currentTarget.value = ""; }} />
                </label>
              </>
            )}
            {msg && <p className="px-3 py-2 text-[11px] font-bold text-rose-600">{msg}</p>}
          </motion.div>
        )}
      </AnimatePresence>

      {importing && (
        <div className="fixed inset-0 z-[80] bg-slate-900/40 backdrop-blur-sm grid place-items-center p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-slate-200 shadow-xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[9px] font-black text-indigo-600 uppercase tracking-widest">{importing.preview?.report?.format === "csv" ? "Carga completa pela planilha" : "Importar arquitetura como código"}</p>
                <h3 className="mt-1 text-base font-black text-slate-800 break-all">{importing.name}</h3>
              </div>
              <button onClick={() => setImporting(null)} className="p-1.5 rounded-full bg-slate-100 text-slate-400 hover:text-slate-600" aria-label="Fechar"><X size={14} /></button>
            </div>
            {importing.error ? (
              <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold">{importing.error}</div>
            ) : !importing.preview ? (
              <div className="mt-6 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>
            ) : (
              <>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {[
                    ["Camadas", importing.preview.layers], ["Componentes", importing.preview.components], ["Sistemas", importing.preview.systems],
                    ["Tags", importing.preview.tags], ["Casos de uso", importing.preview.useCases], ["Mapa E2E", importing.preview.e2e ? "sim" : "não"],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
                      <span className="block text-[9px] font-black text-slate-400 uppercase tracking-widest">{k}</span>
                      <b className="text-lg font-black text-slate-800">{v}</b>
                    </div>
                  ))}
                </div>
                <ImportReportView preview={importing.preview} />
                <p className="mt-4 text-xs text-slate-600 leading-relaxed">
                  O cadastro atual será <b>substituído</b> por este conteúdo{importing.preview.e2e ? ", e o mapa E2E ganhará uma nova versão" : ""}. Exporte o código atual antes, se quiser guardar uma cópia.
                </p>
                <div className="mt-5 flex gap-2 justify-end">
                  <button onClick={() => setImporting(null)} className="px-4 h-10 rounded-xl border border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-600">Cancelar</button>
                  <button onClick={confirmImport} disabled={busy} className="px-4 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
                    {busy && <Loader2 size={13} className="animate-spin" />} Substituir e importar
                  </button>
                </div>
                {msg && <p className="mt-3 text-[11px] font-bold text-rose-600">{msg}</p>}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/** Relatório da conversão (planilha) e da cobertura do mapa E2E, mostrado antes de confirmar. */
const ImportReportView: React.FC<{ preview: ImportPreview }> = ({ preview }) => {
  const r = preview.report;
  if (!r) return null;
  const fixed = Object.entries(r.accentsFixed || {});
  const items: { tone: "ok" | "warn"; title: string; body?: React.ReactNode }[] = [];
  if (r.format === "csv") {
    items.push({ tone: "ok", title: `Planilha lida: ${r.rows} linhas. Os dados do projeto (nome, versão) ficam como estão.` });
    if (fixed.length) items.push({ tone: "ok", title: `${fixed.length} palavras com acento quebrado (�) restauradas`,
      body: fixed.slice(0, 40).map(([, b]) => b).join(", ") + (fixed.length > 40 ? "…" : "") });
    if (r.accentsUnresolved?.length) items.push({ tone: "warn", title: "Palavras que continuam com �", body: r.accentsUnresolved.join(", ") });
    if (r.duplicates?.length) items.push({ tone: "warn", title: `${r.duplicates.length} sistema(s) repetido(s) na mesma categoria: fica a primeira linha`,
      body: <ul className="list-disc pl-4">{r.duplicates.map((d) => (
        <li key={d.line}>linha {d.line}: <b>{d.system}</b> em {d.component}{d.droppedTags.length ? ` (tags ignoradas: ${d.droppedTags.join(", ")})` : ""}</li>))}</ul> });
  }
  if (r.e2eKeysWithoutCategory?.length) items.push({ tone: "warn", title: "Caixas do mapa sem categoria correspondente (ficarão vazias)", body: r.e2eKeysWithoutCategory.join(" · ") });
  if (r.categoriesWithoutBox?.length) items.push({ tone: "warn", title: "Categorias que não aparecem no mapa E2E (continuam no cadastro)", body: r.categoriesWithoutBox.join(" · ") });
  if (!items.length) return null;
  return (
    <ul className="mt-4 space-y-2">
      {items.map((it, i) => (
        <li key={i} className={cn("rounded-xl border px-3 py-2 text-[11px] leading-relaxed",
          it.tone === "ok" ? "bg-slate-50 border-slate-200 text-slate-600" : "bg-amber-50 border-amber-200 text-amber-800")}>
          <b className="font-extrabold">{it.title}</b>
          {it.body && <div className="mt-1 max-h-28 overflow-y-auto font-medium">{it.body}</div>}
        </li>
      ))}
    </ul>
  );
};
