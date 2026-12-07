# Design system

Referência visual e de comportamento do portal, extraída do portal em produção e do código.
Todo componente novo segue estas regras. A implementação usa **Tailwind CSS 4** com a paleta padrão
(`slate`, `indigo`, `sky`, `emerald`, `amber`, `rose`) e os tokens de `frontend/src/index.css`.

## 1. Princípios

1. **Clareza técnica.** Fundo claro, cartões brancos, uma cor de marca (índigo). A cor carrega
   significado; não é decoração.
2. **Hierarquia por peso, não por tamanho.** Rótulos pequenos em caixa alta e peso 900; conteúdo em
   peso 500–700. Títulos grandes só no topo da página.
3. **Do panorama ao detalhe.** Cada tela abre no nível mais alto e deixa aproximar (cards que
   expandem, mapa com zoom semântico, abas por camada).
4. **Mesma linguagem em todas as visões.** Camada = índigo, componente = sky, sistema = chip branco
   com inicial colorida, lacuna = rosa tracejado. Vale para mapa, listas (Macro camadas) e heatmap.
5. **Celular é primeira classe.** Tudo funciona com o polegar a partir de 360 px.

## 2. Tokens

### 2.1 Cores

| Token | Tailwind | Hex | Uso |
|-------|----------|-----|-----|
| Fundo da página | `bg-slate-50` | `#f8fafc` | `body`, área de conteúdo |
| Superfície | `bg-white` | `#ffffff` | cards, cabeçalho, barra lateral, modais |
| Superfície rebaixada | `bg-slate-50` | `#f8fafc` | caixas de métricas, campos, controles segmentados |
| Borda | `border-slate-200` | `#e2e8f0` | cards, campos, divisórias principais |
| Borda leve | `border-slate-100` | `#f1f5f9` | divisórias internas |
| Texto forte | `text-slate-800` / `900` | `#1e293b` / `#0f172a` | títulos, nomes |
| Texto | `text-slate-600` / `700` | `#475569` / `#334155` | conteúdo |
| Texto suave | `text-slate-500` | `#64748b` | descrições |
| Rótulo | `text-slate-400` | `#94a3b8` | rótulos em caixa alta, placeholders |
| **Marca / primária** | `bg-indigo-600` | `#4f46e5` | logo, botão primário, abas ativas, camadas do mapa, pontos de tag |
| Primária hover | `bg-indigo-700` | `#4338ca` | hover, item em foco |
| Primária clara | `bg-indigo-50` / `border-indigo-100` | `#eef2ff` / `#e0e7ff` | item ativo da navegação, pills de tag, hover de linhas |
| Componente | `bg-sky-600` | `#0284c7` | componentes do mapa (nível 1) |
| Sucesso / ativo | `emerald-500` | `#10b981` | "Servidor ativo", nenhum obsoleto |
| Atenção | `amber-500` | `#f59e0b` | banner de cache local, obsolescência parcial |
| Erro / lacuna | `rose-500` | `#f43f5e` | erros, lacunas, OBSOLETO, sair |
| Escuro | `bg-slate-800` / `900` | `#1e293b` / `#0f172a` | item ativo "Arquitetura E2E", rodapé, editor de código |

Escala de **densidade** (heatmap e Cobertura do mapa): `#c7d2fe` (1) · `#818cf8` (2–3) · `#6366f1` (4–6) · `#4f46e5` (7+); zero = branco com borda `rose-500` tracejada.

Cores de **avatar de sistema** (quadrado com a inicial), escolhidas por hash do nome:
`#f59e0b #ec4899 #6366f1 #0ea5e9 #10b981 #8b5cf6 #f43f5e #14b8a6`.

### 2.2 Tipografia

Fonte **Inter** (Google Fonts) com `ui-sans-serif, system-ui`; código em **JetBrains Mono**.

