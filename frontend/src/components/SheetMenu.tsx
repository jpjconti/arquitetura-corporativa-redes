/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { FileDown, FileSpreadsheet, Loader2, Sheet, Upload, X } from "lucide-react";
import { downloadFrom } from "../services/http";
import { ImportPreview, importSheet, previewSheetImport } from "../services/api";
import { cn } from "../lib/utils";

/** Pede a importação de uma planilha a partir de qualquer lugar do portal (ex.: área Editar). */
export const requestSheetImport = (file: File) => window.dispatchEvent(new CustomEvent<File>("acd:import-sheet", { detail: file }));

/**
 * Menu "Planilha" (RF-110 a RF-115): exportar o cadastro completo, baixar o modelo vazio e fazer a
 * carga completa (substitui camadas, componentes, sistemas e tags; mantém dados do projeto).
 */
export const SheetMenu: React.FC<{ canImport: boolean; compact?: boolean }> = ({ canImport, compact }) => {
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

  const pickFile = React.useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const text = String(reader.result || "");
      setOpen(false);
      setImporting({ text, name: file.name });
      try { setImporting({ text, name: file.name, preview: await previewSheetImport(text) }); }
      catch (e: any) { setImporting({ text, name: file.name, error: e?.message || "Arquivo inválido." }); }
    };
    reader.readAsText(file);
  }, []);

  React.useEffect(() => {
    const onReq = (e: Event) => { if (canImport) pickFile((e as CustomEvent<File>).detail); };
    window.addEventListener("acd:import-sheet", onReq);
    return () => window.removeEventListener("acd:import-sheet", onReq);
  }, [canImport, pickFile]);

  const confirmImport = () => run(async () => {
    if (!importing) return;
    await importSheet(importing.text);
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
        title="Planilha: exportar e importar o cadastro"
        aria-expanded={open}
      >
        {busy ? <Loader2 size={13} className="animate-spin" /> : <Sheet size={13} />}
        {!compact && <span className="hidden lg:inline">Planilha</span>}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
            className="absolute right-0 top-10 z-50 w-[310px] max-w-[calc(100vw-24px)] bg-white border border-slate-200 rounded-2xl shadow-lg p-2"
          >
            <button className={item} onClick={() => run(() => downloadFrom("/api/export/csv", "arquitetura.csv"))}>
              <FileSpreadsheet size={16} className="text-emerald-600 mt-0.5 shrink-0" />
              <span><b className="block text-xs font-extrabold text-slate-800">Exportar planilha</b><span className="text-[11px] text-slate-500">Tudo: camadas, componentes, sistemas com a ficha, tags e o layout do mapa</span></span>
            </button>
            <button className={item} onClick={() => run(() => downloadFrom("/api/export/csv/template", "modelo-planilha-arquitetura.csv"))}>
              <FileDown size={16} className="text-slate-500 mt-0.5 shrink-0" />
              <span><b className="block text-xs font-extrabold text-slate-800">Baixar modelo vazio</b><span className="text-[11px] text-slate-500">Todas as colunas, com uma linha de exemplo</span></span>
            </button>
            {canImport && (
              <label className={cn(item, "cursor-pointer border-t border-slate-100 mt-1 pt-3")}>
                <Upload size={16} className="text-amber-600 mt-0.5 shrink-0" />
                <span><b className="block text-xs font-extrabold text-slate-800">Importar planilha</b><span className="text-[11px] text-slate-500">Carga completa: mostra uma prévia e substitui o cadastro atual</span></span>
                <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) pickFile(f); e.currentTarget.value = ""; }} />
              </label>
            )}
            {msg && <p className="px-3 py-2 text-[11px] font-bold text-rose-600">{msg}</p>}
          </motion.div>
        )}
      </AnimatePresence>

      {importing && (
        <div className="fixed inset-0 z-[80] bg-slate-900/40 backdrop-blur-sm grid place-items-center p-4" role="dialog" aria-modal="true" aria-labelledby="sheet-import-title">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-slate-200 shadow-xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[9px] font-black text-indigo-600 uppercase tracking-widest">Carga completa pela planilha</p>
                <h3 id="sheet-import-title" className="mt-1 text-base font-black text-slate-800 break-all">{importing.name}</h3>
              </div>
              <button onClick={() => setImporting(null)} className="p-1.5 rounded-full bg-slate-100 text-slate-400 hover:text-slate-600" aria-label="Fechar"><X size={14} /></button>
            </div>
            {importing.error ? (
              <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold">{importing.error}</div>
            ) : !importing.preview ? (
              <div className="mt-6 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>
            ) : (
              <>
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {([["Camadas", importing.preview.layers], ["Componentes", importing.preview.components],
                    ["Sistemas", importing.preview.systems], ["Tags", importing.preview.tags]] as const).map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
                      <span className="block text-[9px] font-black text-slate-400 uppercase tracking-widest">{k}</span>
                      <b className="text-lg font-black text-slate-800">{v}</b>
                    </div>
                  ))}
                </div>
                <ImportReportView preview={importing.preview} />
                <p className="mt-4 text-xs text-slate-600 leading-relaxed">
                  Hoje há <b>{importing.preview.report.removed.groups}</b> camadas, <b>{importing.preview.report.removed.categories}</b> componentes
                  e <b>{importing.preview.report.removed.tools}</b> sistemas cadastrados: tudo será <b>substituído</b> pelo conteúdo da planilha.
                  Nome e dados do projeto, casos de uso e cores das tags continuam. Exporte a planilha atual antes, se quiser guardar uma cópia.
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

/** Relatório da leitura da planilha, mostrado antes de confirmar. */
const ImportReportView: React.FC<{ preview: ImportPreview }> = ({ preview }) => {
  const r = preview.report;
  const fixed = Object.values(r.accentsFixed || {});
  const items: { tone: "ok" | "warn"; title: string; body?: React.ReactNode }[] = [
    { tone: "ok", title: `Planilha lida: ${r.rows} linhas.` },
  ];
  if (fixed.length) items.push({ tone: "ok", title: `${fixed.length} palavras com acento quebrado (�) restauradas`, body: fixed.slice(0, 40).join(", ") + (fixed.length > 40 ? "…" : "") });
  if (r.accentsUnresolved?.length) items.push({ tone: "warn", title: "Palavras que continuam com �", body: r.accentsUnresolved.join(", ") });
  if (r.duplicates?.length) items.push({ tone: "warn", title: `${r.duplicates.length} sistema(s) repetido(s) no mesmo componente: fica a primeira linha`,
    body: <ul className="list-disc pl-4">{r.duplicates.map((d) => <li key={d.line}>linha {d.line}: <b>{d.system}</b> em {d.component}</li>)}</ul> });
  if (r.unknownColumns?.length) items.push({ tone: "warn", title: "Colunas ignoradas (nome não reconhecido)", body: r.unknownColumns.join(" · ") });
  if (r.warnings?.length) items.push({ tone: "warn", title: "Avisos", body: <ul className="list-disc pl-4">{r.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul> });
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
