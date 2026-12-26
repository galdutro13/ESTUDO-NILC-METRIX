# Atlas Interativo do NILC-Metrix

Site interativo de estudo aprofundado das métricas computacionais do **NILC-Metrix** (*Leal et al., 2023*) para o Português Brasileiro, conectando intuição linguística, formulação matemática auditada no código-fonte oficial (`nilc-nlp/nilcmetrix`), visualizações interativas reutilizáveis e análise crítica de vieses estatísticos e limitações de analisadores.

> **Aviso de independência:** este é um projeto educacional independente de estudo e visualização, sem afiliação institucional oficial ao NILC/ICMC-USP. Todas as fórmulas, nomes de métricas, taxonomia e *golden snapshots* são auditados a partir do repositório público e da literatura científica do NILC-Metrix.

- **Site publicado (GitHub Pages):** https://galdutro13.github.io/ESTUDO-NILC-METRIX/

## Arquitetura Estática Híbrida

1. **Estágio 1 — Pipeline Offline de Auditoria (`pipeline/`)**:
   - Extrai a taxonomia oficial de **14 categorias e 200 métricas** de `templates/metrixdoc.html`, os **12 golden snapshots** (46 métricas auditadas por texto) de `tests/goldens/` e a tabela oficial de **171 conectivos** (`env/cohmetrix_pt_br` via `extract_connectives.py`) do repositório oficial `nilc-nlp/nilcmetrix` (commit pinado `5416e43`).
   - Compila as **34 fichas pedagógicas interativas** em YAML (`content/metrics/*/definition.yaml`) cobrindo **14/14 categorias oficiais**, **5/5 (100%) de Índices de Leiturabilidade**, **12 grandes pares dialéticos** em todos os 5 eixos e **6 trilhas guiadas** (`content/tracks/study-tracks.yaml`), validando referências de arquivo/símbolo e consistência matemática em `src/content/generated/catalog.json`.
2. **Estágio 2 — Aplicação Web Estática (`src/`)**:
   - **Vite + React 19 + TypeScript + Tailwind CSS v4 + D3 modular/SVG + KaTeX + Zod**.
   - **Contrato pedagógico fixo de 5 blocos** em cada página de métrica.
   - **6 Famílias Visuais Reutilizáveis** (`TokenLens`, `FormulaLab`, `SyntaxTreeExplorer`, `CohesionArcViewer`, `SemanticSpaceExplorer`, `LexiconProfileBar`) despachadas declarativamente por `VisualizerRegistry.tsx`.
   - **Laboratório de Texto Livre 100% Client-Side (`LiveTextSandbox` + rota `/#/analisar`)**: permite colar qualquer texto em português brasileiro e calcular em tempo real as **13 métricas viáveis no navegador** (9 de superfície/silabificação `CECI`/pronomes + Dale-Chall adaptado + 3 de conectivos com as 171 expressões oficiais), hospedável de forma 100% estática em GitHub Pages ou Vercel.

## Comandos

```bash
# Instalar dependências do frontend
npm install

# Executar servidor de desenvolvimento
npm run dev

# Extrair a tabela oficial de 171 conectivos do clone de auditoria
npm run pipeline:connectives

# Recompilar o catálogo a partir dos YAMLs e oráculos
npm run pipeline:build

# Rodar todos os testes (Python + TypeScript + Vitest) e build de produção
npm run pipeline:test && npm run typecheck && npm run test && npm run build
```

### Vocabulário estático de Dale-Chall

O arquivo `src/content/generated/dalechall.json` contém 62.943 formas familiares. O site e o build usam o arquivo versionado. Somente a regeneração requer a base PostgreSQL restaurada de `env/cohmetrix_pt_br` e o arquivo `tools/listas/list_biderman.txt` do pacote de recursos do NILC-Metrix.

```bash
psql -X -At -v ON_ERROR_STOP=1 -d cohmetrix -c "$(python3 pipeline/scripts/extract_dalechall.py --sql)" |   python3 pipeline/scripts/extract_dalechall.py pipeline/vendor/nilcmetrix/tools/listas/list_biderman.txt
```

A consulta reproduz `get_delaf_word(word).first()` sem filtro gramatical. Como o original não especifica ordenação, o plano do PostgreSQL pode alterar a escolha de lemas ambíguos. A extração de referência usou o índice `delaf_words_word_pos`. Confira o diff e execute `npm test` com o clone oficial em `pipeline/vendor/nilcmetrix` para comparar os 12 textos de referência. O tokenizador do Atlas diverge nas contagens de palavras ou sentenças em quatro deles.

## Como adicionar novas métricas (expansão declarativa — zero código React)

```bash
# 1. Cria scaffold pré-preenchido a partir do manifesto oficial de 200 métricas
python3 pipeline/scripts/scaffold_metric.py subordinate_clauses

# 2. Complete os 5 blocos pedagógicos em content/metrics/subordinate_clauses/definition.yaml
# 3. Recompile o catálogo e valide
npm run pipeline:build && npm run test
```

## Créditos, Referências e Citação

Este atlas foi construído para fins de estudo acadêmico a partir do código-fonte aberto e da documentação oficial do **NILC-Metrix**, desenvolvido pelo **Núcleo Interinstitucional de Linguística Computacional (NILC — ICMC/USP)**:

- **Repositório oficial do NILC-Metrix:** https://github.com/nilc-nlp/nilcmetrix (auditoria fixada no commit `5416e43`).
- **Artigo de referência:**
  > Leal, S. E., Duran, M. S., Scarton, C. E., Hartmann, N. S., & Aluísio, S. M. (2023). *NILC-Metrix: assessing the complexity of written and spoken language in Brazilian Portuguese*. **Language Resources and Evaluation**, 57, 1375–1412. https://doi.org/10.1007/s10579-023-09644-5

```bibtex
@article{leal2023nilcmetrix,
  title   = {NILC-Metrix: assessing the complexity of written and spoken language in Brazilian Portuguese},
  author  = {Leal, Sidney Evaldo and Duran, Magali Sanches and Scarton, Carolina Evaristo and Hartmann, Nathan Siegle and Alu{\'i}sio, Sandra Maria},
  journal = {Language Resources and Evaluation},
  volume  = {57},
  pages   = {1375--1412},
  year    = {2023},
  doi     = {10.1007/s10579-023-09644-5}
}
```

## Licença

Por incorporar o porte de `CECISyllableSeparator` (`ceci.py` — Martins et al., 1998; Cunha, 2014) e a tabela oficial `connectives` (171 entradas) extraídos do repositório `nilc-nlp/nilcmetrix`, este projeto adota a licença **GNU Affero General Public License v3.0 (GNU AGPL-3.0)** — veja [LICENSE](./LICENSE). Todos os direitos sobre o toolkit NILC-Metrix, seus léxicos e seus dados de referência permanecem com seus respectivos autores no NILC/ICMC-USP.
