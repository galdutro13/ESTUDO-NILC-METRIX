# Atlas Interativo do NILC-Metrix

Site interativo de estudo aprofundado das métricas computacionais do **NILC-Metrix** (*Leal et al., 2023*) para o Português Brasileiro, conectando intuição linguística, formulação matemática auditada no código-fonte oficial (`nilc-nlp/nilcmetrix`), visualizações interativas reutilizáveis e análise crítica de vieses estatísticos e limitações de analisadores.

## Arquitetura Estática Híbrida

1. **Estágio 1 — Pipeline Offline de Auditoria (`pipeline/`)**:
   - Extrai a taxonomia oficial de **14 categorias e 200 métricas** de `templates/metrixdoc.html` e os **12 golden snapshots** (38 métricas auditadas por texto) de `tests/goldens/` do repositório oficial `nilc-nlp/nilcmetrix` (commit pinado `5416e43`).
   - Compila as **26 fichas pedagógicas interativas** em YAML (`content/metrics/*/definition.yaml`) cobrindo **14/14 categorias oficiais**, **8 grandes pares dialéticos** em todos os 5 eixos e **5 trilhas guiadas** (`content/tracks/study-tracks.yaml`), validando referências de arquivo/símbolo e consistência matemática em `src/content/generated/catalog.json`.
2. **Estágio 2 — Aplicação Web Estática (`src/`)**:
   - **Vite + React 19 + TypeScript + Tailwind CSS v4 + D3 modular/SVG + KaTeX + Zod**.
   - **Contrato pedagógico fixo de 5 blocos** em cada página de métrica.
   - **6 Famílias Visuais Reutilizáveis** (`TokenLens`, `FormulaLab`, `SyntaxTreeExplorer`, `CohesionArcViewer`, `SemanticSpaceExplorer`, `LexiconProfileBar`) despachadas declarativamente por `VisualizerRegistry.tsx`.
   - **Motor didático puro em TypeScript (`src/engine/`)** para simulações ao vivo no navegador, hospedável de forma 100% estática em GitHub Pages ou Vercel.

## Comandos

```bash
# Instalar dependências do frontend
npm install

# Executar servidor de desenvolvimento
npm run dev

# Recompilar o catálogo a partir dos YAMLs e oráculos
npm run pipeline:build

# Rodar todos os testes (Python + TypeScript + Vitest) e build de produção
npm run pipeline:test && npm run typecheck && npm run test && npm run build
```

## Como adicionar novas métricas (expansão declarativa — zero código React)

```bash
# 1. Cria scaffold pré-preenchido a partir do manifesto oficial de 200 métricas
python3 pipeline/scripts/scaffold_metric.py cross_entropy

# 2. Complete os 5 blocos pedagógicos em content/metrics/cross_entropy/definition.yaml
# 3. Recompile o catálogo e valide
npm run pipeline:build && npm run test
```
