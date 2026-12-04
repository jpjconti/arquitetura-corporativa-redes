/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Download, Loader2, RotateCcw } from "lucide-react";
import { downloadFrom } from "../services/http";
import { resetArchitecture } from "../services/api";

/**
 * Nova arquitetura (RF-130): baixa a planilha e o backup completo e apaga cadastro, casos de uso,
 * imagens e configurações, para desenhar outra arquitetura do zero. Só administradores.
 */
export const NewArchitecturePanel: React.FC = () => {
  const [phrase, setPhrase] = React.useState("");
  const [downloaded, setDownloaded] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const btn = "h-9 px-3 rounded-xl border border-slate-200 bg-white text-[10px] font-black uppercase tracking-wider text-slate-600 hover:border-indigo-300 hover:text-indigo-600 flex items-center gap-1.5";

  const backup = async () => {
    await downloadFrom("/api/export/csv", "arquitetura.csv");
    await downloadFrom("/api/export/backup", "arquitetura-backup.json");
    setDownloaded(true);
  };
  const reset = async () => {
    setBusy(true); setError("");
    try { await resetArchitecture(); window.location.assign("/"); }
    catch (e: any) { setError(e?.message || "Não foi possível apagar."); setBusy(false); }
  };

  return (
    <section className="bg-white rounded-2xl border border-rose-200 p-5 sm:p-6 shadow-sm space-y-3" aria-labelledby="new-arch-title">
      <h3 id="new-arch-title" className="text-xs font-black uppercase text-rose-700 tracking-wider flex items-center gap-1.5"><RotateCcw size={14} /> Nova arquitetura</h3>
      <p className="text-[12px] text-slate-600 leading-relaxed max-w-2xl">
        Apaga camadas, componentes, sistemas, tags, casos de uso, imagens e configurações do projeto para começar outra
        arquitetura. Os usuários continuam. Depois, importe a planilha da nova arquitetura pelo menu <b>Planilha</b>.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={backup} className={btn}><Download size={13} /> 1. Baixar planilha e backup</button>
        <input value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder='2. Digite "APAGAR TUDO"'
          className="h-9 px-3 rounded-xl border border-slate-200 text-[12px] font-semibold outline-none focus:border-rose-400 w-56" aria-label="Confirmação" />
        <button onClick={reset} disabled={phrase !== "APAGAR TUDO" || busy}
          className="h-9 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-rose-200 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5">
          {busy && <Loader2 size={13} className="animate-spin" />} 3. Apagar e começar do zero
        </button>
      </div>
      {!downloaded && phrase === "APAGAR TUDO" && <p className="text-[11px] font-semibold text-amber-700">Você ainda não baixou o backup nesta tela.</p>}
      {error && <p role="alert" className="text-[11px] font-bold text-rose-600">{error}</p>}
    </section>
  );
};