| Papel | Classe | Tamanho / peso | Exemplo |
|-------|--------|----------------|---------|
| Título da página | `text-2xl md:text-3xl font-extrabold tracking-tight` (em caixa alta quando é o nome do projeto) | 24–30 px / 800–900 | ARQUITETURA CROSS DOMAIN |
| Título de card | `text-base font-extrabold` ou `text-sm font-black uppercase` | 14–16 px | Arquitetura de Redes · E2E |
| Título de camada | `text-lg font-black uppercase tracking-tight` | 18 px / 900 | EXPOSED & ABSTRACTION |
| Rótulo / eyebrow | `text-[9px]–text-[10px] font-black uppercase tracking-widest text-slate-400` | 9–10 px / 900 | NAVEGAÇÃO, ÚLTIMA VERSÃO |
| Item de navegação | `text-xs font-extrabold` (macro camadas em caixa alta, `font-bold`) | 12 px | Arquitetura E2E |
| Corpo | `text-xs`–`text-sm` | 12–14 px / 500 | descrições |
| Métrica | `text-xl–text-2xl font-black tabular-nums` | 20–24 px / 900 | 121 |
| Código | `font-mono text-[11.5px]` | 11.5 px | YAML |

Regras: no máximo duas linhas em títulos; números em colunas com `tabular-nums`; campos de formulário
com **16 px no celular** (`text-base sm:text-sm`) para o iOS não dar zoom.

### 2.3 Espaço, raio, sombra, ícones

- Espaçamento em múltiplos de 4 px. Cards: `p-6 md:p-8` (topo de página), `p-4–p-5` (internos).
  Entre cards: `space-y-8` (página) e `gap-4` (grades).
- Raios: `rounded-lg` 8 px (botões pequenos, chips), `rounded-xl` 12 px (botões, campos, itens de
  navegação), `rounded-2xl` 16 px (cards), `rounded-3xl` 24 px (login, modais), `rounded-full` (pills).
- Sombras: `shadow-sm` em cards e botões; `shadow-lg shadow-indigo-100` só no botão primário e no logo;
  modais `shadow-xl`. Nada de sombras grandes em cards comuns.
- Ícones: **lucide-react**, traço 2, 12–16 px (14 px padrão), na cor do texto ao lado.

## 3. Estrutura de página

