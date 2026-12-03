/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Tool {
  id: string;
  name: string;
  logoUrl?: string;
  description: string;
  website?: string;
  stars?: number;
  isCustomLogo?: boolean;
  categoryId: string;
  tagIds?: string[];
}

export interface Tag {
  id: string;
  name: string;
  color?: string;
}

export interface Category {
  id: string;
  title: string;
  description?: string;
  groupId: string;
  size?: 1 | 2 | 3;
}

export interface Group {
  id: string;
  title: string;
  description?: string;
  size?: 1 | 2 | 3;
  mermaidCode?: string;
  imageUrl?: string;
}

export interface UseCase {
  id: string;
  title: string;
  description?: string;
  mermaidCode?: string;
  imageUrl?: string;
}

export interface LandscapeSettings {
  projectName: string;
  projectDescription?: string;
  version?: string;
  themeColor?: string;
  e2eMermaid?: string;
  e2eDiagramJson?: string;
  e2eImageUrl?: string;
  lastUpdated?: string;
  internalStatus?: string;
  ragEndpoint?: string;
  ragHeaders?: string;
  ragEnabled?: boolean;
}

export interface LandscapeData {
  settings: LandscapeSettings;
  groups: Group[];
  categories: Category[];
  tools: Tool[];
  tags: Tag[];
  useCases?: UseCase[];
}

export type ExportFormat = 'json' | 'csv' | 'text';
