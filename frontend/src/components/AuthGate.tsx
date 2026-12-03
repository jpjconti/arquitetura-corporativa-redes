/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { LayoutGrid, Loader2, Lock } from "lucide-react";
import { CurrentUser, fetchMe, login, setCurrentUser } from "../services/auth";
import { setUnauthorizedHandler } from "../services/http";

/**
 * Todo o portal exige login. Enquanto não houver sessão válida, só a tela de acesso aparece;
 * nenhum dado do cadastro é carregado antes disso.
 */
export const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = React.useState<CurrentUser | null>(null);
  const [checking, setChecking] = React.useState(true);
  const [form, setForm] = React.useState({ username: "", password: "" });
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    setUnauthorizedHandler(() => { setCurrentUser(null); setUser(null); setError("Sua sessão expirou. Entre novamente."); });
    fetchMe()
      .then((u) => { setCurrentUser(u); setUser(u); })
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const u = await login(form.username.trim(), form.password);
      setCurrentUser(u);
      setUser(u);
    } catch (err: any) {
      setError(err?.message || "Não foi possível entrar.");
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return (
      <div className="h-screen grid place-items-center bg-slate-50 text-slate-400">
        <Loader2 className="animate-spin" size={22} />
      </div>
    );
  }

  if (user) return <React.Fragment key={user.id}>{children}</React.Fragment>;

  return (
    <div className="min-h-screen grid place-items-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-[400px] bg-white border border-slate-200 rounded-3xl shadow-sm p-7 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white grid place-items-center shadow-lg shadow-indigo-100">
            <LayoutGrid size={20} />
          </div>
          <h1 className="mt-4 text-sm font-black tracking-[0.12em] uppercase text-slate-800">Arquitetura Cross Domain</h1>
          <p className="mt-1 text-xs font-medium text-slate-400">Macro blocos e divisão de componentes.</p>
        </div>

        <div className="mt-6 rounded-2xl bg-slate-50 border border-slate-100 px-4 py-3 text-center text-xs font-semibold text-slate-500 flex items-center justify-center gap-2">
          <Lock size={13} className="text-slate-400 shrink-0" /> Autentique-se para acessar o portal de arquitetura.
        </div>

        <form onSubmit={submit} className="mt-5 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Usuário</span>
            <input
              autoFocus
              autoComplete="username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Senha</span>
            <input
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
            />
          </label>
          {error && (
            <div role="alert" className="p-3 bg-rose-50 border border-rose-100 text-rose-600 text-[11px] font-bold rounded-xl">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={busy || !form.username || !form.password}
            className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-black text-[10px] uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-indigo-100 flex items-center justify-center gap-2"
          >
            {busy && <Loader2 size={14} className="animate-spin" />} Acessar portal
          </button>
        </form>
      </div>
    </div>
  );
};