```
┌──────────────────────────── cabeçalho 56 px (branco, borda inferior) ──────────────────────────┐
│ ☰  [■] ARQUITETURA CROSS DOMAIN   [ busca ]   ● SERVIDOR ATIVO │ Código Usuários Nome RAG Edit ⚙ ⇥ │
├─────────────── barra lateral 256 px ───┬──────────── conteúdo (slate-50, rolagem) ───────────────┤
│ NAVEGAÇÃO                              │  card do projeto (pills, título, métricas)              │
│ ▣ Arquitetura E2E (ativo escuro)       │  card do mapa E2E (título + níveis numa linha,          │
│   Documentação                         │   canvas em toda a largura, modo Auto)                  │
│ MACRO CAMADAS ▾ camada › bloco › comp. │  diagrama legado (recolhido)                            │
│ CASOS DE USO ▸                         │  cards de diretrizes                                    │
│ CLASSIFICAÇÕES (TAGS) ▸                │                                                         │
├────────────────────────────────────────┴─────────────────────────────────────────────────────────┤
│                 rodapé 32 px slate-900: DESENVOLVIDO POR: EQUIPE DE ARQUITETURA                  │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

## 4. Componentes

| Componente | Especificação |
|------------|---------------|
| **Logo** | quadrado 32 px `bg-indigo-600 rounded-lg`, ícone de grade branco, sombra índigo. |
| **Status do servidor** | pill `bg-slate-50 border-slate-100`, ponto 8 px (emerald = ativo, indigo pulsando = salvando, amber pulsando = cache local), texto 9 px caixa alta. |
| **Botão primário** | `bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-10–11 text-[10px] font-black uppercase tracking-widest`. |
| **Botão secundário** | `bg-white border border-slate-200 text-slate-600 rounded-lg/xl text-[10px] font-extrabold`, hover `border-indigo-300 text-indigo-600`. |
| **Botão de ícone** | 28–32 px, `rounded-lg bg-white border-slate-200 text-slate-400`; destrutivo com hover rosa. |
| **Pill de seção** | `rounded-full text-[8.5–9px] font-bold uppercase tracking-widest`; sólida índigo com ponto branco ("● VISÃO GERAL E2E") ou contorno slate. |
| **Controle segmentado** | contêiner `bg-slate-50 border-slate-200 rounded-xl p-[3px]`; item ativo `bg-white shadow-sm text-slate-800` (abas de visão) ou `bg-indigo-600 text-white` (níveis 0/1/2). |
| **Abas sublinhadas** | texto 10.5 px caixa alta 900; ativa `text-indigo-600 border-b-2 border-indigo-600`. |
| **Card** | `bg-white border border-slate-200 rounded-2xl shadow-sm`. |
| **Caixa de métrica** | `bg-slate-50 border-slate-200 rounded-xl`, rótulo 9 px + número 20 px 900; lacunas em rosa. |
| **Item de navegação** | 36 px, `rounded-xl text-xs font-extrabold`; ativo `bg-slate-800 text-white`; macro camada ativa `bg-indigo-50 text-indigo-700` com ponto índigo e chevron. |
| **Linha de lista** | `px-3 py-2.5`, nome 11 px caixa alta 800 + valor à direita 9.5 px; barra de cobertura 4 px índigo. |
| **Avatar de sistema** | quadrado 20–24 px `rounded-md`, inicial branca 900, cor por hash. |
| **Pill de tag** | `text-[8.5px] font-black uppercase px-1.5 py-[3px] rounded-[5px] bg-indigo-50 text-indigo-700`; OBSOLETO `bg-rose-50 text-rose-700`. |
| **Matriz de tags** | colunas por tag com rótulos 9 px índigo; ponto 8 px `bg-indigo-600` quando o sistema tem a tag. |
| **Campo** | `h-10–11 bg-slate-50 border-slate-200 rounded-xl px-4`, foco `ring-2 ring-indigo-500 bg-white`. |
| **Banner** | faixa `bg-amber-50 border-amber-200` com etiqueta 10 px caixa alta e botão fechar. |
| **Modal** | sobreposição `bg-slate-900/40 backdrop-blur-sm`, painel `rounded-3xl p-6`, cabeçalho com eyebrow índigo. |
| **Alerta de erro** | `bg-rose-50 border-rose-100 text-rose-600 text-[11px] font-bold rounded-xl p-3`. |
| **Editor de código** | `bg-slate-900 text-slate-200 font-mono rounded-xl`. |

## 5. Mapa

**Estilo "blueprint" (v2.8, 07/12)** — substitui o azul aço sólido da v2.7, que o time achou apagado.
Fundo branco com grade de pontos `#e3e8f0` a cada 22 px; contornos nítidos de espessura constante; só a
família Inter no mapa; azul de engenharia em três intensidades; o **barramento é o único elemento sólido**;
nenhum elemento em cor sólida (v2.9); laranja `#ea580c` só na seleção (borda 2 px e etiqueta de sistema destacada); os demais elementos ficam a
28 % de opacidade durante o foco.

