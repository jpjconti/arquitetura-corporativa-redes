/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Geração de descrição e ícone por IA. A chave fica no servidor; o navegador só chama a API. */

import { api } from "./http";

export async function generateToolDetails(toolName: string): Promise<{ description: string; website: string } | null> {
  try {
    return await api("/api/ai/tool-details", { method: "POST", json: { name: toolName } });
  } catch (error) {
    console.error("Erro ao gerar detalhes do sistema:", error);
    return null;
  }
}

export async function generateToolIcon(toolName: string): Promise<string | null> {
  try {
    const { dataUrl } = await api<{ dataUrl: string | null }>("/api/ai/tool-icon", { method: "POST", json: { name: toolName } });
    return dataUrl;
  } catch (error) {
    console.error("Erro ao gerar ícone:", error);
    return null;
  }
}
