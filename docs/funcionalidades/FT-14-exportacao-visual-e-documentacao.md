# FT-14 · Exportação PNG/SVG/PDF e documentação embutida

**Status:** implementado (legado) · **Requisitos:** RF-072, RF-074 · **Perfis:** todos

## Comportamento
- Botão "Exportar" em cards e relatórios gera PNG, SVG ou PDF da área (html2canvas + jsPDF).
- Visão "Documentação": abas Conceito cross-arquitetura, Visão macro e subcamadas, Manual de visualizadores.

## Onde está no código
`components/ExportButton.tsx`, `components/DocumentationView.tsx`.
