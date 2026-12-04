/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, Building2, ExternalLink, Globe, KeyRound, Pencil, Target, Trash2, User, Users, Workflow, X } from "lucide-react";
import { LIFECYCLE_LABEL, Lifecycle, LandscapeData, Tool } from "../types";
import { cn } from "../lib/utils";

/** O que abrir: a ficha de um sistema existente, ou o formulário de um sistema novo num componente. */
export type SystemTarget = { toolId: string } | { newIn: string } | null;

const LIFE_TONE: Record<Lifecycle, string> = {
  in_use: "bg-emerald-50 text-emerald-700 border-emerald-200",
  deploying: "bg-sky-50 text-sky-700 border-sky-200",
  planned: "bg-indigo-50 text-indigo-700 border-indigo-200",
  retiring: "bg-amber-50 text-amber-800 border-amber-200",
  retired: "bg-slate-100 text-slate-500 border-slate-200",
};

const empty = (categoryId: string): Tool => ({ id: "", name: "", description: "", categoryId, tagIds: [], lifecycle: "in_use" });
const isUrl = (s: string) => /^https?:\/\//i.test(s.trim());

/**
 * Ficha do sistema (RF-120, RF-121) e edição pelo portal (RF-122): o que é, para que serve, como é
 * usado, como acessar, responsável, ciclo de vida, documentação e fornecedor. Abre sobre a tela e
 * fecha com Esc ou clique fora. Para editor/admin: editar, mover de componente, excluir e criar.
 */