| Elemento | Nível 0 (camadas) | Níveis 1 e 2 |
|----------|-------------------|--------------|
| Camada | fundo `#eaf1fd`, borda `#6b8fd1` 1,3 px; título `#0b2a5b` 700 centralizado; linha "N componentes · M sistemas" `#4a6390` | fundo branco, borda `#9fb2cc` 1,2 px; título `#0f2547` 700 à esquerda; selo com nº de componentes `#e8eef8` |
| Bloco | — | fundo `#f3f6fb` sem contorno; título em caixa alta `#5b6b82` |
| Módulo | — | fundo `#edf3fe`, borda `#a9c0e6`; nome `#13325f` 600; hover `#dde9fd` com borda `#3b6fd8` |
| Módulo aberto (nível 2) | — | fundo branco; título no canto `#13325f` 700; etiquetas brancas com borda `#d3dcea` e avatar colorido; sem sistemas → tracejado `#cdd6e3` e "Nenhum sistema cadastrado"; muitos para o zoom → "N sistemas · aproxime para ver" |
| Barramento / camada `barra` | igual às camadas (v2.9): `#eaf1fd`, borda `#6b8fd1`, título `#0b2a5b` girado | igual às camadas (2.9.1): branco, borda `#9fb2cc`, título `#0f2547` girado |
| Moldura | tracejado `#9aa9bf`; rótulo em caixa alta `#64748b` | idem |
| Domínios externos (zona só com caixas) | cartão igual ao das camadas (v2.9) | moldura tracejada; caixas externas brancas tracejadas |

**Nível 0:** título + descrição da camada (até 3 linhas, ≈ metade do título, mínimo 9); contagem na dica.
Títulos de camada/bloco/moldura limitados ao espaço livre acima do primeiro filho (nada se sobrepõe).

**Tipografia (unidades do canvas):** nível 0 até 26 (um tamanho para as camadas, o que cabe na maioria;
camada estreita reduz só o próprio título, mínimo 9) e subtítulo ≈ metade do título; título de camada
11,5 (encolhe até 8 em camada estreita, em vez de cortar); módulos até 10, um tamanho para o mapa (o que
cabe em ~70% das caixas), menores só onde não cabe; sistemas até 6,5, um tamanho para o mapa (o que cabe
em ~70% dos módulos), com etiquetas largas o bastante para o nome antes de cortar. O nome completo fica
sempre na dica ao passar o mouse.

**Modo desenho:** cores e fonte do nível 0 são independentes das do nível 1 (`ovFill`, `ovStroke`,
`ovColor`, `ovSize`); etiquetas de sistema com `sysFill`, `sysColor`, `sysSize`. Sem valor, vale a paleta acima.
Variantes anteriores: azul aço sólido (v2.7) e verde musgo (branch `teste-verde-musgo`).

**Navegação do portal (v2.3):** menu à esquerda com Arquitetura, Documentação, Casos de uso e Tags (sem
o grupo Macro camadas); no celular abre como gaveta pelo botão ☰. Conteúdo até 2048 px de largura.
Rodapé fino (28 px, branco) só a partir de `sm`.

Níveis: **0** camadas · **1** componentes · **2** sistemas. Controles sobre o canvas: trilha (superior esquerdo), zoom, tela cheia e **Visão geral** (superior
direito; no celular, barra inferior direita), indicador de nível (inferior esquerdo) e, para editor/admin com um componente selecionado,
o botão **Adicionar sistema em …** (inferior direito; acima dos controles no celular). Não há relações
(setas) no mapa (RF-101).

**Modo desenho** (`MapDesigner`, admin): moldura índigo (`ring-indigo-100`) em volta do mapa; barra de
ferramentas com botões de 32 px (ativo `indigo-600` com texto branco); canvas com o mesmo desenho do
mapa, seletor Auto/0/1/2 (ativo `slate-900`), guias inteligentes rosa `#ec4899`, minimapa de 176 px no canto inferior direito, menu do botão direito e abas Propriedades/Estrutura no painel; seleção tracejada `indigo-500` com alças brancas de 7 px; painel de propriedades de 288 px à
direita com seções em caixa alta 10 px; paleta de 20 cores + seletor livre. Conexões: linha
`slate-500` 1,3 px com seta, rótulo em pill branca; textos livres `slate-700`.

