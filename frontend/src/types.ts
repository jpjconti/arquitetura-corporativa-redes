/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Ciclo de vida do sistema (lista fixa, RF-120). Rótulos em LIFECYCLE_LABEL. */
export type Lifecycle = 'in_use' | 'deploying' | 'planned' | 'retiring' | 'retired';
export const LIFECYCLE_LABEL: Record<Lifecycle, string> = {
  in_use: 'Em uso', deploying: 'Em implantação', planned: 'Previsto', retiring: 'A descontinuar', retired: 'Descontinuado',
};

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
  // Ficha do sistema (RF-120)
  purpose?: string;
  usage?: string;
  accessUrl?: string;
  accessInstructions?: string;
  owner?: string;
  contact?: string;
  lifecycle?: Lifecycle;
  docsLinks?: string[];
  vendor?: string;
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
  // Layout no mapa (RF-112)
  block?: string;
  blockCols?: number;
  spanW?: number;
  spanH?: number;
}

/** Estilo da camada no mapa: normal, domínio externo (caixas escuras) ou barra (faixa estreita). */
export type GroupStyle = 'layer' | 'external' | 'bar';

export interface Group {
  id: string;
  title: string;
  description?: string;
  size?: 1 | 2 | 3;
  mermaidCode?: string;
  imageUrl?: string;
  // Layout no mapa (RF-111): grade da página com 24 colunas; linhas em módulos de 40 px
  zone?: string;
  style?: GroupStyle;
  gridRow?: number;
  gridCol?: number;
  gridW?: number;
  gridH?: number;
  innerCols?: number;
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
  // Textos do portal (RNF-060): nada específico de um domínio fica no código
  environmentLabel?: string;   // etiqueta ao lado de "Visão geral" no card do projeto
  guidelines?: string;         // card "Diretrizes de leitura" (vazio = card oculto)
  contactInfo?: string;        // card "Contato e governança" (vazio = card oculto)
  teamName?: string;           // rodapé "Desenvolvido por"
  ragEndpoint?: string;
  ragHeaders?: string;
  ragEnabled?: boolean;
}

/** Elemento do desenho exato do mapa (RF-140). Com `at`, posição exata no canvas; sem, flui na grade do pai. */
export type MapElementKind = 'zone' | 'layer' | 'block' | 'box' | 'actor' | 'spacer' | 'text' | 'shape' | 'link';
/** Estilo de um elemento do desenho (RF-150). */
export interface MapStyle {
  fill?: string;
  stroke?: string;
  /** cor do texto */
  color?: string;
  /** formas livres */
  shape?: 'rect' | 'ellipse' | 'line' | 'arrow';
  dashed?: boolean;
  /** conexões e setas: ponta em 'end' (padrão), 'both' ou 'none' */
  arrow?: 'end' | 'both' | 'none';
  /** tamanho da fonte: texto livre ou título/nome do elemento (camada, bloco, módulo, moldura) */
  size?: number;
  /** tamanho da fonte dos sistemas dentro do módulo (nível 2) */
  sysSize?: number;
  /** nível 0 (visão das camadas): fundo, borda, cor e tamanho do título próprios */
  ovFill?: string;
  ovStroke?: string;
  ovColor?: string;
  ovSize?: number;
  /** nível 2: fundo e cor do texto das etiquetas de sistema do módulo */
  sysFill?: string;
  sysColor?: string;
  bold?: boolean;
  align?: 'start' | 'center';
  /** conexão: 'straight' (padrão, reta) ou 'orth' (cotovelos) */
  route?: 'straight' | 'orth';
  /** Modo desenho: elemento travado (não move nem redimensiona) */
  locked?: boolean;
  /** linha/seta livre: x1, y1, x2, y2 no canvas */
  points?: [number, number, number, number];
}
export interface MapElement {
  id: string;
  parentId?: string;
  kind: MapElementKind;
  name: string;
  description?: string;
  at?: [number, number, number, number];
  cols?: number;
  span?: number;
  rows?: number;
  /** categorias (componentes do cadastro) cujos sistemas aparecem na caixa */
  categoryIds?: string[];
  /** camada do cadastro que este elemento desenha (kind 'layer') */
  groupId?: string;
  /** conexão (kind 'link'): elementos de origem e destino */
  sourceId?: string;
  targetId?: string;
  style?: MapStyle;
}

export interface LandscapeData {
  settings: LandscapeSettings;
  groups: Group[];
  categories: Category[];
  tools: Tool[];
  tags: Tag[];
  useCases?: UseCase[];
  /** desenho exato; vazio = desenho automático a partir das camadas */
  mapElements?: MapElement[];
}

export type ExportFormat = 'json' | 'csv' | 'text';