export const SystemDrawer: React.FC<{
  data: LandscapeData;
  target: SystemTarget;
  canEdit: boolean;
  onClose: () => void;
  onCreate: (tool: Omit<Tool, "id">) => void;
  onUpdate: (id: string, tool: Partial<Tool>) => void;
  onDelete: (id: string) => void;
  onLocate?: (categoryId: string) => void;
}> = ({ data, target, canEdit, onClose, onCreate, onUpdate, onDelete, onLocate }) => {
  const tool = target && "toolId" in target ? data.tools.find((t) => t.id === target.toolId) || null : null;
  const creating = !!target && "newIn" in target;
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState<Tool | null>(null);
  const [confirmDel, setConfirmDel] = React.useState(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    setConfirmDel(false); setError("");
    if (creating) { setDraft(empty((target as { newIn: string }).newIn)); setEditing(true); }
    else { setDraft(tool ? { ...tool } : null); setEditing(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  React.useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [target, onClose]);

  const open = !!target && (creating || !!tool);
  const t = editing ? draft : tool;
  const cat = t ? data.categories.find((c) => c.id === t.categoryId) : undefined;
  const group = cat ? data.groups.find((g) => g.id === cat.groupId) : undefined;
  const tagName = new Map(data.tags.map((x) => [x.id, x.name]));

  const save = () => {
    if (!draft) return;
    const name = draft.name.trim();
    if (!name) { setError("Informe o nome do sistema."); return; }
    const dup = data.tools.find((x) => x.categoryId === draft.categoryId && x.id !== draft.id && x.name.trim().toLowerCase() === name.toLowerCase());
    if (dup) { setError(`Já existe "${dup.name}" neste componente.`); return; }
    const clean: Tool = {
      ...draft, name,
      docsLinks: (draft.docsLinks || []).map((l) => l.trim()).filter(Boolean),
    };
    if (creating) { const { id: _id, ...rest } = clean; onCreate(rest); onClose(); }
    else { onUpdate(clean.id, clean); setEditing(false); }
  };

  const set = <K extends keyof Tool>(k: K, v: Tool[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  return (
    <AnimatePresence>
      {open && t && (
        <div className="fixed inset-0 z-[70] flex justify-end" role="dialog" aria-modal="true" aria-labelledby="system-drawer-title">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-900/20" onClick={onClose} />
          <motion.aside
            initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ duration: 0.18 }}
            className="relative w-full sm:w-[460px] h-full bg-white border-l border-slate-200 shadow-2xl flex flex-col"
          >
            {/* cabeçalho */}
            <div className="px-5 pt-5 pb-4 border-b border-slate-100">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[9.5px] font-black uppercase tracking-widest text-slate-400 truncate">
                    {creating ? "Novo sistema" : "Sistema"}{group ? ` · ${group.title}` : ""}
                  </p>
                  {editing ? (
                    <input autoFocus value={draft!.name} onChange={(e) => set("name", e.target.value)} placeholder="Nome do sistema"
                      className="mt-1 w-full text-lg font-black text-slate-900 border-b border-slate-200 focus:border-indigo-400 outline-none py-1" aria-label="Nome do sistema" />
                  ) : (
                    <h2 id="system-drawer-title" className="mt-1 text-lg font-black text-slate-900 break-words">{t.name}</h2>
                  )}
                  {cat && !editing && (
                    <button onClick={() => onLocate?.(cat.id)} className="mt-1 text-[11px] font-semibold text-indigo-600 hover:underline flex items-center gap-1">
                      <Workflow size={11} /> {cat.block ? `${cat.block} › ` : ""}{cat.title}
                    </button>
                  )}
                </div>
                <button onClick={onClose} className="p-1.5 rounded-full bg-slate-100 text-slate-400 hover:text-slate-700 shrink-0" aria-label="Fechar"><X size={15} /></button>
              </div>
              {!editing && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {t.lifecycle && <span className={cn("px-2 py-0.5 rounded-md border text-[10px] font-extrabold", LIFE_TONE[t.lifecycle])}>{LIFECYCLE_LABEL[t.lifecycle]}</span>}
                  {(t.tagIds || []).map((id) => tagName.get(id)).filter(Boolean).map((n) => (
                    <span key={n} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">{n}</span>
                  ))}
                </div>
              )}
            </div>

            {/* corpo */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {editing && draft ? (
                <EditForm draft={draft} data={data} set={set} />
              ) : (
                <>
                  <Section icon={<BookOpen size={13} />} title="O que é" text={t.description} />
                  <Section icon={<Target size={13} />} title="Para que serve" text={t.purpose} />
                  <Section icon={<Users size={13} />} title="Como é usado" text={t.usage} />
                  <div>
                    <SectionTitle icon={<KeyRound size={13} />} title="Como acessar" />
                    {t.accessUrl || t.accessInstructions ? (
                      <div className="space-y-2">
                        {t.accessUrl && (
                          <a href={t.accessUrl} target="_blank" rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold">
                            <ExternalLink size={13} /> Abrir o sistema
                          </a>
                        )}
                        {t.accessInstructions && <p className="text-[13px] text-slate-700 leading-relaxed whitespace-pre-line">{t.accessInstructions}</p>}
                      </div>
                    ) : <Missing />}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Fact icon={<User size={12} />} label="Responsável" value={t.owner} />
                    <Fact icon={<User size={12} />} label="Contato" value={t.contact} link={t.contact && /@/.test(t.contact) && !/\s/.test(t.contact) ? `mailto:${t.contact}` : undefined} />
                    <Fact icon={<Building2 size={12} />} label="Fornecedor / produto" value={t.vendor} />
                    <Fact icon={<Globe size={12} />} label="Site" value={t.website} link={t.website && isUrl(t.website) ? t.website : undefined} />
                  </div>
                  <div>
                    <SectionTitle icon={<BookOpen size={13} />} title="Documentação" />
                    {t.docsLinks?.length ? (
                      <ul className="space-y-1">
                        {t.docsLinks.map((l) => (
                          <li key={l}>{isUrl(l)
                            ? <a href={l} target="_blank" rel="noopener noreferrer" className="text-[12.5px] text-indigo-600 hover:underline break-all">{l}</a>
                            : <span className="text-[12.5px] text-slate-700 break-all">{l}</span>}</li>
                        ))}
                      </ul>
                    ) : <Missing />}
                  </div>
                </>
              )}
              {error && <p role="alert" className="text-[12px] font-bold text-rose-600">{error}</p>}
            </div>

            {/* ações */}
            {canEdit && (
              <div className="px-5 py-3 border-t border-slate-100 flex items-center gap-2">
                {editing ? (
                  <>
                    <button onClick={save} className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[10.5px] font-black uppercase tracking-widest">
                      {creating ? "Adicionar sistema" : "Salvar"}
                    </button>
                    <button onClick={() => (creating ? onClose() : (setDraft(tool ? { ...tool } : null), setEditing(false), setError("")))}
                      className="h-10 px-4 rounded-xl border border-slate-200 text-slate-600 text-[10.5px] font-black uppercase tracking-widest">Cancelar</button>
                  </>
                ) : confirmDel ? (
                  <>
                    <span className="text-[12px] font-semibold text-slate-700 mr-auto">Excluir "{t.name}"?</span>
                    <button onClick={() => { onDelete(t.id); onClose(); }} className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[10.5px] font-black uppercase tracking-widest">Excluir</button>
                    <button onClick={() => setConfirmDel(false)} className="h-10 px-4 rounded-xl border border-slate-200 text-slate-600 text-[10.5px] font-black uppercase tracking-widest">Cancelar</button>
                  </>
                ) : (
                  <>
                    <button onClick={() => setEditing(true)} className="h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[10.5px] font-black uppercase tracking-widest flex items-center gap-1.5"><Pencil size={12} /> Editar</button>
                    <button onClick={() => setConfirmDel(true)} className="h-10 px-3 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-[10.5px] font-black uppercase tracking-widest flex items-center gap-1.5 ml-auto"><Trash2 size={12} /> Excluir</button>
                  </>
                )}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

const SectionTitle: React.FC<{ icon: React.ReactNode; title: string }> = ({ icon, title }) => (
  <h3 className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5"><span className="text-indigo-500">{icon}</span>{title}</h3>
);
const Missing = () => <p className="text-[12px] text-slate-400 italic">Não informado</p>;
const Section: React.FC<{ icon: React.ReactNode; title: string; text?: string }> = ({ icon, title, text }) => (
  <div>
    <SectionTitle icon={icon} title={title} />
    {text?.trim() ? <p className="text-[13px] text-slate-700 leading-relaxed whitespace-pre-line">{text}</p> : <Missing />}
  </div>
);
const Fact: React.FC<{ icon: React.ReactNode; label: string; value?: string; link?: string }> = ({ icon, label, value, link }) => (
  <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 min-w-0">
    <span className="flex items-center gap-1 text-[9.5px] font-black uppercase tracking-widest text-slate-400">{icon}{label}</span>
    {value ? (link
      ? <a href={link} target="_blank" rel="noopener noreferrer" className="block mt-0.5 text-[12.5px] font-semibold text-indigo-600 hover:underline truncate">{value}</a>
      : <span className="block mt-0.5 text-[12.5px] font-semibold text-slate-800 break-words">{value}</span>)
      : <span className="block mt-0.5 text-[12px] text-slate-400 italic">—</span>}
  </div>
);

const field = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100";
const label = "block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1";

const EditForm: React.FC<{ draft: Tool; data: LandscapeData; set: <K extends keyof Tool>(k: K, v: Tool[K]) => void }> = ({ draft, data, set }) => {
  const groupsById = new Map(data.groups.map((g) => [g.id, g.title]));
  const area = (k: "description" | "purpose" | "usage" | "accessInstructions", title: string, ph: string) => (
    <label className="block"><span className={label}>{title}</span>
      <textarea rows={3} value={draft[k] || ""} onChange={(e) => set(k, e.target.value)} placeholder={ph} className={cn(field, "resize-y")} />
    </label>
  );
  const text = (k: "accessUrl" | "owner" | "contact" | "vendor" | "website", title: string, ph: string) => (
    <label className="block"><span className={label}>{title}</span>
      <input value={draft[k] || ""} onChange={(e) => set(k, e.target.value)} placeholder={ph} className={field} />
    </label>
  );
  return (
    <div className="space-y-4">
      <label className="block"><span className={label}>Componente (onde aparece no mapa)</span>
        <select value={draft.categoryId} onChange={(e) => set("categoryId", e.target.value)} className={field}>
          {data.groups.map((g) => (
            <optgroup key={g.id} label={g.title}>
              {data.categories.filter((c) => c.groupId === g.id).map((c) => (
                <option key={c.id} value={c.id}>{c.block ? `${c.block} › ` : ""}{c.title}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <span className="mt-1 block text-[11px] text-slate-400">{groupsById.get(data.categories.find((c) => c.id === draft.categoryId)?.groupId || "")}</span>
      </label>
      {area("description", "O que é", "Descrição curta do sistema")}
      {area("purpose", "Para que serve", "Problema que resolve, processos que apoia")}
      {area("usage", "Como é usado", "Quem usa, em que situações, volume")}
      {text("accessUrl", "Link de acesso", "https://")}
      {area("accessInstructions", "Como acessar", "Como pedir acesso, perfis, VPN, SSO…")}
      <div className="grid grid-cols-2 gap-3">
        {text("owner", "Responsável", "Time dono")}
        {text("contact", "Contato", "e-mail ou canal")}
        {text("vendor", "Fornecedor / produto", "Ex.: Huawei, interno")}
        {text("website", "Site", "https://")}
      </div>
      <label className="block"><span className={label}>Ciclo de vida</span>
        <select value={draft.lifecycle || ""} onChange={(e) => set("lifecycle", (e.target.value || undefined) as Lifecycle | undefined)} className={field}>
          <option value="">Não informado</option>
          {(Object.keys(LIFECYCLE_LABEL) as Lifecycle[]).map((k) => <option key={k} value={k}>{LIFECYCLE_LABEL[k]}</option>)}
        </select>
      </label>
      <label className="block"><span className={label}>Documentação (um link por linha)</span>
        <textarea rows={3} value={(draft.docsLinks || []).join("\n")} onChange={(e) => set("docsLinks", e.target.value.split("\n"))} className={cn(field, "resize-y font-mono text-[12px]")} />
      </label>
      {data.tags.length > 0 && (
        <fieldset>
          <legend className={label}>Tags</legend>
          <div className="flex flex-wrap gap-1.5">
            {data.tags.map((tg) => {
              const on = (draft.tagIds || []).includes(tg.id);
              return (
                <button key={tg.id} type="button" aria-pressed={on}
                  onClick={() => set("tagIds", on ? (draft.tagIds || []).filter((x) => x !== tg.id) : [...(draft.tagIds || []), tg.id])}
                  className={cn("px-2.5 h-8 rounded-lg border text-[11px] font-bold", on ? "bg-indigo-600 border-indigo-600 text-white" : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300")}>
                  {tg.name}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      <p className="text-[11px] text-slate-400">As mudanças são gravadas no banco e aparecem na planilha exportada.</p>
    </div>
  );
};
