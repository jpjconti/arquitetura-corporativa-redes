/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from "react";
import {
  Search,
  Plus,
  Download,
  Upload,
  Edit2,
  Trash2,
  LayoutGrid,
  RotateCcw,
  Monitor,
  Menu,
  X,
  Info,
  ExternalLink,
  Sparkles,
  FileText,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Image,
  Lock,
  LogOut,
  LogIn,
  Workflow,
  Flame,
  Settings,
  Boxes,
  Network,
  Tag,
  Users,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useLandscape } from "./hooks/useLandscape";
import { Tool, Category, Group, ExportFormat, UseCase } from "./types";
import { cn } from "./lib/utils";
import { saveAs } from "file-saver";
import { generateToolDetails, generateToolIcon } from "./services/aiService";
import { canWrite, isAdmin, getCurrentUser, login as apiLogin, logout as apiLogout, ROLE_LABEL } from "./services/auth";
import { CodeTransferMenu } from "./components/CodeTransferMenu";
import { UsersPanel } from "./components/UsersPanel";
import { SankeyChart } from "./components/SankeyChart";
import { GroupSankeyChart } from "./components/GroupSankeyChart";
import { GroupHeatmap } from "./components/GroupHeatmap";
import { GroupComponents } from "./components/GroupComponents";
import { MermaidViewer } from "./components/MermaidViewer";
import { ExportButton } from "./components/ExportButton";
import { DocumentationView } from "./components/DocumentationView";
import { E2EArchitectureView } from "./components/E2EArchitectureView";
import { E2ELayerTree } from "./components/E2ELayerTree";
import { E2EModelEditor } from "./components/E2EModelEditor";
import { GroupArchitectureViewer } from "./components/GroupArchitectureViewer";
import { UseCaseViewer } from "./components/UseCaseViewer";
import { ImageUploader } from "./components/ImageUploader";
import { RagChatPanel } from "./components/RagChatPanel";

// --- Components ---

const ToolIcon = ({
  tool,
  size = "md",
}: {
  tool: Tool;
  size?: "sm" | "md" | "lg";
}) => {
  const containerClasses = cn(
    "flex items-center justify-center rounded-sm overflow-hidden bg-white border border-slate-200 shadow-sm",
    size === "sm" && "w-6 h-6 p-0.5",
    size === "md" && "w-10 h-10 p-1",
    size === "lg" && "w-16 h-16 p-2",
  );

  if (tool.logoUrl) {
    return (
      <div className={containerClasses}>
        <img
          src={tool.logoUrl}
          alt={tool.name}
          className="w-full h-full object-contain"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }

  // Placeholder based on first letter
  const firstLetter = tool.name.charAt(0).toUpperCase();
  const colors = [
    "bg-blue-500",
    "bg-indigo-500",
    "bg-purple-500",
    "bg-pink-500",
    "bg-red-500",
    "bg-orange-500",
    "bg-amber-500",
    "bg-yellow-500",
    "bg-emerald-500",
    "bg-teal-500",
    "bg-cyan-500",
    "bg-sky-500",
  ];
  const colorIndex = tool.name.length % colors.length;

  return (
    <div
      className={cn(
        containerClasses,
        colors[colorIndex],
        "text-white font-bold",
      )}
    >
      <span
        className={
          size === "sm"
            ? "text-[10px]"
            : size === "md"
              ? "text-base"
              : "text-2xl"
        }
      >
        {firstLetter}
      </span>
    </div>
  );
};

export default function App() {
  const {
    data,
    addTool,
    updateTool,
    deleteTool,
    addCategory,
    updateCategory,
    deleteCategory,
    addGroup,
    updateGroup,
    deleteGroup,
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
    isLoaded,
    isSyncing,
    refreshData,
    dbError,
    isLocalFallback,
    setImageDataUrl,
  } = useLandscape();

  const [isBannerDismissed, setIsBannerDismissed] = useState(false);

  useEffect(() => {
    if (data.settings.projectName) {
      document.title = data.settings.projectName;
    }
  }, [data.settings.projectName]);

  // Login real no servidor: editor e admin podem editar; leitura só visualiza.
  const isAuthenticated = canWrite();

  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [loginError, setLoginError] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Troca de conta (ex.: de leitura para editor) sem sair do portal
      await apiLogin(loginForm.username, loginForm.password);
      setLoginError("");
      window.location.reload();
    } catch (err: any) {
      setLoginError(err?.message || "Usuário ou senha incorretos.");
    }
  };

  const handleLogout = async () => {
    try { await apiLogout(); } finally { window.location.reload(); }
  };

  const getSpanClass = (size?: 1 | 2 | 3) => {
    return "col-span-6";
  };

  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"e2e" | "landscape" | "editor" | "documentation" | "tag" | "usecases">("e2e");
  
  const [isUseCasesOpen, setIsUseCasesOpen] = useState(false);
  const [selectedUseCaseId, setSelectedUseCaseId] = useState<string | null>(null);
  const [showUseCaseModal, setShowUseCaseModal] = useState<string | null>(null);

  const selectedUseCase = useMemo(() => {
    if (!selectedUseCaseId) return null;
    return (data.useCases || []).find((uc) => uc.id === selectedUseCaseId) || null;
  }, [selectedUseCaseId, data.useCases]);
  
  // New States for filtering
  const [activeTagIds, setActiveTagIds] = useState<Set<string>>(new Set());
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  // Use state to track collapsed/expanded status
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    new Set(),
  );
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    new Set(),
  );

  const [selectedToolId, setSelectedToolId] = useState<string | null>(null);
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);

  const handleSelectTag = (tagId: string | null) => {
    setSelectedTagId(tagId);
    if (tagId) {
      setViewMode("tag");
    }
  };

  // Modal states
  const [showToolModal, setShowToolModal] = useState<string | null>(null);
  const [showCatModal, setShowCatModal] = useState<string | null>(null);
  const [showGroupModal, setShowGroupModal] = useState<string | null>(null);
  const [showTagModal, setShowTagModal] = useState<string | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showUsersPanel, setShowUsersPanel] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => typeof window === "undefined" || window.innerWidth >= 768);
  const [isMacroCamadasOpen, setIsMacroCamadasOpen] = useState(true);
  const [isTagsOpen, setIsTagsOpen] = useState(false);
  const [categoryViewModes, setCategoryViewModes] = useState<Record<string, "table" | "sankey">>({});
  const [groupViewModes, setGroupViewModes] = useState<Record<string, "componentes" | "sankey" | "heatmap" | "architecture">>({});
  const [componentSubViewMode, setComponentSubViewMode] = useState<Record<string, "cards" | "list">>({});
  const [sidebarExpandedGroups, setSidebarExpandedGroups] = useState<Set<string>>(new Set());
  const [sidebarExpandedCategories, setSidebarExpandedCategories] = useState<Set<string>>(new Set());
  const [hasInitialCollapsed, setHasInitialCollapsed] = useState(false);

  const selectedTag = useMemo(() => {
    if (!selectedTagId) return null;
    return data.tags.find((t) => t.id === selectedTagId) || null;
  }, [selectedTagId, data.tags]);

  const matchingTools = useMemo(() => {
    if (!selectedTagId) return [];
    return data.tools.filter((t) => t.tagIds?.includes(selectedTagId));
  }, [selectedTagId, data.tools]);

  const groupedMatchingData = useMemo(() => {
    if (!selectedTagId || !selectedTag) return [];
    
    // Find unique categories of matching tools
    const matchedCategories = data.categories.filter((cat) => 
      matchingTools.some((tool) => tool.categoryId === cat.id)
    );

    // Find unique groups of those categories
    const matchedGroups = data.groups.filter((g) =>
      matchedCategories.some((cat) => cat.groupId === g.id)
    );

    return matchedGroups.map((group) => {
      const groupCategories = matchedCategories.filter((cat) => cat.groupId === group.id);
      return {
        ...group,
        categories: groupCategories.map((cat) => {
          const categoryTools = matchingTools.filter((tool) => tool.categoryId === cat.id);
          return {
            ...cat,
            tools: categoryTools,
          };
        }),
      };
    });
  }, [selectedTagId, selectedTag, data, matchingTools]);

  useEffect(() => {
    if (isLoaded && !hasInitialCollapsed && data.groups.length > 0) {
      setCollapsedGroups(new Set(data.groups.map(g => g.id)));
      setExpandedCategories(new Set());
      setHasInitialCollapsed(true);
    }
  }, [isLoaded, data.groups, hasInitialCollapsed]);



  const filteredTools = useMemo(() => {
    const s = search.toLowerCase();
    
    return data.tools.filter((t) => {
      // Tag Filter
      if (activeTagIds.size > 0) {
        const hasActiveTag = t.tagIds?.some(tid => activeTagIds.has(tid));
        if (!hasActiveTag) return false;
      }

      if (!s) return true;

      const nameMatch = t.name?.toLowerCase()?.includes(s);
      const descMatch = t.description?.toLowerCase()?.includes(s);
      if (nameMatch || descMatch) return true;

      const cat = data.categories.find((c) => c.id === t.categoryId);
      if (cat?.title?.toLowerCase()?.includes(s)) return true;
      if (cat?.description?.toLowerCase()?.includes(s)) return true;

      const group = data.groups.find((g) => g.id === cat?.groupId);
      if (group?.title?.toLowerCase()?.includes(s)) return true;

      // Tag matches
      if (
        t.tagIds?.some((tagId) => {
          const tag = data.tags.find((tag) => tag.id === tagId);
          return tag?.name?.toLowerCase()?.includes(s);
        })
      )
        return true;

      return false;
    });
  }, [data.tools, data.categories, data.groups, data.tags, search, activeTagIds]);

  const visibleGroups = useMemo(() => {
    let groups = data.groups;

    // Group Filter from Sidebar
    if (selectedGroupId) {
      groups = groups.filter(g => g.id === selectedGroupId);
    }

    const s = search.toLowerCase();
    const hasTagFilter = activeTagIds.size > 0;
    
    if (!s && !hasTagFilter) return groups;

    return groups.filter((g) => {
      // Group matches name/desc if searching
      if (s) {
        if (g.title?.toLowerCase().includes(s)) return true;
        if (g.description?.toLowerCase().includes(s)) return true;
      }

      // Any category inside matches or has filtered tools
      const groupCategories = data.categories.filter((c) => c.groupId === g.id);
      const hasMatchingCat = groupCategories.some((cat) => {
        if (s) {
          if (cat.title?.toLowerCase().includes(s)) return true;
          if (cat.description?.toLowerCase().includes(s)) return true;
        }
        // Any tool inside category matches current filters (search + tags)
        return filteredTools.some((t) => t.categoryId === cat.id);
      });

      return hasMatchingCat;
    });
  }, [data.groups, data.categories, filteredTools, search, selectedGroupId, activeTagIds]);

  // Auto-expand on search
  useEffect(() => {
    if (search.trim()) {
      const s = search.toLowerCase();

      // Auto-expand matching groups
      setCollapsedGroups((prev) => {
        const next = new Set(prev);
        visibleGroups.forEach((g) => next.delete(g.id));
        return next;
      });

      // Auto-expand matching categories
      setExpandedCategories((prev) => {
        const next = new Set(prev);
        data.categories.forEach((cat) => {
          const hasMatch =
            cat.title.toLowerCase().includes(s) ||
            (cat.description && cat.description.toLowerCase().includes(s)) ||
            filteredTools.some((t) => t.categoryId === cat.id);
          if (hasMatch) next.add(cat.id);
        });
        return next;
      });
    }
  }, [search, visibleGroups, filteredTools, data.categories]);

  const selectedTool = data.tools.find((t) => t.id === selectedToolId);

  const toggleGroupCollapse = (groupId: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
        // Also expand categories inside this group when expanding the group
        const groupCats = data.categories.filter(c => c.groupId === groupId);
        setExpandedCategories(prevCats => {
          const nextCats = new Set(prevCats);
          groupCats.forEach(c => nextCats.add(c.id));
          return nextCats;
        });
        // Load directly into componentes mode!
        setGroupViewModes((prevModes) => ({
          ...prevModes,
          [groupId]: "componentes",
        }));
      }
      else next.add(groupId);
      return next;
    });
  };

  const toggleCategoryExpand = (categoryId: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) next.delete(categoryId);
      else next.add(categoryId);
      return next;
    });
  };

  const toggleAllGroups = () => {
    // If anything is collapsed (group or category), expand everything.
    // Otherwise, collapse everything.
    const isEverythingExpanded = 
      collapsedGroups.size === 0 && 
      expandedCategories.size === data.categories.length;

    if (!isEverythingExpanded) {
      setCollapsedGroups(new Set());
      setExpandedCategories(new Set(data.categories.map(c => c.id)));
    } else {
      setCollapsedGroups(new Set(data.groups.map(g => g.id)));
      setExpandedCategories(new Set());
    }
  };

  const isAllGroupsCollapsed = collapsedGroups.size === data.groups.length;
  const isAnyGroupCollapsed = collapsedGroups.size > 0 || expandedCategories.size < data.categories.length;

  const toggleTagFilter = (tagId: string) => {
    setActiveTagIds(prev => {
      const next = new Set(prev);
      if (next.has(tagId)) next.delete(tagId);
      else next.add(tagId);
      return next;
    });
  };

  const clearTagFilters = () => setActiveTagIds(new Set());

  if (!isLoaded) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-slate-50 text-slate-800 font-sans select-none">
        <div className="flex flex-col items-center gap-5 max-w-sm text-center px-6">
          <div className="relative flex items-center justify-center w-16 h-16">
            <div className="absolute inset-0 border-4 border-indigo-100 rounded-full" />
            <div className="absolute inset-0 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            <Workflow className="text-indigo-600 absolute animate-pulse" size={24} />
          </div>
          <div className="space-y-2">
            <h2 className="text-sm font-black uppercase tracking-widest text-indigo-600">
              Carregando Arquitetura de Redes
            </h2>
            <p className="text-xs text-slate-500 font-semibold leading-relaxed">
              Buscando mapas estruturais, diagramas relacionais e microserviços atualizados...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-slate-50 font-sans text-slate-900 overflow-hidden">
      {dbError && !isBannerDismissed && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 shrink-0 z-30 transition-all shadow-sm">
          <div className="w-full px-4 py-2 sm:py-2.5 flex items-start sm:items-center justify-between gap-3 text-xs sm:text-[11px] md:text-xs">
            <div className="flex items-start sm:items-center gap-2.5">
              <div className="p-1 rounded bg-amber-100 text-amber-700 shrink-0 mt-0.5 sm:mt-0 flex items-center justify-center">
                <Info size={14} className="text-amber-800" />
              </div>
              <div className="leading-relaxed font-semibold text-slate-700">
                {dbError === "conflict" ? (
                  <>
                    <strong className="font-extrabold uppercase tracking-wide text-amber-800 mr-2 text-[10px] sm:text-[11px] bg-amber-200/40 px-1.5 py-0.5 rounded">Edição concorrente:</strong>
                    Outra pessoa salvou o cadastro enquanto você editava. Suas alterações estão guardadas neste navegador; recarregue a página para ver a versão atual antes de editar de novo.
                  </>
                ) : dbError === "unsynced-local-changes" ? (
                  <>
                    <strong className="font-extrabold uppercase tracking-wide text-amber-800 mr-2 text-[10px] sm:text-[11px] bg-amber-200/40 px-1.5 py-0.5 rounded">Edições locais pendentes:</strong>
                    Há alterações salvas neste navegador que ainda não chegaram ao servidor. Elas serão enviadas na próxima edição.
                  </>
                ) : (
                  <>
                    <strong className="font-extrabold uppercase tracking-wide text-amber-800 mr-2 text-[10px] sm:text-[11px] bg-amber-200/40 px-1.5 py-0.5 rounded">Servidor indisponível:</strong>
                    Não foi possível falar com o servidor. As alterações recentes estão guardadas neste navegador e serão enviadas quando a conexão voltar.
                  </>
                )}
              </div>
            </div>
            <button
              onClick={() => setIsBannerDismissed(true)}
              className="p-1 hover:bg-amber-100 rounded-md text-amber-700 hover:text-amber-900 shrink-0 transition-colors"
              title="Dispensar aviso"
            >
              <X size={14} className="stroke-[2.5]" />
            </button>
          </div>
        </div>
      )}

      {/* Top Header */}
      <header className="min-h-[3.5rem] py-2 sm:py-0 sm:h-14 bg-white border-b border-slate-200 flex flex-col sm:flex-row items-center justify-between px-3 md:px-6 shrink-0 z-20 shadow-sm gap-2 sm:gap-4">
        {/* Top bar layer on mobile, brand section on desktop */}
        <div className="flex items-center justify-between w-full sm:w-auto shrink-0 gap-2">
          <div className="flex items-center gap-2 md:gap-3">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 -ml-2 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors"
            >
              <Menu size={20} />
            </button>
            <div
              className="flex items-center gap-2 md:gap-3 group/settings cursor-pointer select-none"
              onClick={() => {
                setSelectedGroupId(null);
                setSearch("");
                setCollapsedGroups(new Set(data.groups.map(g => g.id)));
                setExpandedCategories(new Set());
              }}
            >
              <div className={cn(
                "w-8 h-8 rounded flex items-center justify-center text-white shadow-md transition-colors shrink-0",
                data.settings.themeColor || "bg-indigo-600"
              )}>
                <LayoutGrid size={18} />
              </div>
              <div className="hidden sm:block">
                <h1 className="text-xs md:text-sm font-bold tracking-tight text-slate-800 leading-none group-hover/settings:text-indigo-600 transition-colors flex items-center gap-1.5 max-w-[140px] md:max-w-[200px] lg:max-w-[320px] truncate">
                  {data.settings.projectName}
                </h1>
                <p className="text-[9px] text-slate-400 font-bold uppercase mt-1 tracking-wider group-hover/settings:text-slate-600 transition-colors truncate max-w-[140px] md:max-w-[200px] lg:max-w-[320px]">
                  {data.settings.projectDescription}
                </p>
              </div>
            </div>
          </div>

          {/* Quick Action buttons (only visible here on mobile devices) */}
          <div className="flex sm:hidden items-center gap-1.5 shrink-0">
            <button
              onClick={() => setIsChatOpen(!isChatOpen)}
              className={cn(
                "flex items-center justify-center w-7 h-7 rounded-lg transition-all border",
                isChatOpen
                  ? "bg-slate-900 border-slate-950 text-white"
                  : "bg-indigo-50 border-indigo-100 text-indigo-700 hover:bg-indigo-100"
              )}
              title="Chat de Arquitetura RAG"
            >
              <Sparkles size={12} className={cn("text-indigo-600", isChatOpen && "text-indigo-400")} />
            </button>
            <CodeTransferMenu canImport={isAuthenticated} compact />
            <button
              onClick={() => {
                if (isAuthenticated) {
                  setViewMode(viewMode === "editor" ? "e2e" : "editor");
                } else {
                  setShowLoginModal(true);
                }
              }}
              className={cn(
                "flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold transition-all border",
                viewMode === "editor"
                  ? "bg-indigo-600 border-indigo-700 text-white shadow-sm"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50",
              )}
            >
              {viewMode === "editor" ? <Monitor size={12} /> : <Edit2 size={12} />}
              <span>{viewMode === "editor" ? "View" : "Edit"}</span>
            </button>
            
            {isAuthenticated ? (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    setEditingItem({ ...data.settings });
                    setShowSettingsModal(true);
                  }}
                  className="flex items-center justify-center w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 hover:border-indigo-100 transition-all shadow-sm"
                  title="Configurações do Projeto"
                >
                  <Settings size={12} />
                </button>
                <button
                  onClick={handleLogout}
                  className="flex items-center justify-center w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-450 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-100 transition-all shadow-sm"
                  title="Sair"
                >
                  <LogOut size={12} />
                </button>
              </div>
            ) : (
<>
              <button
                onClick={() => setShowLoginModal(true)}
                className="flex items-center justify-center w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-450 hover:text-indigo-600 hover:bg-indigo-50 hover:border-indigo-100 transition-all shadow-sm"
                title="Entrar com outra conta (perfil de edição)"
              >
                <LogIn size={12} />
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center justify-center w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-100 transition-all shadow-sm"
                title="Sair"
              >
                <LogOut size={12} />
              </button>
</>
            )}
          </div>
        </div>

        {/* Search bar is centered on desktop but takes full width below top row on mobile */}
        <div className="w-full sm:flex-1 flex justify-center items-center px-1 sm:px-4 min-w-0">
          <div className="relative w-full max-w-full sm:max-w-md lg:max-w-lg shrink-0 sm:shrink">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={13}
            />
            <input
              type="text"
              placeholder="Busque um nome de sistema ou funcionalidade"
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl text-xs placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 focus:outline-none transition-all shadow-sm font-medium text-slate-800"
              value={search}
              onChange={(e) => {
                const val = e.target.value;
                setSearch(val);
                if (val.trim() !== "") {
                  setViewMode("landscape");
                  setSelectedGroupId(null);
                }
              }}
            />
          </div>
        </div>

        {/* Desktop Header Actions (hidden under sm) */}
        <div className="hidden sm:flex items-center gap-2.5 md:gap-3 shrink-0">
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-100 bg-slate-50">
            <div className={cn(
              "w-2 h-2 rounded-full",
              !isLoaded ? "bg-amber-400 animate-pulse" : (dbError ? "bg-amber-500 animate-pulse" : (isSyncing ? "bg-indigo-500 animate-pulse" : "bg-emerald-500"))
            )} />
            <span className="text-[9px] font-black tracking-widest uppercase text-slate-500">
              {dbError ? "Cache local" : (isSyncing ? "Salvando..." : "Servidor ativo")}
            </span>
          </div>

          <div className="h-6 w-[1px] bg-slate-200 mx-1 hidden md:block" />

          <CodeTransferMenu canImport={isAuthenticated} />
          {isAdmin() && (
            <button
              onClick={() => setShowUsersPanel(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold bg-white border border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600 transition-all"
              title="Usuários e perfis"
            >
              <Users size={13} /> <span className="hidden lg:inline">Usuários</span>
            </button>
          )}
          <div className="hidden lg:flex flex-col items-end leading-tight px-1" title="Conta conectada">
            <span className="text-[10px] font-black text-slate-700 uppercase tracking-wide">{getCurrentUser()?.name || getCurrentUser()?.username}</span>
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{ROLE_LABEL[getCurrentUser()?.role || "viewer"]}</span>
          </div>

          <button
            onClick={() => setIsChatOpen(!isChatOpen)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border shadow-sm select-none",
              isChatOpen
                ? "bg-slate-900 border-slate-950 text-white"
                : "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-100 hover:border-indigo-200 animate-fade-in"
            )}
            title="Chat de Arquitetura RAG"
          >
            <Sparkles size={13} className={cn("text-indigo-600", isChatOpen && "text-indigo-400 animate-pulse")} />
            <span>RAG Chat</span>
          </button>

          <button
            onClick={() => {
              if (isAuthenticated) {
                setViewMode(viewMode === "editor" ? "e2e" : "editor");
              } else {
                setShowLoginModal(true);
              }
            }}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
              viewMode === "editor"
                ? "bg-indigo-600 text-white shadow-indigo-100 shadow-lg"
                : "bg-white border border-slate-200 hover:border-indigo-300 text-slate-600",
            )}
          >
            {viewMode === "editor" ? <Monitor size={14} /> : <Edit2 size={14} />}
            <span className="hidden sm:inline">{viewMode === "editor" ? "View" : "Edit"}</span>
          </button>
          
          {isAuthenticated ? (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  setEditingItem({ ...data.settings });
                  setShowSettingsModal(true);
                }}
                className="flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 hover:border-indigo-100 transition-all shadow-sm"
                title="Configurações do Projeto"
              >
                <Settings size={14} />
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-100 transition-all shadow-sm"
                title="Sair"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
