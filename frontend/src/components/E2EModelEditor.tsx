/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Editor do código do mapa E2E (YAML), na área "Editar" do portal.
 * Valida contra o cadastro atual, salva uma nova versão, baixa o arquivo e mostra o histórico.
 */
import React from "react";
import { CheckCircle2, Code2, Download, History, Loader2, RotateCcw, Save } from "lucide-react";
import type { LandscapeData } from "../types";
import { buildModel } from "../e2emap/engine";
import { ModelVersion, fetchArchitectureModel, fetchArchitectureVersions, saveArchitectureModel } from "../services/api";
import { downloadFrom } from "../services/http";
import { cn } from "../lib/utils";

const btn = "h-9 px-3 rounded-xl border border-slate-200 bg-white text-[10px] font-black uppercase tracking-wider text-slate-600 hover:border-indigo-300 hover:text-indigo-600 flex items-center gap-1.5 disabled:opacity-50";

export const E2EModelEditor: React.FC<{ data: LandscapeData; canEdit: boolean; onSaved?: () => void }> = ({ data, canEdit, onSaved }) => {
  const [server, setServer] = React.useState<ModelVersion | null>(null);
  const [draft, setDraft] = React.useState("");
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [versions, setVersions] = React.useState<ModelVersion[] | null>(null);
  const [loadError, setLoadError] = React.useState("");

  React.useEffect(() => {
    fetchArchitectureModel()
      .then((v) => { setServer(v); setDraft(v.yaml || ""); })
      .catch((e) => setLoadError(e?.message || "Não foi possível carregar o modelo E2E."));
  }, []);

  const dirty = !!server && draft !== (server.yaml || "");

  const validate = () => {
    try {
      const m = buildModel(draft, data);
      const caps = m.list.filter((n) => n.kind === "capability");
      const missing = caps.filter((n) => n.missingPortal.length).length;
      setMsg({ ok: true, text: `Modelo válido: ${m.list.length} elementos, ${m.rels.length} relações, ${caps.length} componentes`
        + (missing ? ` (${missing} apontam para categorias que não existem no cadastro).` : ".") });
      return true;
    } catch (e: any) {
      setMsg({ ok: false, text: "Erro no modelo: " + (e?.reason ? `${e.reason}${e.mark ? ` (linha ${e.mark.line + 1})` : ""}` : e?.message) });
      return false;
    }
  };

  const save = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const v = await saveArchitectureModel(draft, server?.version ?? null, "Editado pelo portal");
      setServer(v); setDraft(v.yaml || draft); setVersions(null);
      setMsg({ ok: true, text: `Versão ${v.version} salva. O mapa da página inicial já usa esta versão.` });
      onSaved?.();
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || "Falha ao salvar." });
    } finally { setSaving(false); }
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4" aria-labelledby="e2e-code-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id="e2e-code-title" className="text-xs font-black uppercase text-slate-800 tracking-wider flex items-center gap-1.5">
            <Code2 size={14} className="text-indigo-500" /> Mapa E2E · código do modelo
          </h3>
          <p className="text-[11px] text-slate-500 mt-1 font-semibold leading-relaxed max-w-2xl">
            Este YAML desenha o mapa da página inicial (versão <b>{server?.version ?? "…"}</b>{server?.author ? ` por ${server.author}` : ""}).
            Os sistemas não ficam aqui: vêm do cadastro, ligados a cada componente pela chave <code className="font-mono text-indigo-600">portal:</code> (título da categoria).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={validate} className={btn}><CheckCircle2 size={13} /> Validar</button>
          {canEdit && (
            <button onClick={save} disabled={saving || !dirty}
              className="h-9 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5">
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Salvar versão
            </button>
          )}
          <button onClick={() => { setDraft(server?.yaml || ""); setMsg(null); }} disabled={!dirty} className={btn}><RotateCcw size={13} /> Descartar</button>
          <button onClick={() => downloadFrom("/api/architecture/e2e/export", "e2e.arch.yaml")} className={btn}><Download size={13} /> .yaml</button>
          <button onClick={() => (versions ? setVersions(null) : fetchArchitectureVersions().then(setVersions))} className={btn}><History size={13} /> Histórico</button>
        </div>
      </div>

      {versions && (
        <ul className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-48 overflow-auto text-[11px]">
          {versions.map((v) => (
            <li key={v.version} className="px-3 py-2">
              <b className="font-extrabold text-slate-700">v{v.version}</b> · {v.author || "sistema"} · {v.createdAt ? new Date(v.createdAt).toLocaleString("pt-BR") : ""}
              {v.comment && <span className="block text-slate-400">{v.comment}</span>}
            </li>
          ))}
        </ul>
      )}

      {loadError ? <p className="text-[12px] font-semibold text-rose-700">{loadError}</p> : (
        <textarea value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false}
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") validate(); }}
          className="w-full h-[420px] resize-y rounded-xl bg-slate-900 text-slate-200 p-3.5 font-mono text-[11.5px] leading-[1.65] outline-none focus:ring-2 focus:ring-indigo-300 whitespace-pre"
          aria-label="Modelo YAML do mapa E2E" />
      )}
      {msg && <p role="status" className={cn("text-[11.5px] font-semibold", msg.ok ? "text-slate-600" : "text-rose-700")}>{msg.text}</p>}
      {!canEdit && <p className="text-[11px] text-slate-400">Seu perfil é somente leitura: você pode validar mudanças, mas não salvar.</p>}
      <p className="text-[10.5px] text-slate-400">Ctrl/⌘ + Enter valida. Referência do formato: docs/05-arquitetura-como-codigo.md.</p>
    </section>
  );
};
