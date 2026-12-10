/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Persistência via API do monolito (FastAPI + Postgres).
 *
 * Substitui o antigo services/firebase.ts mantendo as mesmas funções exportadas, para que
 * useLandscape e os componentes não precisem mudar de contrato:
 *   fetchLandscapeData, saveLandscapeData, fetchImageByRef, fetchC4DiagramJson.
 * Imagens e o JSON do construtor C4 continuam referenciados por `ref:<id>` e gravados à parte.
 */

import { LandscapeData } from "../types";
import { ApiError, api } from "./http";

/** Revisão do cadastro no servidor; enviada a cada gravação para detectar edições concorrentes. */
let currentRevision: number | null = null;
/** Identifica esta aba e a ordem dos envios: o servidor distingue repetição da própria aba de edição concorrente. */
const clientId = Math.random().toString(36).slice(2) + Date.now().toString(36);
let saveSeq = 0;
const assetCache: Record<string, string> = {};

async function putAsset(id: string, content: string) {
  if (assetCache[id] === content) return;
  await api(`/api/assets/${encodeURIComponent(id)}`, { method: "PUT", json: { content } });
  assetCache[id] = content;
}

export const fetchLandscapeData = async (): Promise<LandscapeData | null> => {
  const data = await api<LandscapeData & { revision?: number }>("/api/landscape");
  currentRevision = typeof data.revision === "number" ? data.revision : null;
  delete (data as any).revision;
  return data;
};

export const saveLandscapeData = async (data: LandscapeData) => {
  const copy: any = JSON.parse(JSON.stringify(data));
  delete copy.revision;
  const jobs: Promise<void>[] = [];

  const offload = (value: string | undefined, id: string) => {
    if (value && value.startsWith("data:")) {
      jobs.push(putAsset(id, value));
      return `ref:${id}`;
    }
    return value;
  };

  if (copy.settings) {
    copy.settings.e2eImageUrl = offload(copy.settings.e2eImageUrl, "e2e_main");
    const c4 = copy.settings.e2eDiagramJson;
    if (c4 && !c4.startsWith("ref:")) {
      jobs.push(putAsset("e2e_c4_json", c4));
      copy.settings.e2eDiagramJson = "ref:e2e_c4_json";
    }
  }
  for (const g of copy.groups || []) g.imageUrl = offload(g.imageUrl, `group_${g.id}`);
  for (const u of copy.useCases || []) u.imageUrl = offload(u.imageUrl, `usecase_${u.id}`);
  await Promise.all(jobs);

  const qs = `?clientId=${clientId}&seq=${++saveSeq}` + (currentRevision !== null ? `&baseRevision=${currentRevision}` : "");
  try {
    const report = await api<{ revision: number }>(`/api/landscape${qs}`, { method: "PUT", json: copy });
    currentRevision = report.revision;
    return report;
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) throw new Error("conflict: " + e.message);
    throw e;
  }
};

export const fetchImageByRef = async (refId: string): Promise<string | null> => {
  if (assetCache[refId]) return assetCache[refId];
  try {
    const { content } = await api<{ content: string }>(`/api/assets/${encodeURIComponent(refId)}`);
    assetCache[refId] = content;
    return content;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return "";
    console.error(`Falha ao buscar ${refId}:`, e);
    return null;
  }
};

export const fetchC4DiagramJson = async (): Promise<string | null> => {
  const content = await fetchImageByRef("e2e_c4_json");
  return content || null;
};

/* --- Planilha (RF-110 a RF-115) ----------------------------------------------------------- */

export interface ImportReport {
  format: "csv";
  rows: number;
  accentsFixed: Record<string, string>;
  accentsUnresolved: string[];
  duplicates: { line: number; layer: string; component: string; system: string }[];
  unknownColumns: string[];
  warnings: string[];
  removed: { groups: number; categories: number; tools: number; tags: number };
}
export interface ImportPreview { layers: number; components: number; systems: number; tags: number; report: ImportReport }
const asText = { "Content-Type": "text/plain" };
export const previewSheetImport = (text: string) =>
  api<ImportPreview>("/api/import/csv/preview", { method: "POST", body: text, headers: asText });
export const importSheet = (text: string) =>
  api<{ counts: Record<string, number> }>("/api/import/csv", { method: "POST", body: text, headers: asText });

/* --- Usuários (admin) --------------------------------------------------------------------- */

export interface UserRow { id: number; username: string; name: string; role: "admin" | "editor" | "viewer"; isActive: boolean; lastLoginAt: string | null }
export const listUsers = () => api<UserRow[]>("/api/users");
export const createUser = (u: { username: string; name: string; password: string; role: string }) =>
  api<UserRow>("/api/users", { method: "POST", json: u });
export const updateUser = (id: number, patch: Partial<{ name: string; role: string; is_active: boolean; password: string }>) =>
  api<UserRow>(`/api/users/${id}`, { method: "PATCH", json: patch });

/* --- Nova arquitetura (RF-130, admin) ------------------------------------------------------- */
export const resetArchitecture = () => api<{ ok: boolean }>("/api/admin/reset", { method: "POST", json: { confirm: "APAGAR TUDO" } });

/* --- Versões do desenho do mapa (admin, RF-155) ----------------------------------------- */

export interface MapVersionRow { id: number; comment: string; author: string | null; createdAt: string; elements: number; duplicate?: boolean }
export const listMapVersions = () => api<MapVersionRow[]>("/api/map/versions");
export const saveMapVersion = (comment: string, elements?: unknown[]) =>
  api<MapVersionRow>("/api/map/versions", { method: "POST", json: elements ? { comment, elements } : { comment } });
export const restoreMapVersion = (id: number) => api<{ restored: number; revision: number }>(`/api/map/versions/${id}/restore`, { method: "POST" });
