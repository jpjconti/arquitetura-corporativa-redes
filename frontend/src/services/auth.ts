/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { api } from "./http";

export type Role = "admin" | "editor" | "viewer";
export interface CurrentUser { id: number; username: string; name: string; role: Role }

let current: CurrentUser | null = null;

export const getCurrentUser = () => current;
export const setCurrentUser = (u: CurrentUser | null) => { current = u; };
/** Editor e admin podem gravar; viewer só lê. */
export const canWrite = (u: CurrentUser | null = current) => !!u && (u.role === "editor" || u.role === "admin");
export const isAdmin = (u: CurrentUser | null = current) => u?.role === "admin";

export const fetchMe = () => api<CurrentUser>("/api/auth/me");
export const login = (username: string, password: string) =>
  api<CurrentUser>("/api/auth/login", { method: "POST", json: { username, password } });
export const logout = () => api("/api/auth/logout", { method: "POST" });
export const changePassword = (current_password: string, new_password: string) =>
  api("/api/auth/password", { method: "POST", json: { current_password, new_password } });

export const ROLE_LABEL: Record<Role, string> = { admin: "Administrador", editor: "Editor", viewer: "Leitura" };
