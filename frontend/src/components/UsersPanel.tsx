/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Loader2, UserPlus, Users, X } from "lucide-react";
import { UserRow, createUser, listUsers, updateUser } from "../services/api";
import { ROLE_LABEL, getCurrentUser } from "../services/auth";
import { cn } from "../lib/utils";

/** Administração de usuários (somente perfil admin). */
export const UsersPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [rows, setRows] = React.useState<UserRow[] | null>(null);
  const [form, setForm] = React.useState({ username: "", name: "", password: "", role: "viewer" });
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const me = getCurrentUser();

  const load = () => listUsers().then(setRows).catch((e) => setMsg({ ok: false, text: e.message }));
  React.useEffect(() => { load(); }, []);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg({ ok: true, text: ok }); await load(); }
    catch (e: any) { setMsg({ ok: false, text: e?.message || "Falha." }); }
    finally { setBusy(false); }
  };

  const input = "h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs font-semibold outline-none focus:ring-2 focus:ring-indigo-500";

  return (
    <div className="fixed inset-0 z-[80] bg-slate-900/40 backdrop-blur-sm grid place-items-center p-3 sm:p-6" role="dialog" aria-modal="true">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-auto bg-white rounded-3xl border border-slate-200 shadow-xl">
        <header className="sticky top-0 bg-white flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white grid place-items-center"><Users size={17} /></div>
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Administração</p>
              <h3 className="text-base font-black text-slate-800">Usuários e perfis</h3>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full bg-slate-100 text-slate-400 hover:text-slate-600" aria-label="Fechar"><X size={14} /></button>
        </header>

        <div className="p-6 space-y-6">
          <form
            className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto_auto] gap-2 items-end"
            onSubmit={(e) => { e.preventDefault(); act(() => createUser(form), `Usuário ${form.username} criado.`).then(() => setForm({ username: "", name: "", password: "", role: "viewer" })); }}
          >
            <input className={input} placeholder="Usuário" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
            <input className={input} placeholder="Nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className={input} type="password" placeholder="Senha (mín. 10)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            <select className={input} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {(["viewer", "editor", "admin"] as const).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
            <button disabled={busy} className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2">
              <UserPlus size={14} /> Criar
            </button>
          </form>

          {msg && <p className={cn("text-xs font-bold", msg.ok ? "text-emerald-600" : "text-rose-600")}>{msg.text}</p>}

          {!rows ? <div className="flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div> : (
            <div className="border border-slate-200 rounded-2xl overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                  <tr><th className="text-left px-4 py-2.5">Usuário</th><th className="text-left px-4 py-2.5">Perfil</th><th className="text-left px-4 py-2.5">Último acesso</th><th className="text-right px-4 py-2.5">Ações</th></tr>
                </thead>
                <tbody>
                  {rows.map((u) => (
                    <tr key={u.id} className={cn("border-t border-slate-100", !u.isActive && "opacity-50")}>
                      <td className="px-4 py-3"><b className="font-extrabold text-slate-800">{u.username}</b><span className="block text-slate-400">{u.name}</span></td>
                      <td className="px-4 py-3">
                        <select disabled={busy || u.id === me?.id} value={u.role} onChange={(e) => act(() => updateUser(u.id, { role: e.target.value }), "Perfil atualizado.")}
                          className="h-8 px-2 rounded-lg border border-slate-200 bg-white font-bold text-slate-700">
                          {(["viewer", "editor", "admin"] as const).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString("pt-BR") : "nunca"}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button disabled={busy} onClick={() => { const pw = window.prompt(`Nova senha para ${u.username} (mín. 10 caracteres):`); if (pw) act(() => updateUser(u.id, { password: pw }), "Senha redefinida."); }}
                          className="px-2.5 h-8 rounded-lg border border-slate-200 font-bold text-slate-600 hover:border-indigo-300 hover:text-indigo-600 mr-1">Senha</button>
                        {u.id !== me?.id && (
                          <button disabled={busy} onClick={() => act(() => updateUser(u.id, { is_active: !u.isActive }), u.isActive ? "Usuário desativado." : "Usuário reativado.")}
                            className={cn("px-2.5 h-8 rounded-lg border font-bold", u.isActive ? "border-rose-100 text-rose-600 hover:bg-rose-50" : "border-emerald-100 text-emerald-600 hover:bg-emerald-50")}>
                            {u.isActive ? "Desativar" : "Reativar"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
