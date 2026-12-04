# FT-18 · Ferramenta genérica e nova arquitetura

**Status:** implementado (v2) · **Requisitos:** RF-130, RF-131, RNF-060, RNF-061 · **Perfis:** admin (nova arquitetura), todos (portal vazio)

## Objetivo
Usar o mesmo portal para qualquer arquitetura (outro domínio, outro time): apagar tudo, importar
outra planilha e ter o desenho pronto, sem nada do projeto anterior no código.

## Comportamento
- **Nova arquitetura** (Edit, só admin): 1) baixar planilha e backup JSON; 2) digitar `APAGAR TUDO`;
  3) apagar. Remove camadas, componentes, sistemas, tags, casos de uso, imagens e configurações;
  usuários e auditoria ficam.
- **Portal vazio**: o mapa mostra como começar (baixar o modelo, preencher, importar) e a lista
  Macro camadas avisa que não há camadas.
- **Textos do projeto** nas configurações (engrenagem): nome, descrição, versão, data, status,
  etiqueta do ambiente, equipe (rodapé), diretrizes de leitura e contato (os dois cards da página
  inicial só aparecem se preenchidos).
- Nada específico do projeto anterior no código: login mostra "Portal de Arquitetura"; o assistente
  de IA usa um texto genérico e a ficha dos sistemas.
- Exemplo de outro domínio: `examples/arquitetura-exemplo.csv` (varejo).

## Onde está no código
| Camada | Arquivos |
|--------|----------|
| Frontend | `src/components/NewArchitecturePanel.tsx`, `src/components/E2EMap.tsx` (estado vazio), `src/components/E2EArchitectureView.tsx`, `src/App.tsx` (configurações) |
| Backend | `app/routers/code.py` (`/export/backup`, `/admin/reset`), `app/rag.py` |

## Critérios de aceite
- [x] Apagar e importar o exemplo de varejo produz um desenho legível sem ajustes.
- [x] Editor recebe 403 ao tentar apagar; sem a frase de confirmação, 400.

## Testes
`test_reset_requires_admin`, `test_backup_and_reset_new_architecture`, `test_example_export_roundtrip_is_identical`.
