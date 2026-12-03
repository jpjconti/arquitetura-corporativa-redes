# FT-09 · C4 Model por camada e construtor C4

**Status:** implementado (legado) · **Requisitos:** RF-066, RF-067 · **Perfis:** todos veem; editor cadastra

## Comportamento
- Aba **C4 Model** da camada mostra a imagem ou o Mermaid cadastrado; sem diagrama, mostra aviso.
- **Construtor C4** (diagrama E2E legado): blocos com hierarquia sistema → container → componente,
  conexões coloridas, expandir/recolher por duplo clique. Cores por profundidade: índigo, sky, esmeralda.
- A linguagem visual do construtor (bloco sólido recolhido, tingido e tracejado expandido) é a base
  do mapa E2E (FT-03).

## Onde está no código
`components/GroupArchitectureViewer.tsx`, `components/C4DiagramBuilder.tsx`, `components/C4DiagramRenderer.tsx`,
`components/MermaidViewer.tsx`, `components/ImageUploader.tsx`; geradores em `frontend/scripts/gen_*.cjs`.

## Pendências e ideias
- Migrar os C4 por camada para vistas do modelo E2E (aproximar a camada no mapa) e aposentar as imagens.
