/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { LandscapeData, Tool, Category, Group, LandscapeSettings, Tag, UseCase } from '../types';
import { initialData } from '../data/initialData';
import { fetchLandscapeData, saveLandscapeData, fetchImageByRef, fetchC4DiagramJson } from '../services/api';
import { canWrite } from '../services/auth';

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

  // Save data to servidor on change with progressive fallback
  const syncToservidor = async (currentData: LandscapeData) => {
    if (!isLoaded) return;
    const isAuth = canWrite();
    if (!isAuth) return;

    setIsSyncing(true);
    try {
      await saveLandscapeData(currentData);
      console.log("[servidor] Changes saved to the server.");
      
      // Update our database string reference, so subsequent edits are detected from this point
      lastSavedDataStringRef.current = JSON.stringify(currentData);

      localStorage.removeItem("boxinbox_has_unsynced_changes");
      setDbError(null);
      setIsLocalFallback(false);
    } catch (e: any) {
      const errorString = String(e?.message || e);
      console.error("[servidor] Database write failed. Retaining modifications locally.", errorString);
      
      // Mark as unsynced so that reload uses this local copy as source of truth
      localStorage.setItem("boxinbox_has_unsynced_changes", "true");
      setIsLocalFallback(true);

      setDbError(errorString.startsWith("conflict") ? "conflict" : "write-error");
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (!isLoaded) return;
    const isAuth = canWrite();
    if (!isAuth) return;

    // Check if the current state is identical to our last fetched/cached cloud state representation
    const currentString = JSON.stringify(data);
    if (currentString === lastSavedDataStringRef.current) {
      console.log("[Sync] Data is identical to last known healthy state. Skipping write to avoid quota consumer waste.");
      return;
    }

    const timer = setTimeout(() => {
      // Mark as unsynced until the actual write completes successfully
      localStorage.setItem("boxinbox_has_unsynced_changes", "true");
      syncToservidor(data);
    }, 1000);
    return () => clearTimeout(timer);
  }, [data, isLoaded]);

  const refreshData = async () => {
    setIsSyncing(true);
    try {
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
      tagIds: tool.tagIds ?? data.tags.map(t => t.id)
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

  const exportToCSV = () => {
    const headers = ['Group', 'Group Description', 'Group Size', 'Category', 'Category Description', 'Category Size', 'Tool Name', 'Website', 'Description', 'Tags'];
    const rows: string[][] = [];

    // Master Export: Iterate through the entire structure to ensure everything is captured
    data.groups.forEach(group => {
      const gCategories = data.categories.filter(c => c.groupId === group.id);
      
      if (gCategories.length === 0) {
        // Empty Group
        rows.push([group.title, group.description || '', (group.size || 3).toString(), '', '', '', '', '', '', '']);
        return;
      }

      gCategories.forEach(cat => {
        const catTools = data.tools.filter(t => t.categoryId === cat.id);
        
        if (catTools.length === 0) {
          // Category without tools
          rows.push([group.title, group.description || '', (group.size || 3).toString(), cat.title, cat.description || '', (cat.size || 3).toString(), '', '', '', '']);
          return;
        }

        catTools.forEach(tool => {
          const toolTags = tool.tagIds?.map(tid => data.tags.find(t => t.id === tid)?.name).filter(Boolean).join(', ');
          rows.push([
            group.title,
            group.description || '',
            (group.size || 3).toString(),
            cat.title,
            cat.description || '',
            (cat.size || 3).toString(),
            tool.name,
            tool.website || '',
            tool.description || '',
            toolTags || ''
          ]);
        });
      });
    });

    const csvContent = [headers.join(','), ...rows.map(row => row.map(field => {
      const val = (field || '').toString().trim();
      return `"${val.replace(/"/g, '""')}"`;
    }).join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `landscape_export_${Date.now()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const importFromCSV = (csvText: string) => {
    // Remove BOM and normalize line endings
    const cleanCsv = csvText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    const lines = cleanCsv.split('\n');
    if (lines.length < 2) return;

    const capitalize = (str: string) => {
      if (!str) return '';
      return str.trim().charAt(0).toUpperCase() + str.trim().slice(1);
    };
    
    // Simple CSV parser that detects delimiter
    const parseCSVRow = (row: string) => {
      const result = [];
      let current = '';
      let inQuotes = false;
      // Detect delimiter: use semicolon if found in header, otherwise default to comma
      const delimiter = lines[0].includes(';') ? ';' : ',';
      
      for (let i = 0; i < row.length; i++) {
        const char = row[i];
        if (char === '"') {
          if (inQuotes && row[i+1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === delimiter && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    const newGroups = [...data.groups];
    const newCategories = [...data.categories];
    const newTools = [...data.tools];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      const rowData = parseCSVRow(line);
      
      let rawGroupName, rawGroupDesc, rawGroupSize, rawCatName, rawCatDesc, rawCatSize, rawToolName, rawWebsite, rawDesc, rawTagNames;
      
      // Determine format based on number of columns
      if (rowData.length >= 10) {
        [rawGroupName, rawGroupDesc, rawGroupSize, rawCatName, rawCatDesc, rawCatSize, rawToolName, rawWebsite, rawDesc, rawTagNames] = rowData;
      } else if (rowData.length >= 8) {
        [rawGroupName, rawGroupDesc, rawCatName, rawCatDesc, rawToolName, rawWebsite, rawDesc, rawTagNames] = rowData;
        rawGroupSize = '3';
        rawCatSize = '3';
      } else {
        [rawGroupName, rawCatName, rawToolName, rawWebsite, rawDesc, rawTagNames] = rowData;
        rawGroupDesc = '';
        rawGroupSize = '3';
        rawCatDesc = '';
        rawCatSize = '3';
      }
      
      const groupName = capitalize(rawGroupName || '');
      const groupDesc = capitalize(rawGroupDesc || '');
      const groupSize = parseInt(rawGroupSize || '3') as 1 | 2 | 3;
      const catName = capitalize(rawCatName || '');
      const catDesc = capitalize(rawCatDesc || '');
      const catSize = parseInt(rawCatSize || '3') as 1 | 2 | 3;
      const toolName = capitalize(rawToolName || '');
      const website = rawWebsite || '';
      const desc = capitalize(rawDesc || '');
      const tagNames = rawTagNames || '';

      if (!groupName) continue;

      let group = newGroups.find(g => g.title === groupName);
      if (!group) {
        group = { id: `g_${Date.now()}_${i}`, title: groupName, description: groupDesc, size: groupSize };
        newGroups.push(group);
      } else {
        if (groupDesc && !group.description) group.description = groupDesc;
        if (rawGroupSize && group.size === 3) group.size = groupSize;
      }

      if (!catName) continue;

      let category = newCategories.find(c => c.title === catName && c.groupId === group?.id);
      if (!category) {
        category = { id: `c_${Date.now()}_${i}`, title: catName, description: catDesc, groupId: group.id, size: catSize };
        newCategories.push(category);
      } else {
        if (catDesc && !category.description) category.description = catDesc;
        if (rawCatSize && category.size === 3) category.size = catSize;
      }

      if (!toolName) continue;

      // Check if tool already exists in this category to avoid duplicates
      const existingTool = newTools.find(t => t.name === toolName && t.categoryId === category.id);
      if (existingTool) continue;

      const tagIds = tagNames ? tagNames.split(',').map(name => {
        const trimmed = name.trim();
        const existingTag = data.tags.find(t => t.name === trimmed);
        return existingTag?.id;
      }).filter(Boolean) as string[] : [];

      newTools.push({
        id: `t_${Date.now()}_${i}`,
        name: toolName,
        website,
        description: desc,
        categoryId: category.id,
        tagIds: tagIds.length > 0 ? tagIds : data.tags.map(t => t.id)
      });
    }

    const updatedData = {
      ...data,
      groups: newGroups,
      categories: newCategories,
      tools: newTools
    };

    setData(updatedData);
    console.log('Import successful. New data state prepared.');

    const isAuth = canWrite();
    if (isAuth) {
      console.log('User is authenticated, syncing to servidor now...');
      syncToservidor(updatedData);
      alert('Importação concluída! Os dados foram salvos no servidor.');
    } else {
      alert('Importação carregada só nesta tela: seu perfil é somente leitura, nada foi salvo.');
    }
  };

  return {
    data,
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
    exportToCSV,
    importFromCSV,
    resetData,
    addTag,
    updateTag,
    deleteTag,
    addUseCase,
    updateUseCase,
    deleteUseCase,
    moveUseCase,
    refreshData,
    setImageDataUrl,
  };
}