**Ficha do sistema** (`SystemDrawer`): painel à direita de 460 px (tela cheia no celular), fundo branco,
borda `slate-200`, sombra `2xl`, sobre um véu `slate-900/20`; cabeçalho com camada (caixa alta 9,5 px
`slate-400`), nome 18 px 900 e link do componente `indigo-600`; selos de ciclo de vida
(Em uso `emerald`, Em implantação `sky`, Previsto `indigo`, A descontinuar `amber`, Descontinuado
`slate`) e tags `slate-100`; seções com título em caixa alta 10 px e ícone índigo; fatos em cartões
`slate-50`; campos vazios "Não informado" em itálico `slate-400`; barra de ações fixa no rodapé.

## 6. Responsividade

Breakpoints do Tailwind: `sm` 640 · `md` 768 · `lg` 1024 · `xl` 1280.

| Área | < 640 (celular) | 640–1023 (tablet) | ≥ 1024 | ≥ 1280 |
|------|-----------------|-------------------|--------|--------|
| Cabeçalho | duas linhas: ícones na primeira, busca em largura total na segunda; só ícones nos botões | uma linha, rótulos curtos | completo, com nome/perfil do usuário | completo |
| Navegação lateral | gaveta sobreposta, **começa fechada**, fecha ao escolher item | gaveta (abaixo de 768) / fixa (a partir de 768) | fixa 256 px | fixa |
| Card do projeto | métricas abaixo do título, em coluna | métricas abaixo, em linha | título à esquerda, métricas à direita | idem |
| Mapa E2E | canvas ocupa a tela: `100svh − 220 px` (celular: até 125vw de altura, alinhado ao topo; desktop `100vh − 250 px`, mín. 520 px). Antes: canvas 68vh (mín. 420 px), largura total; controles de zoom 44 px no canto inferior direito; níveis roláveis na horizontal; lista em Macro camadas dentro da gaveta | idem com controles no topo | canvas em toda a largura, altura da janela menos 190 px (mín. 520 px) | idem |
| Grades de cards | 1 coluna | 2 colunas | 3 colunas | 3–4 colunas |
| Tabelas (matriz de tags, usuários) | rolagem horizontal no próprio contêiner | idem | completas | completas |
| Modais | quase tela cheia (margem 12 px), rolagem interna | centralizados | centralizados | centralizados |

Regras gerais:
- Nenhuma tela pode gerar rolagem horizontal da página; conteúdo largo rola dentro do próprio contêiner.
- Alvos de toque ≥ 44 px no celular (zoom do mapa, botões de modal, itens de navegação ≥ 36 px).
- Campos com 16 px no celular. Teclado não pode cobrir o botão de enviar no login.
- Gestos no mapa: um dedo arrasta, pinça dá zoom, toque seleciona; `touch-action: none` só no canvas.
- Teste obrigatório em **390 × 844**, **768 × 1024** e **1440 × 900**.

## 7. Movimento e acessibilidade

- Animações curtas (150–560 ms): voo da câmera do mapa, entrada de menus (`motion/react`).
  Tudo desligado com `prefers-reduced-motion`.
- Foco visível (`ring-2 ring-indigo-500`) em todo controle interativo.
- Botões só com ícone têm `aria-label` ou `title`. Grupos de botões têm `role="group"` e `aria-pressed`.
- Contraste mínimo AA para texto; rótulos `slate-400` só em 9–10 px caixa alta peso 900 sobre branco.
- Textos de interface em pt-BR, frases curtas, sem jargão de implementação.

## 8. Checklist de revisão visual

- [ ] Usa só tokens desta página (sem cores avulsas).
- [ ] Rótulos em caixa alta 9–10 px peso 900; títulos com `tracking-tight`.
- [ ] Mesma cor para o mesmo conceito (camada índigo, componente sky, lacuna rosa).
- [ ] Conferido em 390, 768 e 1440 px, sem rolagem horizontal da página.
- [ ] Alvos de toque e campos com os tamanhos mínimos.
- [ ] Estados vazio, carregando e erro desenhados.
- [ ] Foco visível e rótulos acessíveis.
