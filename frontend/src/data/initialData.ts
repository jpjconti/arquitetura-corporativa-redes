/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LandscapeData } from '../types';

export const initialData: LandscapeData = {
  settings: {
    projectName: 'Custom Landscape',
    projectDescription: 'Production Environment',
    version: '1.3.0',
    themeColor: 'bg-indigo-600',
    lastUpdated: '01/06/2026',
    e2eMermaid: "",
    internalStatus: "Homologado"
  },
  groups: [],
  categories: [],
  tools: [],
  useCases: [],
  tags: [
    { id: 'tag_1', name: 'Fixa', color: 'bg-indigo-300' },
    { id: 'tag_2', name: 'Móvel', color: 'bg-indigo-300' },
    { id: 'tag_3', name: 'Transp.', color: 'bg-indigo-300' },
    { id: 'tag_4', name: 'Core', color: 'bg-indigo-600' },
    { id: 'tag_5', name: 'Infra', color: 'bg-indigo-600' },
    { id: 'tag_6', name: 'Plataf.', color: 'bg-indigo-600' }
  ]
};
