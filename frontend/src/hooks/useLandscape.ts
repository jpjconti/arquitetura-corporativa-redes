/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { LandscapeData, Tool, Category, Group, LandscapeSettings, Tag, UseCase } from '../types';
import { initialData } from '../data/initialData';
import { fetchLandscapeData, saveLandscapeData, fetchImageByRef, fetchC4DiagramJson } from '../services/api';
import { canWrite } from '../services/auth';
import { ApiError } from '../services/http';

export function useLandscape() {
  const [data, setData] = useState<LandscapeData>(initialData);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [isLocalFallback, setIsLocalFallback] = useState(false);

  // In-memory reference of the last saved state string to prevent redundant writes
  const lastSavedDataStringRef = useRef<string>(JSON.stringify(initialData));

  const setImageDataUrl = (refId: string, dataUrl: string) => {
    setData((prev) => {
      let updated = { ...prev };
      let changed = false;
      if (refId === 'e2e_main') {
        if (updated.settings.e2eImageUrl !== dataUrl) {
          updated = {
            ...updated,
            settings: { ...updated.settings, e2eImageUrl: dataUrl }
          };
          changed = true;
        }
      } else if (refId === 'e2e_c4_json') {
        if (updated.settings.e2eDiagramJson !== dataUrl) {
          updated = {
            ...updated,
            settings: { ...updated.settings, e2eDiagramJson: dataUrl }
          };
          changed = true;
        }
      } else if (refId.startsWith('group_')) {
        const groupId = refId.replace('group_', '');
        const groupIndex = updated.groups.findIndex(g => g.id === groupId);
        if (groupIndex !== -1 && updated.groups[groupIndex].imageUrl !== dataUrl) {
          const updatedGroups = [...updated.groups];
          updatedGroups[groupIndex] = { ...updatedGroups[groupIndex], imageUrl: dataUrl };
          updated = { ...updated, groups: updatedGroups };
          changed = true;
        }
      } else if (refId.startsWith('usecase_')) {
        const useCaseId = refId.replace('usecase_', '');
        const useCaseIndex = (updated.useCases || []).findIndex(uc => uc.id === useCaseId);
        if (useCaseIndex !== -1 && updated.useCases![useCaseIndex].imageUrl !== dataUrl) {
          const updatedUseCases = [...(updated.useCases || [])];
          updatedUseCases[useCaseIndex] = { ...updatedUseCases[useCaseIndex], imageUrl: dataUrl };
          updated = { ...updated, useCases: updatedUseCases };
          changed = true;
        }
      }
      if (changed) {
        lastSavedDataStringRef.current = JSON.stringify(updated);
      }
      return updated;
    });
  };

  // Load data path: check local unsynced or attempt servidor fetch
  useEffect(() => {
    const loadData = async () => {
      const hasLocalUnsynced = localStorage.getItem("boxinbox_has_unsynced_changes") === "true";
      
      const loadLocalFallback = (errorMsg: string | null = null) => {
        try {
          const localRaw = localStorage.getItem("boxinbox_landscape_fallback");
          if (localRaw) {
            const localData = JSON.parse(localRaw);
            console.log("[Fallback] Loading local fallback copy from localStorage:", localData);
            setData(localData);
            lastSavedDataStringRef.current = JSON.stringify(localData);
            setIsLocalFallback(true);
          } else {
            console.log("[Fallback] No local fallback found. Loading initial schema.");
            setData(initialData);
            lastSavedDataStringRef.current = JSON.stringify(initialData);
          }
        } catch (localErr) {
          console.error("[Fallback] Failed to parse local storage fallback:", localErr);
          setData(initialData);
          lastSavedDataStringRef.current = JSON.stringify(initialData);
        }
        if (errorMsg) {
          setDbError(errorMsg);
        }
        setIsLoaded(true);
      };

      if (hasLocalUnsynced) {
        console.log("[Load] User has unsynced local edits from a previous session. Prioritizing local fallback copy to prevent losing progress.");
        loadLocalFallback("unsynced-local-changes");
        return;
      }

      try {
        console.log("[Load] Fetching landscape architecture from servidor...");
        const serverData = await fetchLandscapeData();
        if (serverData) {
          const result = { ...initialData, ...serverData };
          if (serverData.settings) {
            result.settings = { ...initialData.settings, ...serverData.settings };
          }
          result.groups = Array.isArray(serverData.groups) ? serverData.groups : initialData.groups;
          result.categories = Array.isArray(serverData.categories) ? serverData.categories : initialData.categories;
          result.tools = Array.isArray(serverData.tools) ? serverData.tools : initialData.tools;
          result.tags = Array.isArray(serverData.tags) ? serverData.tags : initialData.tags;
          result.useCases = Array.isArray(serverData.useCases) ? serverData.useCases : (initialData.useCases || []);
          
          setData(result);
          lastSavedDataStringRef.current = JSON.stringify(result);
          // Keep the local fallback up to date with the latest healthy cloud copy
          localStorage.setItem("boxinbox_landscape_fallback", JSON.stringify(result));
          localStorage.removeItem("boxinbox_has_unsynced_changes");
          console.log("[Load] Successfully synchronized and loaded cloud configuration.");
        } else {
          console.log("[Load] No existing servidor database documents. Keeping default core.");
          localStorage.setItem("boxinbox_landscape_fallback", JSON.stringify(initialData));
          lastSavedDataStringRef.current = JSON.stringify(initialData);
        }
        setDbError(null);
        setIsLoaded(true);
      } catch (e: any) {
        const errorString = String(e?.message || e);
        console.error("[Load] Failed to reach servidor server:", errorString);
        
        loadLocalFallback("loading-error");
      }
    };
    loadData();
  }, []);

  // Lazily fetch E2E main diagram in the background once metadata loads to ensure fast initial page load
  useEffect(() => {
    if (!isLoaded) return;
    if (data.settings?.e2eImageUrl === "ref:e2e_main") {
      console.log("[LazyLoad] Main E2E diagram reference detected. Preloading in the background...");
      fetchImageByRef("e2e_main").then((dataUrl) => {
        if (dataUrl) {
          console.log("[LazyLoad] Main E2E diagram preloaded successfully.");
          setImageUrlInState("e2e_main", dataUrl);
        }
      });
    }
  }, [isLoaded, data.settings?.e2eImageUrl]);

  // Lazily fetch C4 diagram JSON when stored as a server asset reference
  useEffect(() => {
    if (!isLoaded) return;
    if (data.settings?.e2eDiagramJson === "ref:e2e_c4_json") {
      console.log("[LazyLoad] C4 diagram JSON reference detected. Loading from server...");
      fetchC4DiagramJson().then((content) => {
        if (content) {
          console.log("[LazyLoad] C4 diagram JSON loaded successfully.");
          setImageUrlInState("e2e_c4_json", content);
        }
      });
    }
  }, [isLoaded, data.settings?.e2eDiagramJson]);

  const setImageUrlInState = (refId: string, dataUrl: string) => {
    setImageDataUrl(refId, dataUrl);
  };

  // Sync state to LocalStorage on every single modification to ensure they are safe no matter what
  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem("boxinbox_landscape_fallback", JSON.stringify(data));
    } catch (e) {
      console.warn("[LocalCache] Failed to update localStorage fallback copy:", e);
    }
  }, [data, isLoaded]);

  // Gravação automática (RF-178): uma por vez. Uma edição feita durante a gravação espera ela terminar e
  // vai na seguinte, já com a revisão nova — duas gravações da mesma aba nunca conflitam entre si.
  const dataRef = useRef(data);
  dataRef.current = data;
  const savingRef = useRef(false);
  const conflictRef = useRef(false);
  const failuresRef = useRef(0);
  const timerRef = useRef<number | undefined>(undefined);

  const scheduleSave = (ms: number) => {
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(saveNow, ms);
  };

  const saveNow = async () => {
    if (savingRef.current || conflictRef.current || !canWrite()) return;
    const snapshot = dataRef.current;
    const text = JSON.stringify(snapshot);
    if (text === lastSavedDataStringRef.current) return;
    savingRef.current = true;
    setIsSyncing(true);
    // Até a gravação terminar, recarregar a página usa a cópia local
    localStorage.setItem("boxinbox_has_unsynced_changes", "true");
    try {
      await saveLandscapeData(snapshot);
      lastSavedDataStringRef.current = text;
      failuresRef.current = 0;
      setDbError(null);
      setIsLocalFallback(false);
      if (JSON.stringify(dataRef.current) === text) localStorage.removeItem("boxinbox_has_unsynced_changes");
      else scheduleSave(1000);
    } catch (e: any) {
      const message = String(e?.message || e);
      console.error("[servidor] Falha ao gravar; as mudanças continuam neste navegador.", message);
      setIsLocalFallback(true);
      if (message.startsWith("conflict")) {
        conflictRef.current = true; // quem decide é a pessoa; não insiste a cada edição
        setDbError("conflict");
      } else {
        // Falha passageira: tenta de novo sozinho e só avisa a partir da terceira
        const transient = !(e instanceof ApiError) || e.status >= 500 || e.status === 429;
        failuresRef.current += 1;
        if (!transient || failuresRef.current > 2) setDbError("write-error");
        if (transient) scheduleSave(Math.min(30000, 1000 * 2 ** failuresRef.current));
      }
    } finally {
      savingRef.current = false;
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (!isLoaded || conflictRef.current || !canWrite()) return;
    if (JSON.stringify(data) === lastSavedDataStringRef.current) return;
    scheduleSave(1000);
  }, [data, isLoaded]);

  /** conflito real: grava o que está na tela por cima da versão do servidor */
  const keepLocalVersion = async () => {
    try {
      await fetchLandscapeData(); // atualiza a revisão de base
    } catch {
      return; // sem servidor: o aviso continua na tela
    }
    conflictRef.current = false;
    lastSavedDataStringRef.current = "";
    setDbError(null);
    saveNow();
  };

  /** conflito real: descarta o que está na tela e carrega a versão do servidor */
  const useServerVersion = () => {
    localStorage.removeItem("boxinbox_has_unsynced_changes");
    window.location.reload();
  };

  const refreshData = async () => {
    setIsSyncing(true);
    try {
      window.clearTimeout(timerRef.current);
      while (savingRef.current) await new Promise((r) => setTimeout(r, 100));
      window.clearTimeout(timerRef.current);
      console.log('Manually refreshing landscape data from servidor...');
      const serverData = await fetchLandscapeData();
      if (serverData) {
        const result = { ...initialData, ...serverData };
        if (serverData.settings) {
          result.settings = { ...initialData.settings, ...serverData.settings };
        }
        result.groups = Array.isArray(serverData.groups) ? serverData.groups : initialData.groups;
        result.categories = Array.isArray(serverData.categories) ? serverData.categories : initialData.categories;
        result.tools = Array.isArray(serverData.tools) ? serverData.tools : initialData.tools;
        result.tags = Array.isArray(serverData.tags) ? serverData.tags : initialData.tags;
        result.useCases = Array.isArray(serverData.useCases) ? serverData.useCases : (initialData.useCases || []);
        
        setData(result);
        lastSavedDataStringRef.current = JSON.stringify(result);
        localStorage.removeItem("boxinbox_has_unsynced_changes");
        conflictRef.current = false;
        failuresRef.current = 0;
        setDbError(null);
        console.log('Successfully refreshed data from servidor');
      }
    } catch (e) {
      console.error('Failed to manually refresh landscape data from servidor.', e);
    } finally {
      setIsSyncing(false);
    }
  };

  const updateSettings = (settings: Partial<LandscapeSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...settings },
    }));
  };

  const addGroup = (group: Omit<Group, 'id'>) => {
    const newGroup = { ...group, id: `g_${Date.now()}` };
    setData((prev) => ({ ...prev, groups: [...prev.groups, newGroup] }));
  };

  const updateGroup = (id: string, group: Partial<Group>) => {
    setData((prev) => ({
      ...prev,
      groups: prev.groups.map((g) => (g.id === id ? { ...g, ...group } : g)),
    }));
  };

  const deleteGroup = (id: string) => {
    setData((prev) => ({
      ...prev,
      groups: prev.groups.filter((g) => g.id !== id),
      categories: prev.categories.filter((c) => c.groupId !== id),
      tools: prev.tools.filter((t) => {
        const cat = prev.categories.find(c => c.id === t.categoryId);
        return cat?.groupId !== id;
      })
    }));
  };

  const moveGroup = (id: string, direction: 'up' | 'down') => {
    setData((prev) => {
      const index = prev.groups.findIndex((g) => g.id === id);
      if (index === -1) return prev;
      if (direction === 'up' && index === 0) return prev;
      if (direction === 'down' && index === prev.groups.length - 1) return prev;

      const newGroups = [...prev.groups];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      [newGroups[index], newGroups[targetIndex]] = [newGroups[targetIndex], newGroups[index]];

      return { ...prev, groups: newGroups };
    });
  };

  const addUseCase = (useCase: Omit<UseCase, 'id'>) => {
    const newUseCase = { ...useCase, id: `uc_${Date.now()}` };
    setData((prev) => ({ ...prev, useCases: [...(prev.useCases || []), newUseCase] }));
  };

  const updateUseCase = (id: string, useCase: Partial<UseCase>) => {
    setData((prev) => ({
      ...prev,
      useCases: (prev.useCases || []).map((uc) => (uc.id === id ? { ...uc, ...useCase } : uc)),
    }));
  };

  const deleteUseCase = (id: string) => {
    setData((prev) => ({
      ...prev,
      useCases: (prev.useCases || []).filter((uc) => uc.id !== id),
    }));
  };

  const moveUseCase = (id: string, direction: 'up' | 'down') => {
    setData((prev) => {
      const useCases = prev.useCases || [];
      const index = useCases.findIndex((uc) => uc.id === id);
      if (index === -1) return prev;
      if (direction === 'up' && index === 0) return prev;
      if (direction === 'down' && index === useCases.length - 1) return prev;

      const newUseCases = [...useCases];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      [newUseCases[index], newUseCases[targetIndex]] = [newUseCases[targetIndex], newUseCases[index]];

      return { ...prev, useCases: newUseCases };
    });
  };

  const addCategory = (category: Omit<Category, 'id'>) => {
    const newCategory = { ...category, id: `c_${Date.now()}` };
    setData((prev) => ({ ...prev, categories: [...prev.categories, newCategory] }));
  };

  const updateCategory = (id: string, category: Partial<Category>) => {
    setData((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === id ? { ...c, ...category } : c)),
    }));
  };

  const deleteCategory = (id: string) => {
    setData((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== id),
      tools: prev.tools.filter((t) => t.categoryId !== id)
    }));
  };

  const addTool = (tool: Omit<Tool, 'id'>) => {
    const newTool = { 
      ...tool, 
      id: `t_${Date.now()}`,
      tagIds: tool.tagIds ?? []
    };
    setData((prev) => ({ ...prev, tools: [...prev.tools, newTool] }));
  };

  const updateTool = (id: string, tool: Partial<Tool>) => {
    setData((prev) => ({
      ...prev,
      tools: prev.tools.map((t) => (t.id === id ? { ...t, ...tool } : t)),
    }));
  };

  const deleteTool = (id: string) => {
    setData((prev) => ({
      ...prev,
      tools: prev.tools.filter((t) => t.id !== id),
    }));
  };

  /** substitui o documento inteiro (editor do desenho); o salvamento automático grava */
  const replaceData = (next: LandscapeData) => setData(next);

  const importData = (json: string) => {
    try {
      const parsed = JSON.parse(json);
      if (!parsed.tags) parsed.tags = [];
      setData(parsed);
    } catch (e) {
      console.error('Failed to import data', e);
    }
  };

  const addTag = (tag: Omit<Tag, 'id'>) => {
    const newTag = { ...tag, id: `tag_${Date.now()}` };
    setData((prev) => ({ ...prev, tags: [...prev.tags, newTag] }));
  };

  const updateTag = (id: string, tag: Partial<Tag>) => {
    setData((prev) => ({
      ...prev,
      tags: prev.tags.map((t) => (t.id === id ? { ...t, ...tag } : t)),
    }));
  };

  const deleteTag = (id: string) => {
    setData((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t.id !== id),
      tools: prev.tools.map(tool => ({
        ...tool,
        tagIds: tool.tagIds?.filter(tid => tid !== id)
      }))
    }));
  };

  const resetData = async () => {
    if (confirm('Deseja realmente apagar todos os dados e restaurar o padrão?')) {
      setData(initialData);
      lastSavedDataStringRef.current = JSON.stringify(initialData);
      try {
        await saveLandscapeData(initialData);
        console.log('Data reset on servidor');
      } catch (e) {
        console.error('Failed to reset data on servidor', e);
      }
    }
  };

  return {
    data,
    replaceData,
    isLoaded,
    isSyncing,
    dbError,
    isLocalFallback,
    addGroup,
    updateGroup,
    deleteGroup,
    addCategory,
    updateCategory,
    deleteCategory,
    addTool,
    updateTool,
    deleteTool,
    moveGroup,
    updateSettings,
    importData,
    resetData,
    addTag,
    updateTag,
    deleteTag,
    addUseCase,
    updateUseCase,
    deleteUseCase,
    moveUseCase,
    refreshData,
    keepLocalVersion,
    useServerVersion,
    setImageDataUrl,
  };
}