<>
            <button
              onClick={() => setShowLoginModal(true)}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 hover:border-indigo-100 transition-all shadow-sm"
              title="Entrar com outra conta (perfil de edição)"
            >
              <LogIn size={14} />
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-100 transition-all shadow-sm"
              title="Sair"
            >
              <LogOut size={14} />
            </button>
</>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-hidden relative">
        <AnimatePresence mode="wait">
          {viewMode === "landscape" || viewMode === "documentation" || viewMode === "e2e" || viewMode === "tag" || viewMode === "usecases" ? (
            <motion.div
              key="landscape-or-docs-or-e2e-or-tag-or-usecases"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex h-full w-full relative"
            >
              {/* Sidebar Backdrop */}
              <AnimatePresence>
                {isSidebarOpen && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setIsSidebarOpen(false)}
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-30 md:hidden"
                  />
                )}
              </AnimatePresence>

              <aside className={cn(
                "fixed inset-y-0 left-0 w-72 bg-white border-r border-slate-200 flex flex-col z-40 transition-all duration-300 md:relative md:translate-x-0 md:z-auto",
                isSidebarOpen 
                  ? "translate-x-0 shadow-2xl md:w-64 md:opacity-100" 
                  : "-translate-x-full md:w-0 md:opacity-0 overflow-hidden md:border-r-0 shadow-none"
              )}>
                <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">Navegação</h3>
                  <button
                    onClick={() => setIsSidebarOpen(false)}
                    className="p-2 -mr-2 rounded-lg hover:bg-slate-50 md:hidden text-slate-400"
                  >
                    <X size={18} />
                  </button>
                </div>
                <nav className="flex-1 overflow-y-auto p-2 space-y-3">
                  {/* Visões Principais */}
                  <div className="space-y-1 mb-2 border-b border-slate-100 pb-2.5">
                    <button
                      onClick={() => {
                        setViewMode("e2e");
                        setSearch("");
                        if (window.innerWidth < 768) setIsSidebarOpen(false);
                      }}
                      className={cn(
                        "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all",
                        viewMode === "e2e"
                          ? "bg-slate-800 text-white shadow-sm font-extrabold"
                          : "text-slate-650 hover:bg-slate-50 hover:text-slate-900"
                      )}
                    >
                      <Workflow size={13} className={viewMode === "e2e" ? "text-indigo-400" : "text-slate-400"} />
                      <span>Arquitetura E2E</span>
                    </button>

                    <button
                      onClick={() => {
                        setViewMode("documentation");
                        setSearch("");
                        if (window.innerWidth < 768) setIsSidebarOpen(false);
                      }}
                      className={cn(
                        "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all",
                        viewMode === "documentation"
                          ? "bg-slate-800 text-white shadow-sm font-extrabold"
                          : "text-slate-650 hover:bg-slate-50 hover:text-slate-900"
                      )}
                    >
                      <FileText size={13} className={viewMode === "documentation" ? "text-indigo-400" : "text-slate-400"} />
                      <span>Documentação</span>
                    </button>
                  </div>

                  <div className="w-full flex items-center justify-between px-3 py-2">
                    <button
                      onClick={() => setIsMacroCamadasOpen(!isMacroCamadasOpen)}
                      className="flex-1 flex items-center justify-between text-left transition-all hover:bg-slate-50 text-slate-600 hover:text-slate-900 group/macro mr-2"
                    >
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        Macro Camadas
                      </span>
                      <div className="text-slate-400 group-hover/macro:text-indigo-600 transition-colors">
                        {isMacroCamadasOpen ? (
                          <ChevronDown size={14} />
                        ) : (
                          <ChevronRight size={14} />
                        )}
                      </div>
                    </button>
                    {selectedGroupId !== null && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedGroupId(null);
                          setCollapsedGroups(new Set(data.groups.map(g => g.id)));
                          setExpandedCategories(new Set());
                        }}
                        className="p-1.5 rounded-lg text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 transition-all flex items-center gap-1 shadow-sm select-none"
                        title="Ver todas as camadas (Limpar Filtros)"
                      >
                        <RotateCcw size={11} className="text-indigo-600 animate-pulse" />
                        <span className="text-[9px] uppercase tracking-wider font-extrabold pr-0.5">Todas</span>
                      </button>
                    )}
                  </div>

                  <AnimatePresence initial={false}>
                    {isMacroCamadasOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden space-y-1 pl-1"
                      >
                        {viewMode === "e2e" ? (
                          <E2ELayerTree onPick={() => { if (window.innerWidth < 768) setIsSidebarOpen(false); }} />
                        ) : (
                        <>
                        {data.groups.map(group => {
                          const groupCategories = data.categories.filter(c => c.groupId === group.id);
                          const isGroupExpanded = sidebarExpandedGroups.has(group.id);

                          return (
                            <div key={group.id} className="space-y-0.5">
                              <div
                                className={cn(
                                  "w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition-all group cursor-pointer",
                                  selectedGroupId === group.id 
                                    ? "bg-indigo-50 text-indigo-700 shadow-sm ring-1 ring-indigo-200" 
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                                )}
                                onClick={() => {
                                  setViewMode("landscape");
                                  setSelectedGroupId(group.id);
                                  
                                  setSidebarExpandedGroups(prev => {
                                    const next = new Set(prev);
                                    next.add(group.id);
                                    return next;
                                  });

                                  setCollapsedGroups(prev => {
                                    const next = new Set(prev);
                                    next.delete(group.id);
                                    return next;
                                  });
                                  
                                  const groupCats = data.categories.filter(c => c.groupId === group.id);
                                  setExpandedCategories(prevCats => {
                                    const nextCats = new Set(prevCats);
                                    groupCats.forEach(c => nextCats.add(c.id));
                                    return nextCats;
                                  });

                                  setGroupViewModes(prev => ({
                                    ...prev,
                                    [group.id]: "componentes"
                                  }));

                                  if (window.innerWidth < 768) setIsSidebarOpen(false);
                                }}
                              >
                                <div className="flex items-center gap-2 overflow-hidden flex-1">
                                  <div className={cn(
                                    "w-1.5 h-1.5 rounded-full shrink-0",
                                    selectedGroupId === group.id ? "bg-indigo-500" : "bg-slate-300 group-hover:bg-slate-400"
                                  )} />
                                  <span className="truncate">{group.title}</span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <span className="text-[9px] font-mono text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                                    {groupCategories.length}
                                  </span>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSidebarExpandedGroups(prev => {
                                        const next = new Set(prev);
                                        if (next.has(group.id)) next.delete(group.id);
                                        else next.add(group.id);
                                        return next;
                                      });
                                    }}
                                    className="p-1 hover:bg-slate-200/60 rounded text-slate-400 hover:text-slate-700"
                                  >
                                    {isGroupExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                                  </button>
                                </div>
                              </div>

                              {/* Categories under Group */}
                              <AnimatePresence>
                                {isGroupExpanded && (
                                  <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="pl-3 space-y-0.5 overflow-hidden border-l-2 border-slate-100 ml-2 my-1"
                                  >
                                    {groupCategories.map(cat => {
                                      const catTools = data.tools.filter(t => t.categoryId === cat.id);
                                      const isCatExpanded = sidebarExpandedCategories.has(cat.id);

                                      return (
                                        <div key={cat.id} className="space-y-0.5">
                                          <div
                                            onClick={() => {
                                              setViewMode("landscape");
                                              setSelectedGroupId(group.id);
                                              setSidebarExpandedGroups(prev => new Set(prev).add(group.id));
                                              setSidebarExpandedCategories(prev => new Set(prev).add(cat.id));

                                              setCollapsedGroups(prev => new Set(prev).delete(group.id));
                                              setExpandedCategories(prev => new Set(prev).add(cat.id));
                                              setGroupViewModes(prev => ({ ...prev, [group.id]: "componentes" }));
                                              if (window.innerWidth < 768) setIsSidebarOpen(false);
                                            }}
                                            className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 group/cat cursor-pointer transition-all"
                                          >
                                            <div className="flex items-center gap-1.5 overflow-hidden flex-1">
                                              <span className="w-1 h-1 rounded-full bg-slate-300 shrink-0" />
                                              <span className="truncate">{cat.title}</span>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                              <span className="text-[8px] font-mono text-slate-400 bg-slate-100 px-1 py-0.2 rounded">
                                                {catTools.length}
                                              </span>
                                              <button
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  setSidebarExpandedCategories(prev => {
                                                    const next = new Set(prev);
                                                    if (next.has(cat.id)) next.delete(cat.id);
                                                    else next.add(cat.id);
                                                    return next;
                                                  });
                                                }}
                                                className="p-0.5 hover:bg-slate-200/60 rounded text-slate-400 hover:text-slate-700"
                                              >
                                                {isCatExpanded ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
                                              </button>
                                            </div>
                                          </div>

                                          {/* Tools/Components under Category */}
                                          <AnimatePresence>
                                            {isCatExpanded && (
                                              <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: "auto", opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                className="pl-3 space-y-0.5 overflow-hidden border-l border-indigo-100 ml-2 my-0.5"
                                              >
                                                {catTools.length === 0 ? (
                                                  <div className="px-2 py-1 text-[9px] text-slate-400 italic">
                                                    Nenhum componente
                                                  </div>
                                                ) : (
                                                  catTools.map(tool => (
                                                    <button
                                                      key={tool.id}
                                                      onClick={() => {
                                                        setViewMode("landscape");
                                                        setSelectedGroupId(group.id);
                                                        setSidebarExpandedGroups(prev => new Set(prev).add(group.id));
                                                        setSidebarExpandedCategories(prev => new Set(prev).add(cat.id));

                                                        setCollapsedGroups(prev => new Set(prev).delete(group.id));
                                                        setExpandedCategories(prev => new Set(prev).add(cat.id));
                                                        setGroupViewModes(prev => ({ ...prev, [group.id]: "componentes" }));
                                                        setSelectedToolId(tool.id);
                                                        if (window.innerWidth < 768) setIsSidebarOpen(false);
                                                      }}
                                                      className={cn(
                                                        "w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[11px] font-medium transition-all text-left group/tool",
                                                        selectedToolId === tool.id
                                                          ? "bg-indigo-600 text-white font-bold shadow-xs"
                                                          : "text-slate-600 hover:bg-indigo-50/50 hover:text-indigo-700"
                                                      )}
                                                    >
                                                      <span className={cn(
                                                        "w-1.5 h-1.5 rounded-full shrink-0",
                                                        selectedToolId === tool.id ? "bg-white" : "bg-indigo-400"
                                                      )} />
                                                      <span className="truncate">{tool.name}</span>
                                                    </button>
                                                  ))
                                                )}
                                              </motion.div>
                                            )}
                                          </AnimatePresence>
                                        </div>
                                      );
                                    })}
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          );
                        })}
                        </>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Casos de Uso Section */}
                  <div className="pt-3 border-t border-slate-100 mt-2">
                    <div className="w-full flex items-center justify-between px-3 py-2">
                      <button
                        onClick={() => setIsUseCasesOpen(!isUseCasesOpen)}
                        className="flex-1 flex items-center justify-between text-left transition-all hover:bg-slate-50 text-slate-600 hover:text-slate-900 group/uc"
                      >
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                          Casos de Uso
                        </span>
                        <div className="text-slate-400 group-hover/uc:text-indigo-600 transition-colors">
                          {isUseCasesOpen ? (
                            <ChevronDown size={14} />
                          ) : (
                            <ChevronRight size={14} />
                          )}
                        </div>
                      </button>
                    </div>

                    <AnimatePresence initial={false}>
                      {isUseCasesOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden space-y-0.5"
                        >
                          {(!data.useCases || data.useCases.length === 0) ? (
                            <p className="px-3 py-2 text-[10px] text-slate-400 italic">
                              Nenhum caso de uso cadastrado
                            </p>
                          ) : (
                            data.useCases.map(uc => (
                              <button
                                key={uc.id}
                                onClick={() => {
                                  setViewMode("usecases");
                                  setSelectedUseCaseId(uc.id);
                                  if (window.innerWidth < 768) setIsSidebarOpen(false);
                                }}
                                className={cn(
                                  "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all group",
                                  selectedUseCaseId === uc.id && viewMode === "usecases"
                                    ? "bg-indigo-50 text-indigo-700 shadow-sm ring-1 ring-indigo-200" 
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                                )}
                              >
                                <div className="flex items-center gap-2.5 overflow-hidden">
                                  <div className={cn(
                                    "w-1.5 h-1.5 rounded-full",
                                    selectedUseCaseId === uc.id && viewMode === "usecases" ? "bg-indigo-500" : "bg-slate-300 group-hover:bg-slate-400"
                                  )} />
                                  <span className="truncate">{uc.title}</span>
                                </div>
                                <ChevronRight size={12} className={cn(
                                  "transition-transform",
                                  selectedUseCaseId === uc.id && viewMode === "usecases" ? "translate-x-0 opacity-100" : "-translate-x-2 opacity-0 group-hover:translate-x-0 group-hover:opacity-40"
                                )} />
                              </button>
                            ))
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Status e Classificações (Tags) Section */}
                  <div className="pt-3 border-t border-slate-100 mt-2">
                    <div className="w-full flex items-center justify-between px-3 py-2">
                      <button
                        onClick={() => setIsTagsOpen(!isTagsOpen)}
                        className="flex-1 flex items-center justify-between text-left transition-all hover:bg-slate-50 text-slate-650 hover:text-slate-900 group/tags mr-2"
                      >
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                          <Tag size={10} className="text-slate-400" />
                          Classificações (Tags)
                        </span>
                        <div className="text-slate-400 group-hover/tags:text-indigo-600 transition-colors">
                          {isTagsOpen ? (
                            <ChevronDown size={14} />
                          ) : (
                            <ChevronRight size={14} />
                          )}
                        </div>
                      </button>
                      {selectedTagId !== null && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTagId(null);
                            setViewMode("e2e");
                          }}
                          className="p-1.5 rounded-lg text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 transition-all flex items-center gap-1 shadow-sm select-none"
                          title="Voltar para E2E (Limpar Filtros)"
                        >
                          <RotateCcw size={11} className="text-indigo-600 animate-pulse" />
                          <span className="text-[9px] uppercase tracking-wider font-extrabold pr-0.5">Limpar</span>
                        </button>
                      )}
                    </div>

                    <AnimatePresence initial={false}>
                      {isTagsOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden px-2 pt-1 pb-4 space-y-1"
                        >
                          {data.tags.map((tag) => {
                            const count = data.tools.filter((t) => t.tagIds?.includes(tag.id)).length;
                            return (
                              <button
                                key={tag.id}
                                onClick={() => {
                                  setSelectedTagId(tag.id);
                                  setViewMode("tag");
                                  if (window.innerWidth < 768) setIsSidebarOpen(false);
                                }}
                                className={cn(
                                  "w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all group",
                                  selectedTagId === tag.id
                                    ? "bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-500"
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent hover:border-slate-100"
                                )}
                              >
                                <div className="flex items-center gap-2 overflow-hidden">
                                  <span
                                    className={cn(
                                      "w-1.5 h-1.5 rounded-full shrink-0",
                                      selectedTagId === tag.id
                                        ? "bg-white"
                                        : (tag.color || "bg-indigo-300")
                                    )}
                                  />
                                  <span className="truncate uppercase tracking-tight text-[11px] font-bold">{tag.name}</span>
                                </div>
                                <span
                                  className={cn(
                                    "text-[9px] font-extrabold px-1.5 py-0.5 rounded-sm shrink-0",
                                    selectedTagId === tag.id
                                      ? "bg-indigo-700 text-white"
                                      : "bg-slate-100 text-slate-500 group-hover:bg-slate-200"
                                  )}
                                >
                                  {count}
                                </span>
                              </button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </nav>
              </aside>

              <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-10 bg-slate-50/50 scroll-smooth">
                {viewMode === "tag" && selectedTagId && selectedTag ? (
                  <div id="exportable-tag-page" className="max-w-[1400px] mx-auto space-y-6">
                    {/* Elegant Header with Export Button */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 p-5 rounded-2xl shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100/80 flex items-center justify-center text-indigo-600 shrink-0 shadow-sm">
                          <Tag size={18} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                             <span className={cn("w-2.5 h-2.5 rounded-full", selectedTag.color || "bg-indigo-300")} />
                             <h2 className="text-sm md:text-base font-black text-slate-850 uppercase tracking-tight">
                               Tag: {selectedTag.name}
                             </h2>
                          </div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                            Resumo de Escopo e Relatório de Arquitetura Integrado
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        {/* Export Button for Tag Page Diagrams / Info */}
                        <ExportButton elementId="exportable-tag-page" filename={`Relatorio_Tag_${selectedTag.name.replace(/\s+/g, "_")}`} />

                        <button
                          onClick={() => {
                            setSelectedTagId(null);
                            setViewMode("e2e");
                          }}
                          className="flex items-center gap-2 px-3.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-black text-slate-600 transition-all shadow-sm select-none cursor-pointer uppercase tracking-wider h-[34px]"
                          title="Voltar para a Arquitetura E2E"
                        >
                          <RotateCcw size={12} className="text-slate-500" />
                          <span>Voltar</span>
                         </button>
                      </div>
                    </div>

                    {/* Strategic advice card & KPIs inside a beautiful grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      {/* Left Panel: Advice & Metrics */}
                      <div className="space-y-6 lg:col-span-1">
                        {/* Parecer Card */}
                        <div className="p-5 rounded-2xl border border-indigo-150 bg-gradient-to-br from-indigo-50/20 via-indigo-50/5 to-white shadow-sm space-y-3">
                          <h4 className="text-[10px] font-black text-indigo-800 uppercase tracking-widest flex items-center gap-1.5">
                            <Sparkles size={11} className="text-indigo-500 shrink-0" />
                            Diretriz de Governança
                          </h4>
                          <p className="text-xs text-slate-650 leading-relaxed font-semibold">
                            {(() => {
                              const name = selectedTag.name.toUpperCase();
                              if (name.includes("TO BE") || name.includes("TO-BE") || name.includes("FUTURO")) {
                                return "Diretriz de Transição (TO BE): Estes sistemas representam nosso ecossistema-alvo padronizado. Novas demandas cross-domain devem ser construídas prioritariamente consumindo estas interfaces. Esforços de transição operacional devem pavimentar caminhos de saída dos legados em direção a esta malha estável.";
                               } else if (name.includes("OBSOLET") || name.includes("LEGADO") || name.includes("PROP_SUB")) {
                                return "Restrição Técnica Ativa (Legado ou Obsoleto): ATENÇÃO! Sistemas marcados como obsoletos possuem processo de descontinuação (Sunset/Retirement) planejado ou iminente. Integrações adicionais de dados a estes nós estão expressamente descontinuadas. Equipes de engenharia de software devem mitigar riscos migrando chamadas para as camadas homólogas futuras.";
                               } else if (name.includes("AS IS") || name.includes("ATUAL") || name.includes("EM_ESTADO")) {
                                return "Ambiente Operacional Corrente (As-Is): Representa o estado produtivo real da infraestrutura e integrações cross-domain. Serve como base estável do dia-a-dia da rede. Débitos técnicos identificados nesta camada devem ser incorporados no roadmap de arquitetura.";
                               } else {
                                return `Classificação Estrutural: Este rótulo identifica um subconjunto de fronteiras funcionais ou arranjos regulatórios em nossa malha de telecomunicações. Permite rastreamento ponta a ponta (E2E) dos recursos associados a este rótulo para fins de governança.`;
                               }
                            })()}
                          </p>
                        </div>

                        {/* KPI block */}
                        <div className="grid grid-cols-1 gap-3">
                          <div className="p-4 border border-slate-200 rounded-2xl bg-white shadow-sm flex items-center gap-4">
                            <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                              <Network size={16} />
                            </div>
                            <div>
                              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block font-sans">Sistemas Vinculados</span>
                              <span className="text-lg font-black text-slate-800">{matchingTools.length}</span>
                            </div>
                          </div>
                          <div className="p-4 border border-slate-200 rounded-2xl bg-white shadow-sm flex items-center gap-4">
                            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                              <Boxes size={16} />
                            </div>
                            <div>
                              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block font-sans">Macro-Camadas</span>
                              <span className="text-lg font-black text-slate-800 font-mono">
                                {new Set(matchingTools.map((t) => t.categoryId)).size}
                              </span>
                            </div>
                          </div>
                          <div className="p-4 border border-slate-200 rounded-2xl bg-white shadow-sm flex items-center gap-4">
                            <div className="w-10 h-10 rounded-xl bg-green-50 border border-green-100 text-green-600 flex items-center justify-center shrink-0">
                              <Workflow size={16} />
                            </div>
                            <div>
                              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block font-sans">Presença na Malha</span>
                              <span className="text-lg font-black text-slate-800 font-mono">
                                {Math.round((matchingTools.length / (data.tools.length || 1)) * 100)}%
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Right Panel: Detailed Map of Systems sorted by category */}
                      <div className="lg:col-span-2 space-y-4">
                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-200 pb-2 flex items-center gap-2 font-sans">
                          <Workflow size={12} className="text-slate-400" />
                          Mapeamento de Camadas Funcionais Associadas
                        </h4>

                        {groupedMatchingData.length === 0 ? (
                          <div className="border border-dashed border-slate-200 rounded-2xl p-12 text-center bg-white space-y-2">
                            <Tag size={24} className="text-slate-300 mx-auto" />
                            <p className="text-sm font-semibold text-slate-500">Nenhum componente cadastrado com esta tag.</p>
                          </div>
                        ) : (
                          groupedMatchingData.map((group) => (
                            <div key={group.id} className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
                              {/* Group Header */}
                              <div className="bg-slate-50 px-5 py-3 border-b border-slate-200 flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                  <Boxes size={14} className="text-slate-500 shrink-0" />
                                  <span className="text-xs font-black text-slate-800 uppercase tracking-tight">{group.title}</span>
                                </div>
                                <span className="text-[9px] font-black text-indigo-650 bg-indigo-50 border border-indigo-100/50 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                                  {group.categories.reduce((acc, c) => acc + c.tools.length, 0)} Sistemas
                                </span>
                              </div>

                              {/* Categories & systems */}
                              <div className="p-5 space-y-5">
                                {group.categories.map((cat) => (
                                  <div key={cat.id} className="space-y-3">
                                    <div className="flex items-center gap-2">
                                      <span className="w-1 h-3.5 rounded bg-indigo-650 shrink-0" />
                                      <span className="text-[10px] font-black text-indigo-950 uppercase tracking-wider">
                                        {cat.title}
                                      </span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                      {cat.tools.map((tool) => (
                                        <div
                                          key={tool.id}
                                          onClick={() => {
                                            setSelectedToolId(tool.id);
                                          }}
                                          className="p-4 border border-slate-150 hover:border-indigo-200 rounded-xl bg-white hover:bg-slate-50/50 shadow-sm hover:shadow-md cursor-pointer transition-all flex items-start gap-3 group"
                                        >
                                          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0 font-extrabold text-xs uppercase border border-indigo-100 shadow-xs">
                                            {tool.name.substring(0, 2)}
                                          </div>
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-1">
                                              <span className="text-xs font-extrabold text-slate-850 group-hover:text-indigo-650 transition-colors truncate">
                                                {tool.name}
                                              </span>
                                              <ChevronRight size={12} className="text-slate-400 opacity-0 group-hover:opacity-100 transition-all shrink-0 translate-x-1 group-hover:translate-x-0" />
                                            </div>
                                            <p className="text-[10px] text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                                              {tool.description}
                                            </p>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                ) : viewMode === "usecases" ? (
                  <div className="max-w-[1400px] mx-auto space-y-6">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 p-5 rounded-2xl shadow-sm">
                      <div>
                        <h2 className="text-sm font-black text-slate-800 uppercase tracking-wider">
                          Caso de Uso: {selectedUseCase ? selectedUseCase.title : "Nenhum Selecionado"}
                        </h2>
                        {selectedUseCase?.description && (
                          <p className="text-xs text-slate-400 font-semibold mt-1">
                            {selectedUseCase.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {isAuthenticated && selectedUseCase && (
                          <button
                            onClick={() => {
                              setEditingItem({ ...selectedUseCase });
                              setShowUseCaseModal("edit");
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl text-xs font-bold transition-all border border-indigo-100 animate-fade-in"
                          >
                            <Edit2 size={12} />
                            <span>Editar Caso de Uso</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {selectedUseCase ? (
                      <UseCaseViewer
                        useCase={selectedUseCase}
                        onLoadImage={(ucId, url) => setImageDataUrl(`usecase_${ucId}`, url)}
                      />
                    ) : (
                      <div className="p-12 text-center bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col items-center justify-center gap-4">
                        <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-500">
                          <Workflow size={24} />
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-slate-800 text-sm font-black uppercase tracking-wider">
                            Selecione um Caso de Uso
                          </h3>
                          <p className="text-xs text-slate-400 font-semibold max-w-sm mx-auto leading-relaxed">
                            Navegue na barra lateral esquerda sob a seção **Casos de Uso** e selecione um caso cadastrado para exibir o seu desenho C4 Model em tempo real.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : viewMode === "documentation" ? (
                  <DocumentationView
                    groups={data.groups}
                    categories={data.categories}
                    tools={data.tools}
                    allTags={data.tags}
                  />
                ) : viewMode === "e2e" ? (
                  <E2EArchitectureView
                    data={data}
                    onNavigateToLandscape={() => setViewMode("landscape")}
                    isAuthenticated={isAuthenticated}
                    onOpenSettings={() => {
                      setEditingItem({ ...data.settings });
                      setShowSettingsModal(true);
                    }}
                    onAddGroup={addGroup}
                    onUpdateSettings={updateSettings}
                  />
                ) : (
                  <div className="max-w-[1400px] mx-auto space-y-6">
                    {/* Page Header and Expand controls */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 p-5 rounded-2xl shadow-sm">
                      <div>
                        <h2 className="text-sm font-black text-slate-800 uppercase tracking-wider">
                          Visão por Camadas
                        </h2>
                        <p className="text-xs text-slate-400 font-semibold mt-1">
                          Macrocamadas do ecossistema e seus respectivos componentes. Clique em um card para expandir ou recolher.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={toggleAllGroups}
                          className="flex items-center gap-2 px-3.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-black text-slate-600 transition-all whitespace-nowrap shadow-sm group/toggle select-none cursor-pointer uppercase tracking-wider"
                          title={isAnyGroupCollapsed ? "Expandir todas as subcamadas" : "Recolher todas as subcamadas"}
                        >
                          {isAnyGroupCollapsed ? (
                            <ChevronDown size={13} className="text-indigo-500" />
                          ) : (
                            <ChevronUp size={13} className="text-indigo-500" />
                          )}
                          <span>{isAnyGroupCollapsed ? "Expandir Todas" : "Recolher Todas"}</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-6 gap-6 md:gap-x-8 md:gap-y-12">
                      {visibleGroups.map((group) => {
                    const groupCategories = data.categories.filter(
                      (c) => c.groupId === group.id,
                    );
                    if (groupCategories.length === 0) return null;
                    const isGroupExpanded = !collapsedGroups.has(group.id);

                    return (
                      <section
                        key={group.id}
                        className={cn(
                          "relative transition-all duration-500 bg-white rounded-2xl border border-slate-200 shadow-sm",
                          selectedGroupId === group.id ? "col-span-6" : getSpanClass(group.size),
                          isGroupExpanded
                            ? "p-4 sm:p-6 md:p-8"
                            : "p-4 hover:scale-[1.01] hover:shadow-md cursor-pointer",
                        )}
                        onClick={() =>
                          !isGroupExpanded && toggleGroupCollapse(group.id)
                        }
                      >
                        <div
                          className={cn(
                            "flex flex-col md:flex-row md:items-start justify-between gap-4 transition-all",
                            isGroupExpanded
                              ? "mb-8 pb-6 border-b border-slate-100"
                              : "mb-0",
                          )}
                        >
                          <div
                            className="flex items-start gap-3 group/title cursor-pointer select-none flex-1 min-w-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleGroupCollapse(group.id);
                            }}
                          >
                            <button
                              className={cn(
                                "p-1 rounded-lg transition-all text-slate-400 group-hover/title:text-indigo-600 bg-slate-100/50 group-hover/title:bg-indigo-50 shrink-0 mt-0.5",
                                isGroupExpanded &&
                                  "rotate-0 text-indigo-600 bg-indigo-50",
                              )}
                            >
                              {isGroupExpanded ? (
                                <ChevronDown size={18} />
                              ) : (
                                <ChevronRight size={18} />
                              )}
                            </button>
                            <div className="min-w-0">
                              <h2
                                className={cn(
                                  "text-xl font-bold tracking-tight transition-colors",
                                  isGroupExpanded
                                    ? "text-slate-800"
                                    : "text-slate-600 group-hover/title:text-slate-900",
                                )}
                              >
                                {group.title}
                              </h2>
                              {group.description && isGroupExpanded && (
                                <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
                                  {group.description}
                                </p>
                              )}
                            </div>
                          </div>
                          {isGroupExpanded && (
                            <div className="flex flex-wrap items-center bg-slate-100 p-1 rounded-xl border border-slate-200/60 shrink-0 self-start md:self-center gap-1 scale-95 origin-left md:origin-right" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => {
                                  setGroupViewModes((prev) => ({ ...prev, [group.id]: "componentes" }));
                                }}
                                className={cn(
                                  "px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all select-none",
                                  (!groupViewModes[group.id] || groupViewModes[group.id] === "componentes")
                                    ? "bg-white shadow-sm text-indigo-650"
                                    : "text-slate-500 hover:text-indigo-600"
                                )}
                              >
                                <Boxes size={13} />
                                <span>Componentes</span>
                              </button>
                              <button
                                onClick={() => {
                                  setGroupViewModes((prev) => ({ ...prev, [group.id]: "heatmap" }));
                                }}
                                className={cn(
                                  "px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all select-none",
                                  groupViewModes[group.id] === "heatmap"
                                    ? "bg-white shadow-sm text-purple-650"
                                    : "text-slate-500 hover:text-purple-600"
                                )}
                              >
                                <Flame size={13} />
                                <span>Heatmap</span>
                              </button>
                              <button
                                onClick={() => {
                                  setGroupViewModes((prev) => ({ ...prev, [group.id]: "sankey" }));
                                }}
                                className={cn(
                                  "px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all select-none",
                                  groupViewModes[group.id] === "sankey"
                                    ? "bg-white shadow-sm text-indigo-650"
                                    : "text-slate-500 hover:text-indigo-600"
                                )}
                              >
                                <Workflow size={13} />
                                <span>Flow Map</span>
                              </button>
                              <button
                                onClick={() => {
                                  setGroupViewModes((prev) => ({ ...prev, [group.id]: "architecture" }));
                                }}
                                className={cn(
                                  "px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all select-none",
                                  groupViewModes[group.id] === "architecture"
                                    ? "bg-white shadow-sm text-emerald-650"
                                    : "text-slate-500 hover:text-emerald-600"
                                )}
                              >
                                <Network size={13} />
                                <span>C4 Model</span>
                              </button>
                            </div>
                          )}
                        </div>

                        <AnimatePresence>
                          {isGroupExpanded && (
                            <div className="w-full mt-4" onClick={(e) => e.stopPropagation()}>
                              {/* Inner toolbar for submodes and export */}
                              <div className="flex flex-wrap items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100">
                                <div>
                                  {(!groupViewModes[group.id] || groupViewModes[group.id] === "componentes") ? (
                                    <div className="flex items-center gap-2">
                                      <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 shadow-sm">
                                        <button
                                          onClick={() => {
                                            setComponentSubViewMode(prev => ({ ...prev, [group.id]: "list" }));
                                          }}
                                          className={cn(
                                            "px-3 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wider transition-all select-none flex items-center gap-1.5",
                                            (!componentSubViewMode[group.id] || componentSubViewMode[group.id] === "list")
                                              ? "bg-white text-indigo-650 shadow-sm"
                                              : "text-slate-500 hover:text-slate-700"
                                          )}
                                        >
                                          <Boxes size={11} />
                                          <span>Lista</span>
                                        </button>
                                        <button
                                          onClick={() => {
                                            setComponentSubViewMode(prev => ({ ...prev, [group.id]: "cards" }));
                                          }}
                                          className={cn(
                                            "px-3 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wider transition-all select-none flex items-center gap-1.5",
                                            componentSubViewMode[group.id] === "cards"
                                              ? "bg-white text-indigo-650 shadow-sm"
                                              : "text-slate-500 hover:text-slate-700"
                                          )}
                                        >
                                          <LayoutGrid size={11} />
                                          <span>Cards</span>
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/80 inline-block">
                                      {groupViewModes[group.id] === "heatmap" ? "Heatmap de Tags" : 
                                       groupViewModes[group.id] === "sankey" ? "Relações Flow Map" : "Visualização C4 Model"}
                                    </span>
                                  )}
                                </div>

                                <ExportButton 
                                  elementId={`group-content-viewport-${group.id}`} 
                                  filename={`${group.title.toLowerCase().replace(/\s+/g, "-")}-${groupViewModes[group.id] || "componentes"}`}
                                />
                              </div>

                              {/* Target viewport area */}
                              <div 
                                id={`group-content-viewport-${group.id}`}
                                className="bg-white rounded-2xl p-4 md:p-6 border border-slate-200/60 shadow-[0_4px_20px_rgba(0,0,0,0.01)]"
                              >
                                <AnimatePresence mode="wait">
                                  {groupViewModes[group.id] === "sankey" ? (
                                    <motion.div
                                      key={`sankey-mode-${group.id}`}
                                      initial={{ opacity: 0, y: 10 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={{ opacity: 0, y: -10 }}
                                      className="w-full"
                                    >
                                      <GroupSankeyChart
                                        groupId={group.id}
                                        groupTitle={group.title}
                                        categories={groupCategories}
                                        tools={filteredTools.filter((t) =>
                                          groupCategories.some((c) => c.id === t.categoryId)
                                        )}
                                        allTags={data.tags}
                                        onSelectTool={(toolId) => setSelectedToolId(toolId)}
                                      />
                                    </motion.div>
                                  ) : groupViewModes[group.id] === "heatmap" ? (
                                    <motion.div
                                      key={`heatmap-mode-${group.id}`}
                                      initial={{ opacity: 0, y: 10 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={{ opacity: 0, y: -10 }}
                                      className="w-full"
                                    >
                                      <GroupHeatmap
                                        groupId={group.id}
                                        groupTitle={group.title}
                                        categories={groupCategories}
                                        tools={filteredTools.filter((t) =>
                                          groupCategories.some((c) => c.id === t.categoryId)
                                        )}
                                        allTags={data.tags}
                                        onSelectTool={(toolId) => setSelectedToolId(toolId)}
                                      />
                                    </motion.div>
                                  ) : groupViewModes[group.id] === "architecture" ? (
                                    <motion.div
                                      key={`architecture-mode-${group.id}`}
                                      initial={{ opacity: 0, y: 10 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={{ opacity: 0, y: -10 }}
                                      className="w-full"
                                    >
                                      <GroupArchitectureViewer 
                                        group={group}
                                        onLoadImage={(groupId, url) => setImageDataUrl(`group_${groupId}`, url)}
                                      />
                                    </motion.div>
                                  ) : (!componentSubViewMode[group.id] || componentSubViewMode[group.id] === "list") ? (
                                    <motion.div
                                      key={`grid-mode-${group.id}`}
                                      initial={{ opacity: 0, y: 10 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={{ opacity: 0, y: -10 }}
                                      className="grid grid-cols-6 gap-6 w-full"
                                    >
                                      {groupCategories.map((cat) => {
                                        const catTools = filteredTools.filter(
                                          (t) => t.categoryId === cat.id,
                                        );
                                        if (catTools.length === 0 && (search || activeTagIds.size > 0))
                                          return null;
                                        const isCatExpanded = expandedCategories.has(
                                          cat.id,
                                        );

                                        return (
                                          <div
                                            key={cat.id}
                                            className={cn(
                                              "bg-white border border-slate-100 rounded-xl flex flex-col shadow-[0_2px_4px_rgba(0,0,0,0.01)] overflow-hidden transition-all group/cat",
                                              getSpanClass(cat.size),
                                              isCatExpanded
                                                ? "ring-1 ring-slate-200"
                                                : "hover:shadow-md",
                                            )}
                                          >
                                            <div
                                              className="px-4 py-3 bg-white border-b border-slate-100 flex items-center justify-between cursor-pointer select-none hover:bg-slate-50 transition-colors"
                                              onClick={() =>
                                                toggleCategoryExpand(cat.id)
                                              }
                                            >
                                              <div>
                                                <h3 className="text-[11px] font-bold text-slate-600 uppercase tracking-wider truncate">
                                                  {cat.title}
                                                </h3>
                                                {cat.description && isCatExpanded && (
                                                  <p className="text-[9px] text-slate-400 mt-0.5 line-clamp-1">
                                                    {cat.description}
                                                  </p>
                                                )}
                                              </div>
                                              <div className="flex items-center gap-3">
                                                {isCatExpanded && (
                                                  <button
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      setCategoryViewModes((prev) => ({
                                                        ...prev,
                                                        [cat.id]: prev[cat.id] === "sankey" ? "table" : "sankey",
                                                      }));
                                                    }}
                                                    className={cn(
                                                      "p-1.5 rounded-lg border text-xs font-semibold select-none flex items-center gap-1.5 transition-all text-[9.5px]",
                                                      categoryViewModes[cat.id] === "sankey"
                                                        ? "bg-indigo-50 border-indigo-200 text-indigo-600 shadow-sm"
                                                        : "bg-white border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                                                    )}
                                                    title={categoryViewModes[cat.id] === "sankey" ? "Ver Tabela" : "Ver Flow Map"}
                                                  >
                                                    <Workflow size={11} />
                                                    <span className="font-bold text-[9px] uppercase tracking-wide">Flow Map</span>
                                                  </button>
                                                )}
                                                <div className="text-slate-400 transition-transform duration-200">
                                                  {isCatExpanded ? (
                                                    <ChevronUp size={14} />
                                                  ) : (
                                                    <ChevronDown size={14} />
                                                  )}
                                                </div>
                                              </div>
                                            </div>
                                            <AnimatePresence>
                                              {isCatExpanded && (
                                                <motion.div
                                                  initial={{ height: 0, opacity: 0 }}
                                                  animate={{
                                                    height: "auto",
                                                    opacity: 1,
                                                  }}
                                                  exit={{ height: 0, opacity: 0 }}
                                                  className="overflow-hidden"
                                                >
                                                  {categoryViewModes[cat.id] === "sankey" ? (
                                                    <SankeyChart
                                                      category={cat}
                                                      tools={catTools}
                                                      allTags={data.tags}
                                                      onSelectTool={(toolId) => setSelectedToolId(toolId)}

                                                    />
                                                  ) : (
                                                    <div className="p-0 overflow-x-auto">
                                                      <table className="w-full text-left border-collapse">
                                                        <thead>
                                                          <tr className="border-b border-slate-100 bg-slate-50/30">
                                                            <th className="px-3 py-2 text-[9px] font-black text-slate-400 uppercase tracking-wider">
                                                              Sistema
                                                            </th>
                                                            {data.tags.map((tag) => (
                                                              <th
                                                                key={tag.id}
                                                                onClick={(e) => { e.stopPropagation(); handleSelectTag(tag.id); }} className="px-2 py-2 text-[9px] font-black text-indigo-500 hover:text-indigo-700 transition-colors cursor-pointer uppercase tracking-wider text-center w-12" title={`Explorar tag ${tag.name}`}
                                                              >
                                                                {tag.name}
                                                              </th>
                                                            ))}
                                                          </tr>
                                                        </thead>
                                                        <tbody>
                                                          {catTools.map((tool) => (
                                                            <tr
                                                              key={tool.id}
                                                              className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition-colors cursor-pointer group/toolrow"
                                                              onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedToolId(
                                                                  tool.id,
                                                                );
                                                              }}
                                                            >
                                                              <td className="px-3 py-2">
                                                                <div className="flex items-center gap-2">
                                                                  <ToolIcon
                                                                    tool={tool}
                                                                    size="sm"
                                                                  />
                                                                  <span className="text-[10px] font-bold text-slate-700 group-hover/toolrow:text-indigo-600 transition-colors">
                                                                    {tool.name}
                                                                  </span>
                                                                </div>
                                                              </td>
                                                              {data.tags.map((tag) => {
                                                                const isActive =
                                                                  tool.tagIds?.includes(
                                                                    tag.id,
                                                                  );
                                                                return (
                                                                  <td
                                                                    key={tag.id}
                                                                    onClick={(e) => { if (isActive) { e.stopPropagation(); handleSelectTag(tag.id); } }} className={cn("px-2 py-2 text-center", isActive ? "cursor-pointer hover:bg-slate-100/50" : "opacity-45")}
                                                                  >
                                                                    <div
                                                                      className={cn(
                                                                        "w-2.5 h-2.5 rounded-full mx-auto transition-all",
                                                                        isActive
                                                                          ? (tag.color ||
                                                                              "bg-indigo-300") +
                                                                              " shadow-[0_0_8px_rgba(99,102,241,0.3)]"
                                                                          : "border border-slate-200",
                                                                      )}
                                                                    />
                                                                  </td>
                                                                );
                                                              })}
                                                            </tr>
                                                          ))}
                                                        </tbody>
                                                      </table>
                                                    </div>
                                                  )}
                                                </motion.div>
                                              )}
                                            </AnimatePresence>
                                          </div>
                                        );
                                      })}
                                    </motion.div>
                                  ) : (
                                    <motion.div
                                      key={`components-mode-${group.id}`}
                                      initial={{ opacity: 0, y: 10 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={{ opacity: 0, y: -10 }}
                                      className="w-full"
                                    >
                                      <GroupComponents onSelectTag={handleSelectTag}
                                        group={group}
                                        categories={groupCategories}
                                        tools={filteredTools.filter((t) =>
                                          groupCategories.some((c) => c.id === t.categoryId)
                                        )}
                                        allTags={data.tags}
                                        onSelectTool={(toolId) => setSelectedToolId(toolId)}
                                      />
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            </div>
                          )}
                        </AnimatePresence>
                      </section>
                    );
                  })}
                    </div>
                  </div>
                )}
              </main>
            </motion.div>
          ) : (
            <motion.div
              key="editor"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="flex-1 h-full overflow-y-auto bg-slate-50 p-4 md:p-8"
            >
              <div className="max-w-5xl mx-auto">
                {/* Código do modelo do mapa E2E (página inicial) */}
                <div className="mb-6">
                  <E2EModelEditor data={data} canEdit={isAuthenticated} />
                </div>

                {/* Diagrama legado (imagem / Mermaid), mantido para consulta */}
                <details className="group mb-8">
                  <summary className="cursor-pointer list-none flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-indigo-600 px-1 mb-3">
                    <span className="inline-block transition-transform group-open:rotate-90">›</span> Diagrama legado (imagem e Mermaid)
                  </summary>
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                  <div>
                    <h3 className="text-xs font-black uppercase text-slate-800 tracking-wider flex items-center gap-1.5">
                      <Workflow size={14} className="text-indigo-500" />
                      Arquitetura E2E (Diagrama Mermaid ou Imagem Completa)
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-1 font-semibold">
                      Envie uma imagem PNG/JPEG ou modifique o fluxo do diagrama gerado pelo Mermaid.js para a representação do fluxo de ponta a ponta.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
                    <div className="space-y-3">
                      <ImageUploader 
                        value={data.settings.e2eImageUrl || ""}
                        onChange={(val) => {
                          updateSettings({
                            e2eImageUrl: val
                          });
                        }}
                        label="Upload de Imagem (PNG / JPEG)"
                        helperText="Arraste uma imagem E2E ou clique para selecionar"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block px-0.5">
                        Ou Código Mermaid.js
                      </label>
                      <textarea
                        rows={6}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-mono text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        value={data.settings.e2eMermaid || ""}
                        onChange={(e) => {
                          updateSettings({
                            e2eMermaid: e.target.value
                          });
                        }}
                        placeholder="graph TD..."
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold border-t border-slate-100 pt-3">
                    <span>Se ambas as opções forem preenchidas, será mostrado um seletor para alternar em tempo real na página inicial.</span>
                  </div>
                </div>
                </details>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12 pb-8 border-b border-slate-200">
                  <div className="flex-1 flex flex-col gap-4">
                    <div className="flex-1 flex items-center gap-2">
                      <div className="relative flex-1 max-w-sm">
                        <input
                          type="text"
                          placeholder="New Group Name..."
                          className="w-full bg-white border border-slate-200 rounded-lg pl-3 pr-4 py-2 text-xs focus:ring-2 focus:ring-indigo-500 outline-none shadow-sm"
                          id="new-group-input"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              const val = (e.target as HTMLInputElement).value;
                              if (val) {
                                addGroup({ title: val });
                                (e.target as HTMLInputElement).value = "";
                              }
                            }
                          }}
                        />
                      </div>
                      <button
                        onClick={() => {
                          const input = document.getElementById(
                            "new-group-input",
                          ) as HTMLInputElement;
                          if (input.value) {
                            addGroup({ title: input.value });
                            input.value = "";
                          }
                        }}
                        className="bg-indigo-600 text-white flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-100 transition-all whitespace-nowrap"
                      >
                        <Plus size={16} /> Add Group
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => exportToCSV()}
                        className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-bold text-slate-600 hover:bg-slate-50 transition-all shadow-sm"
                        title="Export structure as CSV"
                      >
                        <Download size={14} /> Export CSV
                      </button>
                      <label className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-bold text-slate-600 hover:bg-slate-50 transition-all shadow-sm cursor-pointer">
                        <Upload size={14} /> Import CSV
                        <input
                          type="file"
                          accept=".csv"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onload = (re) =>
                                importFromCSV(re.target?.result as string);
                              reader.readAsText(file);
                            }
                          }}
                        />
                      </label>
                    </div>

                    <div className="flex items-center gap-4">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        Global Tags:
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {data.tags.map((tag) => (
                          <div
                            key={tag.id}
                            className="flex items-center gap-1.5 px-2 py-0.5 bg-white border border-slate-200 rounded-lg text-[9px] font-bold text-slate-600 shadow-sm group/tagitem"
                          >
                            <span
                              onClick={() => {
                                setEditingItem(tag);
                                setShowTagModal("edit");
                              }}
                              className={cn(
                                "w-1.5 h-1.5 rounded-full",
                                tag.color || "bg-indigo-300",
                              )}
                            />
                            <span
                              onClick={() => {
                                setEditingItem(tag);
                                setShowTagModal("edit");
                              }}
                              className="cursor-pointer hover:text-indigo-600 transition-colors uppercase tracking-tight"
                            >
                              {tag.name}
                            </span>
                            <button
                              onClick={() => deleteTag(tag.id)}
                              className="text-slate-300 hover:text-red-500 transition-colors ml-1"
                            >
                              <Trash2 size={10} />
                            </button>
                          </div>
                        ))}
                        <button
                          onClick={() => {
                            setEditingItem({
                              name: "",
                              color: "bg-indigo-600",
                            });
                            setShowTagModal("add");
                          }}
                          className="px-2 py-0.5 border border-dashed border-slate-300 rounded-lg text-[9px] font-bold text-slate-400 hover:border-indigo-300 hover:text-indigo-500 transition-all uppercase tracking-tight"
                        >
                          + New Tag
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Editor Content (Hierarchical Cards) */}
                <div className="space-y-8 pb-20">
                  {visibleGroups.map((group) => (
                    <motion.div
                      key={group.id}
                      layout
                      className="bg-white rounded-xl border border-slate-200 shadow-[0_4px_12px_rgba(0,0,0,0.03)] overflow-hidden group/groupbox"
                    >
                      <div className="px-6 py-4 bg-slate-50/50 border-b border-slate-100 flex items-center justify-between">
                        <div
                          className="flex items-center gap-3 cursor-pointer select-none"
                          onClick={() => toggleGroupCollapse(group.id)}
                        >
                          <div
                            className={cn(
                              "bg-indigo-50 text-indigo-500 p-1 rounded-md transition-transform duration-300",
                              !collapsedGroups.has(group.id)
                                ? "rotate-0"
                                : "-rotate-90",
                            )}
                          >
                            <ChevronDown size={14} />
                          </div>
                          <div className="flex items-center gap-2">
                            <LayoutGrid size={14} className="text-slate-400" />
                            <h3 className="font-bold text-slate-800 tracking-tight">
                              {group.title}
                            </h3>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 opacity-0 group-hover/groupbox:opacity-100 transition-all">
                          <div className="flex bg-slate-50 border border-slate-100 rounded-md p-0.5 mr-2">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                moveGroup(group.id, "up");
                              }}
                              className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-white rounded transition-all"
                              title="Move Up"
                            >
                              <ChevronUp size={14} />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                moveGroup(group.id, "down");
                              }}
                              className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-white rounded transition-all"
                              title="Move Down"
                            >
                              <ChevronDown size={14} />
                            </button>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingItem(group);
                              setShowGroupModal("edit");
                            }}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded transition-all"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteGroup(group.id);
                            }}
                            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded transition-all"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {!collapsedGroups.has(group.id) && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="p-6 space-y-4"
                        >
                          {/* Classifications within this group */}
                          <div className="space-y-2">
                            {data.categories
                              .filter((c) => c.groupId === group.id)
                              .filter((cat) => {
                                if (!search) return true;
                                const s = search.toLowerCase();
                                if (cat.title.toLowerCase().includes(s))
                                  return true;
                                if (cat.description?.toLowerCase().includes(s))
                                  return true;
                                return filteredTools.some(
                                  (t) => t.categoryId === cat.id,
                                );
                              })
                              .map((cat) => (
                                <div
                                  key={cat.id}
                                  className="group/catcontainer"
                                >
                                  <div
                                    className="flex items-center justify-between bg-white border border-slate-100 rounded-lg p-3 hover:border-indigo-100 hover:shadow-sm transition-all group/catitem cursor-pointer select-none"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleCategoryExpand(cat.id);
                                    }}
                                  >
                                    <div className="flex items-center gap-3">
                                      <div
                                        className={cn(
                                          "text-slate-300 transition-transform duration-200",
                                          expandedCategories.has(cat.id)
                                            ? "rotate-0"
                                            : "-rotate-90",
                                        )}
                                      >
                                        <ChevronDown size={14} />
                                      </div>
                                      <div className="flex flex-col">
                                        <span className="text-sm font-semibold text-slate-700">
                                          {cat.title}
                                        </span>
                                        {cat.description && (
                                          <span className="text-[10px] text-slate-400 font-medium">
                                            {cat.description}
                                          </span>
                                        )}
                                      </div>
                                      <span className="text-[10px] bg-slate-50 text-slate-400 px-2 py-0.5 rounded-full font-bold">
                                        {
                                          data.tools.filter(
                                            (t) => t.categoryId === cat.id,
                                          ).length
                                        }{" "}
                                        Tools
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1 opacity-0 group-hover/catitem:opacity-100 transition-all">
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setEditingItem(cat);
                                          setShowCatModal("edit");
                                        }}
                                        className="p-1.5 text-slate-400 hover:text-indigo-600 rounded"
                                      >
                                        <Edit2 size={12} />
                                      </button>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setEditingItem({
                                            categoryId: cat.id,
                                            tagIds: data.tags.map((t) => t.id),
                                          });
                                          setShowToolModal("add");
                                        }}
                                        className="p-1.5 text-indigo-500 hover:bg-indigo-50 rounded"
                                        title="Add Tool to this category"
                                      >
                                        <Plus size={14} />
                                      </button>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          deleteCategory(cat.id);
                                        }}
                                        className="p-1.5 text-slate-400 hover:text-red-500 rounded"
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    </div>
                                  </div>
                                  {/* Tools within this category */}
                                  <AnimatePresence>
                                    {expandedCategories.has(cat.id) && (
                                      <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        className="overflow-hidden"
                                      >
                                        <div className="ml-9 space-y-1 mt-1 mb-3">
                                          {filteredTools
                                            .filter(
                                              (t) => t.categoryId === cat.id,
                                            )
                                            .map((tool) => (
                                              <div
                                                key={tool.id}
                                                className="flex items-center justify-between group/toolitem p-1 hover:bg-slate-50 rounded transition-all"
                                              >
                                                <div className="flex items-center gap-2">
                                                  <ToolIcon
                                                    tool={tool}
                                                    size="sm"
                                                  />
                                                  <span className="text-xs text-slate-600">
                                                    {tool.name}
                                                  </span>
                                                </div>
                                                <div className="flex items-center gap-1 opacity-0 group-hover/toolitem:opacity-100 transition-all">
                                                  <button
                                                    onClick={() => {
                                                      setEditingItem(tool);
                                                      setShowToolModal("edit");
                                                    }}
                                                    className="p-1 text-slate-400 hover:text-indigo-600 rounded transition-colors"
                                                  >
                                                    <Edit2 size={10} />
                                                  </button>
                                                  <button
                                                    onClick={() =>
                                                      deleteTool(tool.id)
                                                    }
                                                    className="p-1 text-slate-400 hover:text-red-500 rounded transition-colors"
                                                  >
                                                    <Trash2 size={10} />
                                                  </button>
                                                </div>
                                              </div>
                                            ))}
                                        </div>
                                      </motion.div>
                                    )}
                                  </AnimatePresence>
                                </div>
                              ))}
                          </div>

                          {/* Inline Add Classification */}
                          <div className="pt-2 flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="Add classification to this group..."
                              className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                              id={`new-cat-input-${group.id}`}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  const val = (e.target as HTMLInputElement)
                                    .value;
                                  if (val) {
                                    addCategory({
                                      title: val,
                                      groupId: group.id,
                                    });
                                    (e.target as HTMLInputElement).value = "";
                                  }
                                }
                              }}
                            />
                            <button
                              onClick={() => {
                                const input = document.getElementById(
                                  `new-cat-input-${group.id}`,
                                ) as HTMLInputElement;
                                if (input.value) {
                                  addCategory({
                                    title: input.value,
                                    groupId: group.id,
                                  });
                                  input.value = "";
                                }
                              }}
                              className="bg-white border border-slate-200 text-slate-700 px-6 py-2.5 rounded-lg text-sm font-bold hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm"
                            >
                              Add
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </motion.div>
                  ))}

                  {/* Casos de Uso (C4 Model) Management Block */}
                  <motion.div
                    layout
                    className="bg-white rounded-xl border border-slate-200 shadow-[0_4px_12px_rgba(0,0,0,0.03)] overflow-hidden"
                  >
                    <div className="px-6 py-4 bg-slate-50/50 border-b border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="bg-indigo-50 text-indigo-500 p-1.5 rounded-lg">
                          <Workflow size={16} />
                        </div>
                        <div>
                          <h3 className="font-extrabold text-slate-800 tracking-tight text-xs uppercase tracking-wider">
                            Casos de Uso (C4 Model)
                          </h3>
                          <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
                            Gerencie os fluxos, processos de negócio e diagramas de arquitetura de Casos de Uso.
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setEditingItem({
                            title: "",
                            description: "",
                            mermaidCode: "graph TD\n  A[Início] --> B(Processo);\n  B --> C[Fim];",
                            imageUrl: "",
                          });
                          setShowUseCaseModal("add");
                        }}
                        className="bg-indigo-600 text-white flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-indigo-700 shadow-md shadow-indigo-100 hover:scale-[1.01] transition-all"
                      >
                        <Plus size={12} /> Novo Caso de Uso
                      </button>
                    </div>

                    <div className="p-6">
                      {(!data.useCases || data.useCases.length === 0) ? (
                        <div className="py-8 text-center text-slate-400 italic text-xs font-semibold">
                          Nenhum caso de uso cadastrado para o ecossistema. Comece clicando no botão "+ Novo Caso de Uso".
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {data.useCases.map((uc, index) => (
                            <div
                              key={uc.id}
                              className="border border-slate-200 rounded-xl p-4 bg-slate-50/35 hover:bg-slate-50 hover:border-slate-300 transition-all group flex flex-col justify-between min-h-[120px]"
                            >
                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className="font-bold text-slate-800 text-xs truncate">
                                    {uc.title}
                                  </h4>
                                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all shrink-0">
                                    <button
                                      onClick={() => {
                                        setEditingItem({ ...uc });
                                        setShowUseCaseModal("edit");
                                      }}
                                      className="p-1 hover:text-indigo-600 rounded text-slate-400 transition-colors"
                                      title="Editar Caso de Uso"
                                    >
                                      <Edit2 size={11} />
                                    </button>
                                    <button
                                      onClick={() => {
                                        if (confirm(`Tem certeza de que deseja remover o Caso de Uso "${uc.title}"?`)) {
                                          deleteUseCase(uc.id);
                                        }
                                      }}
                                      className="p-1 hover:text-rose-500 rounded text-slate-400 transition-colors"
                                      title="Remover Caso de Uso"
                                    >
                                      <Trash2 size={11} />
                                    </button>
                                  </div>
                                </div>
                                <p className="text-[10px] text-slate-400 font-semibold line-clamp-2 leading-normal">
                                  {uc.description || "Sem descrição informada."}
                                </p>
                              </div>

                              <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100/60 text-[9px] font-bold text-slate-400">
                                <div className="flex items-center gap-1.5">
                                  <span className={cn(
                                    "w-1.5 h-1.5 rounded-full",
                                    uc.imageUrl || uc.mermaidCode ? "bg-emerald-500" : "bg-amber-400"
                                  )} />
                                  <span>{uc.imageUrl ? "Com Imagem" : uc.mermaidCode ? "Com Mermaid" : "Sem Desenho"}</span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => moveUseCase(uc.id, "up")}
                                    disabled={index === 0}
                                    className="p-1 text-slate-400 hover:text-indigo-600 disabled:opacity-20 disabled:pointer-events-none"
                                    title="Mover para Cima"
                                  >
                                    <ChevronUp size={11} />
                                  </button>
                                  <button
                                    onClick={() => moveUseCase(uc.id, "down")}
                                    disabled={index === data.useCases!.length - 1}
                                    className="p-1 text-slate-400 hover:text-indigo-600 disabled:opacity-20 disabled:pointer-events-none"
                                    title="Mover para Baixo"
                                  >
                                    <ChevronDown size={11} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.div>

                  {data.groups.length === 0 && (
                    <div className="h-64 border-2 border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center text-slate-400 bg-white shadow-inner">
                      <Plus size={32} className="mb-4 opacity-20" />
                      <p className="text-sm font-medium">
                        No groups defined yet. Start by defining a group
                        boundary above.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Tool Detail Drawer (Right side) */}
      <AnimatePresence>
        {selectedToolId && selectedTool && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
              onClick={() => setSelectedToolId(null)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col p-8 overflow-y-auto"
            >
              <div className="flex justify-between items-start mb-8">
                <div className="flex items-center gap-4">
                  <ToolIcon tool={selectedTool} size="lg" />
                  <div>
                    <h3 className="text-xl font-bold text-slate-800">
                      {selectedTool.name}
                    </h3>
                    <span className="text-[10px] font-bold border border-indigo-100 bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full uppercase tracking-wider">
                      {
                        data.categories.find(
                          (c) => c.id === selectedTool.categoryId,
                        )?.title
                      }
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedToolId(null)}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all"
                >
                  <RotateCcw className="rotate-45" size={20} />
                </button>
              </div>

              <div className="space-y-8">
                <section>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">
                    Description
                  </label>
                  <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-lg border border-slate-100">
                    {selectedTool.description}
                  </p>
                </section>

                <section className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">
                      Group
                    </label>
                    <p className="text-xs font-semibold text-slate-700">
                      {
                        data.groups.find(
                          (g) =>
                            g.id ===
                            data.categories.find(
                              (c) => c.id === selectedTool.categoryId,
                            )?.groupId,
                        )?.title
                      }
                    </p>
                  </div>
                  {selectedTool.website && (
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">
                        Repository
                      </label>
                      <a
                        href={selectedTool.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
                      >
                        <ExternalLink size={10} /> Visit Official Site
                      </a>
                    </div>
                  )}
                </section>

                {/* Tags section for selected system */}
                {selectedTool.tagIds && selectedTool.tagIds.length > 0 && (
                  <section className="pt-6 border-t border-slate-100">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2.5 block">
                      Status e Classificações (Tags)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedTool.tagIds.map((tagId) => {
                        const tag = data.tags.find((t) => t.id === tagId);
                        if (!tag) return null;
                        return (
                          <button
                            key={tag.id}
                            onClick={() => {
                              setSelectedToolId(null);
                              setSelectedTagId(tag.id);
                            }}
                            className={cn(
                              "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] text-slate-650 font-bold uppercase border border-slate-200/80 bg-slate-50/50 hover:bg-slate-100 transition-all cursor-pointer shadow-sm hover:text-indigo-600 hover:border-indigo-200"
                            )}
                            title={`Análise arquitetônica de: ${tag.name}`}
                          >
                            <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", tag.color || "bg-indigo-300")} />
                            <span>{tag.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                <div className="pt-8 border-t border-slate-100">
                  {viewMode === "editor" && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setEditingItem(selectedTool);
                          setShowToolModal("edit");
                          setSelectedToolId(null);
                        }}
                        className="flex-1 py-1.5 bg-slate-900 text-white text-[9px] font-black rounded-lg flex items-center justify-center gap-2 hover:bg-slate-800 transition-all uppercase tracking-widest"
                      >
                        <Edit2 size={12} /> Edit
                      </button>
                      <button
                        onClick={() => {
                          deleteTool(selectedTool.id);
                          setSelectedToolId(null);
                        }}
                        className="flex-1 py-1.5 border border-red-200 text-red-600 text-[9px] font-black rounded-lg hover:bg-red-50 transition-all uppercase tracking-widest"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>



      {/* Modals & AI Loading Overlay handled in child components here for brevity or inline */}
      <AnimatePresence>
        {isAiLoading && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white/90 backdrop-blur shadow-xl border border-indigo-100 rounded-full px-6 py-3 flex items-center gap-3"
            >
              <Sparkles className="text-indigo-600 animate-pulse" size={20} />
              <span className="text-xs font-bold text-indigo-900">
                AI is curating details...
              </span>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Persistence of your existing Modal Logic with refined styling */}
      <AnimatePresence>
        {(showToolModal ||
          showCatModal ||
          showGroupModal ||
          showTagModal ||
          showSettingsModal ||
          showLoginModal ||
          showUseCaseModal) && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-[4px]"
              onClick={() => {
                setShowToolModal(null);
                setShowCatModal(null);
                setShowGroupModal(null);
                setShowTagModal(null);
                setShowSettingsModal(false);
                setShowLoginModal(false);
                setShowUseCaseModal(null);
              }}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-[0_20px_70px_rgba(0,0,0,0.15)] overflow-hidden p-7"
            >
              {showToolModal && (
                <div className="space-y-5">
                  <header className="flex items-center justify-between">
                    <h3 className="text-base font-extrabold text-slate-800">
                      {showToolModal === "add"
                        ? "Add New System"
                        : "Edit System"}
                    </h3>
                    <button
                      onClick={() => setShowToolModal(null)}
                      className="p-1.5 bg-slate-100 text-slate-400 hover:text-slate-600 rounded-full transition-all"
                    >
                      <RotateCcw className="rotate-45" size={14} />
                    </button>
                  </header>

                  <div className="space-y-4">
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Title / Name
                      </label>
                      <input
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none transition-all placeholder:text-slate-300"
                        value={editingItem.name || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            name: e.target.value,
                          })
                        }
                        placeholder="e.g. API Gateway"
                      />
                    </div>

                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Classification
                      </label>
                      <select
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none appearance-none cursor-pointer"
                        value={editingItem.categoryId || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            categoryId: e.target.value,
                          })
                        }
                      >
                        <option value="">Select Classification</option>
                        {data.categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                          Logo Artwork
                        </label>
                        <div className="flex gap-2">
                          <input
                            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-[10px] font-semibold focus:ring-2 focus:ring-indigo-500 outline-none truncate"
                            value={editingItem.logo || ""}
                            onChange={(e) =>
                              setEditingItem({
                                ...editingItem,
                                logo: e.target.value,
                              })
                            }
                            placeholder="URL or DataURL"
                          />
                          <label className="px-3 py-2 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100 cursor-pointer hover:bg-indigo-100 transition-colors">
                            <Image size={16} />
                            <input
                              type="file"
                              accept="image/png,image/jpeg"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const reader = new FileReader();
                                  reader.onload = (re) => {
                                    setEditingItem({
                                      ...editingItem,
                                      logo: re.target?.result as string,
                                    });
                                  };
                                  reader.readAsDataURL(file);
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>
                      <div>
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                          Website / Link
                        </label>
                        <input
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                          value={editingItem.website || ""}
                          onChange={(e) =>
                            setEditingItem({
                              ...editingItem,
                              website: e.target.value,
                            })
                          }
                          placeholder="https://"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Description
                      </label>
                      <textarea
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none h-20 resize-none transition-all"
                        value={editingItem.description || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            description: e.target.value,
                          })
                        }
                        placeholder="Briefly describe this system..."
                      />
                    </div>

                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-2 px-0.5">
                        Assign Core Categories
                      </label>
                      <div className="grid grid-cols-3 gap-2 bg-slate-50/50 p-3 rounded-2xl border border-slate-100">
                        {data.tags.map((tag) => (
                          <label
                            key={tag.id}
                            className="flex items-center gap-2 cursor-pointer group"
                          >
                            <input
                              type="checkbox"
                              checked={
                                editingItem.tagIds?.includes(tag.id) ||
                                (showToolModal === "add" && !editingItem.tagIds)
                              }
                              onChange={(e) => {
                                const currentIds =
                                  editingItem.tagIds ||
                                  (showToolModal === "add"
                                    ? data.tags.map((t) => t.id)
                                    : []);
                                const nextIds = e.target.checked
                                  ? [...currentIds, tag.id]
                                  : currentIds.filter((id) => id !== tag.id);
                                setEditingItem({
                                  ...editingItem,
                                  tagIds: nextIds,
                                });
                              }}
                              className="w-3.5 h-3.5 border-slate-300 rounded text-indigo-600 focus:ring-indigo-500 transition-all cursor-pointer"
                            />
                            <span className="text-[10px] font-bold text-slate-600 group-hover:text-indigo-600 transition-colors uppercase tracking-tight">
                              {tag.name}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        if (showToolModal === "add")
                          addTool(editingItem as any);
                        else updateTool(editingItem.id, editingItem);
                        setShowToolModal(null);
                      }}
                      className="w-full bg-indigo-600 text-white rounded-2xl py-3 text-[9px] font-black uppercase tracking-[0.2em] shadow-lg shadow-indigo-100 hover:bg-indigo-700 hover:scale-[1.02] active:scale-[0.98] transition-all"
                    >
                      Commit to Landscape
                    </button>
                  </div>
                </div>
              )}

              {showCatModal && (
                <div className="space-y-5">
                  <h3 className="text-base font-extrabold text-slate-800">
                    {showCatModal === "add"
                      ? "New Classification"
                      : "Edit Classification"}
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Classification Title
                      </label>
                      <input
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        value={editingItem.title || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            title: e.target.value,
                          })
                        }
                        placeholder="e.g. Service Order"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Description / Context
                      </label>
                      <textarea
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none h-16 resize-none transition-all"
                        value={editingItem.description || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            description: e.target.value,
                          })
                        }
                        placeholder="Small description..."
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Parent Group
                      </label>
                      <select
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none appearance-none cursor-pointer"
                        value={editingItem.groupId || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            groupId: e.target.value,
                          })
                        }
                      >
                        <option value="">Select Group</option>
                        {data.groups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-2 px-0.5">
                        Section Layout Width
                      </label>
                      <div className="flex bg-slate-100/50 p-1 rounded-2xl border border-slate-100">
                        {[1, 2, 3].map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() =>
                              setEditingItem({
                                ...editingItem,
                                size: s as 1 | 2 | 3,
                              })
                            }
                            className={cn(
                              "flex-1 py-2 text-[10px] font-bold rounded-xl transition-all",
                              (editingItem.size || 3) === s
                                ? "bg-white text-indigo-600 shadow-sm border border-slate-100"
                                : "text-slate-400 hover:text-slate-600",
                            )}
                          >
                            {s === 1 ? "1/3" : s === 2 ? "1/2" : "Full"}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        if (showCatModal === "add")
                          addCategory(editingItem as any);
                        else updateCategory(editingItem.id, editingItem);
                        setShowCatModal(null);
                      }}
                      className="w-full bg-indigo-600 text-white rounded-2xl py-3 text-[9px] font-black uppercase tracking-[0.2em] shadow-lg shadow-indigo-100 hover:bg-indigo-700 hover:scale-[1.02] transition-all"
                    >
                      Save Classification
                    </button>
                  </div>
                </div>
              )}

              {showGroupModal && (
                <div className="space-y-5">
                  <h3 className="text-base font-extrabold text-slate-800">
                    {showGroupModal === "add" ? "New Group" : "Edit Group"}
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Group Title
                      </label>
                      <input
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        value={editingItem.title || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            title: e.target.value,
                          })
                        }
                        placeholder="e.g. OSS / BSS"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Boundary Scope / Context
                      </label>
                      <textarea
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none h-20 resize-none transition-all"
                        value={editingItem.description || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            description: e.target.value,
                          })
                        }
                        placeholder="Define the responsibility of this group..."
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-2 px-0.5">
                        Group Layout Width
                      </label>
                      <div className="flex bg-slate-100/50 p-1 rounded-2xl border border-slate-100">
                        {[1, 2, 3].map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() =>
                              setEditingItem({
                                ...editingItem,
                                size: s as 1 | 2 | 3,
                              })
                            }
                            className={cn(
                              "flex-1 py-2 text-[10px] font-bold rounded-xl transition-all",
                              (editingItem.size || 3) === s
                                ? "bg-white text-indigo-600 shadow-sm border border-slate-100"
                                : "text-slate-400 hover:text-slate-600",
                            )}
                          >
                            {s === 1 ? "1/3" : s === 2 ? "1/2" : "Full"}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-4 pt-1">
                      <ImageUploader 
                        value={editingItem.imageUrl || ""}
                        onChange={(val) => {
                          setEditingItem({
                            ...editingItem,
                            imageUrl: val
                          });
                        }}
                        label="Imagem da Camada (PNG / JPEG)"
                        helperText="Arraste uma imagem ou clique para selecionar"
                      />

                      <div>
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                          Ou Código Mermaid.js
                        </label>
                        <textarea
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-mono text-slate-600 focus:ring-2 focus:ring-indigo-500 outline-none h-24 resize-none transition-all"
                          value={editingItem.mermaidCode || ""}
                          onChange={(e) =>
                            setEditingItem({
                              ...editingItem,
                              mermaidCode: e.target.value,
                            })
                          }
                          placeholder="graph TD\n  A-->B;"
                        />
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        if (showGroupModal === "add")
                          addGroup(editingItem as any);
                        else updateGroup(editingItem.id, editingItem);
                        setShowGroupModal(null);
                      }}
                      className="w-full bg-indigo-600 text-white rounded-2xl py-3 text-[9px] font-black uppercase tracking-[0.2em] shadow-lg shadow-indigo-100 hover:bg-indigo-700 hover:scale-[1.02] transition-all"
                    >
                      Save Group
                    </button>
                  </div>
                </div>
              )}

              {showUseCaseModal && (
                <div className="space-y-5">
                  <h3 className="text-base font-extrabold text-slate-800">
                    {showUseCaseModal === "add" ? "Novo Caso de Uso" : "Editar Caso de Uso"}
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Nome do Caso de Uso
                      </label>
                      <input
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        value={editingItem.title || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            title: e.target.value,
                          })
                        }
                        placeholder="Ex: Checkout de Pedidos"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Descrição / Fluxo de Negócio
                      </label>
                      <textarea
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none h-20 resize-none transition-all"
                        value={editingItem.description || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            description: e.target.value,
                          })
                        }
                        placeholder="Descreva a responsabilidade, atores e fluxos envolvidos neste Caso de Uso..."
                      />
                    </div>
                    <div className="space-y-4 pt-1">
                      <ImageUploader 
                        value={editingItem.imageUrl || ""}
                        onChange={(val) => {
                          setEditingItem({
                            ...editingItem,
                            imageUrl: val
                          });
                        }}
                        label="Imagem do Diagrama C4 Model (PNG / JPEG)"
                        helperText="Arraste uma imagem ou clique para selecionar"
                      />

                      <div>
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                          Ou Código Mermaid.js (Diagrama C4 Interativo)
                        </label>
                        <textarea
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-mono text-slate-600 focus:ring-2 focus:ring-indigo-500 outline-none h-24 resize-none transition-all"
                          value={editingItem.mermaidCode || ""}
                          onChange={(e) =>
                            setEditingItem({
                              ...editingItem,
                              mermaidCode: e.target.value,
                            })
                          }
                          placeholder="graph TD\n  A-->B;"
                        />
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        if (showUseCaseModal === "add")
                          addUseCase(editingItem);
                        else updateUseCase(editingItem.id, editingItem);
                        setShowUseCaseModal(null);
                      }}
                      className="w-full bg-indigo-600 text-white rounded-2xl py-3 text-[9px] font-black uppercase tracking-[0.2em] shadow-lg shadow-indigo-100 hover:bg-indigo-700 hover:scale-[1.02] transition-all"
                    >
                      Salvar Caso de Uso
                    </button>
                  </div>
                </div>
              )}

              {showTagModal && (
                <div className="space-y-5">
                  <h3 className="text-base font-extrabold text-slate-800">
                    {showTagModal === "add"
                      ? "New Global Tag"
                      : "Edit Global Tag"}
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Tag Name
                      </label>
                      <input
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        value={editingItem.name || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            name: e.target.value,
                          })
                        }
                        placeholder="e.g. Legacy"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Tag Color
                      </label>
                      <div className="flex flex-wrap gap-2 p-3 bg-slate-50/50 rounded-2xl border border-slate-100">
                        {[
                          "bg-indigo-300",
                          "bg-indigo-600",
                          "bg-emerald-500",
                          "bg-rose-500",
                          "bg-amber-500",
                          "bg-slate-500",
                        ].map((color) => (
                          <button
                            key={color}
                            onClick={() =>
                              setEditingItem({ ...editingItem, color })
                            }
                            className={cn(
                              "w-6 h-6 rounded-full transition-all hover:scale-110",
                              color,
                              editingItem.color === color
                                ? "ring-2 ring-indigo-500 ring-offset-2 scale-110"
                                : "opacity-60",
                            )}
                          />
                        ))}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        if (showTagModal === "add") addTag(editingItem as any);
                        else updateTag(editingItem.id, editingItem);
                        setShowTagModal(null);
                      }}
                      className="w-full bg-indigo-600 text-white rounded-2xl py-3 text-[9px] font-black uppercase tracking-[0.2em] shadow-lg shadow-indigo-100 hover:bg-indigo-700 hover:scale-[1.02] transition-all"
                    >
                      {showTagModal === "add" ? "Create Tag" : "Save Changes"}
                    </button>
                  </div>
                </div>
              )}

              {showSettingsModal && (
                <div className="space-y-5">
                  <h3 className="text-base font-extrabold text-slate-800">
                    Landscape Settings
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Project Name
                      </label>
                      <input
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        value={editingItem.projectName || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            projectName: e.target.value,
                          })
                        }
                        placeholder="e.g. My Landscape"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Environment / Description
                      </label>
                      <input
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        value={editingItem.projectDescription || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            projectDescription: e.target.value,
                          })
                        }
                        placeholder="e.g. Production Environment"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Version / Versão
                      </label>
                      <input
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        value={editingItem.version || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            version: e.target.value,
                          })
                        }
                        placeholder="e.g. v1.3.0"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Last Updated / Última Atualização
                      </label>
                      <input
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        value={editingItem.lastUpdated || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            lastUpdated: e.target.value,
                          })
                        }
                        placeholder="e.g. 01/06/2026"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Internal Status / Status Interno
                      </label>
                      <input
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        value={editingItem.internalStatus || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            internalStatus: e.target.value,
                          })
                        }
                        placeholder="e.g. Homologado, Em Produção, WIP, etc."
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        E2E Architecture Diagram (Mermaid code)
                      </label>
                      <textarea
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-mono min-h-[160px]"
                        value={editingItem.e2eMermaid || ""}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            e2eMermaid: e.target.value,
                          })
                        }
                        placeholder="graph TD..."
                      />
                    </div>

                    <div className="pt-4 border-t border-slate-100/85 space-y-4">
                      <h4 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-1.5">
                        <Sparkles size={11} className="text-indigo-500" />
                        Configurações RAG (Python Backend)
                      </h4>
                      <div>
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                          Endpoint RAG URL (POST)
                        </label>
                        <input
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                          value={editingItem.ragEndpoint || ""}
                          onChange={(e) =>
                            setEditingItem({
                              ...editingItem,
                              ragEndpoint: e.target.value,
                            })
                          }
                          placeholder="Ex: http://localhost:8000/api/chat"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                          Headers Customizados (Formato JSON)
                        </label>
                        <textarea
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none h-16 resize-none transition-all font-mono"
                          value={editingItem.ragHeaders || ""}
                          onChange={(e) =>
                            setEditingItem({
                              ...editingItem,
                              ragHeaders: e.target.value,
                            })
                          }
                          placeholder='Ex: { "Authorization": "Bearer token123" }'
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5 px-0.5">
                        Project Color
                      </label>
                      <div className="flex flex-wrap gap-2 p-3 bg-slate-50/50 rounded-2xl border border-slate-100">
                        {[
                          "bg-indigo-600",
                          "bg-emerald-600",
                          "bg-rose-600",
                          "bg-amber-600",
                          "bg-slate-800",
                          "bg-violet-600",
                          "bg-cyan-600",
                        ].map((color) => (
                          <button
                            key={color}
                            onClick={() =>
                              setEditingItem({ ...editingItem, themeColor: color })
                            }
                            className={cn(
                              "w-6 h-6 rounded-md transition-all hover:scale-110 shadow-sm",
                              color,
                              editingItem.themeColor === color && "ring-2 ring-offset-2 ring-indigo-500"
                            )}
                          />
                        ))}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        updateSettings(editingItem);
                        setShowSettingsModal(false);
                      }}
                      className="w-full bg-indigo-600 text-white rounded-2xl py-3 text-[9px] font-black uppercase tracking-[0.2em] shadow-lg shadow-indigo-100 hover:bg-indigo-700 hover:scale-[1.02] transition-all"
                    >
                      Save Settings
                    </button>

                    <div className="pt-4 mt-4 border-t border-slate-100">
                      <button
                        onClick={() => {
                          resetData();
                          setShowSettingsModal(false);
                        }}
                        className="w-full bg-white border border-red-200 text-red-500 rounded-2xl py-2.5 text-[9px] font-black uppercase tracking-[0.2em] hover:bg-red-50 transition-all flex items-center justify-center gap-2"
                      >
                        <Trash2 size={12} /> Limpar Todos os Dados
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {showLoginModal && (
                <div className="space-y-6 py-2">
                  <header className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white shadow-md">
                        <LayoutGrid size={18} />
                      </div>
                      <h3 className="text-base font-extrabold text-slate-800 tracking-tight">Entrar com perfil de edição</h3>
                    </div>
                    <button
                      onClick={() => setShowLoginModal(false)}
                      className="p-1.5 bg-slate-100 text-slate-400 hover:text-slate-600 rounded-full transition-all"
                    >
                      <RotateCcw className="rotate-45" size={14} />
                    </button>
                  </header>
                  
                  <div className="text-center">
                    <p className="text-slate-500 text-xs font-semibold">Sua conta atual é somente leitura. Entre com um usuário editor para alterar o cadastro.</p>
                  </div>
                  
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block px-1">Usuário</label>
                      <input
                        type="text"
                        autoFocus
                        value={loginForm.username}
                        onChange={e => setLoginForm({...loginForm, username: e.target.value})}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-semibold transition-all"
                        placeholder="Seu usuário"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block px-1">Senha</label>
                      <input
                        type="password"
                        value={loginForm.password}
                        onChange={e => setLoginForm({...loginForm, password: e.target.value})}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-semibold transition-all"
                        placeholder="••••••••"
                      />
                    </div>

                    {loginError && (
                      <div className="p-3 bg-rose-50 border border-rose-100 text-rose-600 text-[10px] font-bold rounded-xl flex items-center gap-2">
                        <div className="w-1 h-1 bg-rose-500 rounded-full animate-pulse" />
                        {loginError}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[10px] uppercase tracking-widest rounded-xl transition-all shadow-lg active:scale-[0.98] mt-2"
                    >
                      Acessar Painel
                    </button>
                  </form>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {showUsersPanel && <UsersPanel onClose={() => setShowUsersPanel(false)} />}

      <RagChatPanel
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        data={data}
        onOpenSettings={() => {
          setEditingItem({ ...data.settings });
          setShowSettingsModal(true);
        }}
      />

      <footer className="py-2.5 sm:h-8 sm:py-0 bg-slate-900 text-slate-500 text-[8px] sm:text-[9px] font-bold flex items-center justify-center px-4 sm:px-6 shrink-0 uppercase tracking-widest z-20 text-center transition-all">
        <div>
          <span>
            Desenvolvido por: <strong className="text-indigo-400 font-extrabold">Equipe de Arquitetura Cross Domain</strong>
          </span>
        </div>
      </footer>
    </div>
  );
}
