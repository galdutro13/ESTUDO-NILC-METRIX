import type { ConstituencyNode, TokenAnnotation } from '../schema/metric.schema';

const IGNORED_DEP_RELS = new Set(['TOP', 'ROOT', 'p', 'root', 'punct']);

export interface DependencyEdgeDetail {
  depId: number;
  headId: number;
  depText: string;
  headText: string;
  rel: string;
  distance: number;
}

export interface DependencyDistanceResult {
  meanSentenceSum: number;
  meanDependencyDistance: number;
  perSentenceSums: number[];
  totalEdges: number;
  edgesBySentence: DependencyEdgeDetail[][];
}

/**
 * Réplica exata de `DependencyDistance.value_for_text`
 * (`nilc-nlp/nilcmetrix/text_metrics/metrics/syntax.py:240-255`).
 */
export function computeDependencyDistance(
  sentences: TokenAnnotation[][]
): DependencyDistanceResult {
  const perSentenceSums: number[] = [];
  const edgesBySentence: DependencyEdgeDetail[][] = [];
  let totalEdges = 0;
  let totalSum = 0;

  for (const tokens of sentences) {
    const byId = new Map<number, TokenAnnotation>();
    for (const tok of tokens) byId.set(tok.id, tok);

    let sentSum = 0;
    const edges: DependencyEdgeDetail[] = [];

    for (const tok of tokens) {
      const rel = tok.depRel;
      const head = tok.headId ?? 0;
      if (!rel || IGNORED_DEP_RELS.has(rel) || head <= 0) continue;

      const dist = Math.abs(tok.id - head);
      sentSum += dist;
      totalSum += dist;
      totalEdges += 1;

      edges.push({
        depId: tok.id,
        headId: head,
        depText: tok.text,
        headText: byId.get(head)?.text ?? 'ROOT',
        rel,
        distance: dist,
      });
    }

    perSentenceSums.push(sentSum);
    edgesBySentence.push(edges);
  }

  return {
    meanSentenceSum: sentences.length ? totalSum / sentences.length : 0,
    meanDependencyDistance: totalEdges ? totalSum / totalEdges : 0,
    perSentenceSums,
    totalEdges,
    edgesBySentence,
  };
}

export interface YngveLeafDetail {
  word: string;
  label: string;
  pathWeights: number[];
  pathLabels: string[];
  score: number;
}

export interface YngveTreeResult {
  sentenceScore: number;
  leaves: YngveLeafDetail[];
}

/**
 * Réplica exata de `YngveComplexity.value_for_text`
 * (`nilc-nlp/nilcmetrix/text_metrics/metrics/syntax.py:81-99`).
 */
export function computeYngveFromTree(root: ConstituencyNode): YngveTreeResult {
  const leaves: YngveLeafDetail[] = [];

  function walk(
    node: ConstituencyNode,
    pathWeights: number[],
    pathLabels: string[]
  ): void {
    const children = node.children;
    if (!children || children.length === 0) {
      const score = pathWeights.reduce((acc, w) => acc + w, 0);
      leaves.push({
        word: node.word ?? '',
        label: node.label,
        pathWeights,
        pathLabels: [...pathLabels, node.label],
        score,
      });
      return;
    }

    const count = children.length;
    for (let i = 0; i < count; i++) {
      // Filho mais à direita recebe peso 0, penúltimo 1, etc.
      const weight = count - 1 - i;
      walk(children[i], [...pathWeights, weight], [...pathLabels, node.label]);
    }
  }

  walk(root, [], []);
  const sentenceScore = leaves.length
    ? leaves.reduce((acc, l) => acc + l.score, 0) / leaves.length
    : 0;

  return { sentenceScore, leaves };
}

export interface FrazierLeafDetail {
  word: string;
  label: string;
  pathLabels: string[];
  score: number;
}

export interface FrazierTreeResult {
  sentenceScore: number;
  leaves: FrazierLeafDetail[];
  maxTrigramStart: number;
  maxTrigramEnd: number;
  meanWordScore: number;
}

const SENTENCE_NODE_LABELS = new Set(['S', 'SBAR']);

/**
 * Réplica exata de `FrazierComplexity.value_for_text` (`syntax.py:153-191`):
 * sobe enquanto o nó for filho 0 (+1.5 em nós sentenciais 'S', +1 nos demais)
 * e retorna o máximo da soma de trigramas contíguos na sentença.
 */
export function computeFrazierFromTree(root: ConstituencyNode): FrazierTreeResult {
  const effectiveRoot =
    root.label === 'ROOT' && root.children && root.children.length > 0
      ? root.children[0]
      : root;

  const leaves: FrazierLeafDetail[] = [];

  function walk(
    node: ConstituencyNode,
    ancestors: Array<{ label: string; childIdx: number }>
  ): void {
    const children = node.children;
    if (!children || children.length === 0) {
      let score = 0;
      const pathLabels: string[] = [];
      for (let i = ancestors.length - 1; i >= 0; i--) {
        const anc = ancestors[i];
        if (anc.childIdx !== 0) break;
        score += SENTENCE_NODE_LABELS.has(anc.label) ? 1.5 : 1.0;
        pathLabels.push(anc.label);
      }
      leaves.push({
        word: node.word ?? '',
        label: node.label,
        pathLabels,
        score,
      });
      return;
    }

    for (let i = 0; i < children.length; i++) {
      walk(children[i], [...ancestors, { label: node.label, childIdx: i }]);
    }
  }

  walk(effectiveRoot, []);

  const scores = leaves.map((l) => l.score);
  const meanWordScore = scores.length
    ? scores.reduce((a, b) => a + b, 0) / scores.length
    : 0;

  if (scores.length < 3) {
    const total = scores.reduce((a, b) => a + b, 0);
    return {
      sentenceScore: total,
      leaves,
      maxTrigramStart: 0,
      maxTrigramEnd: Math.max(0, scores.length - 1),
      meanWordScore,
    };
  }

  let bestSum = -1;
  let bestStart = 0;
  for (let i = 0; i <= scores.length - 3; i++) {
    const tri = scores[i] + scores[i + 1] + scores[i + 2];
    if (tri > bestSum) {
      bestSum = tri;
      bestStart = i;
    }
  }

  return {
    sentenceScore: bestSum,
    leaves,
    maxTrigramStart: bestStart,
    maxTrigramEnd: bestStart + 2,
    meanWordScore,
  };
}

export interface MeanNounPhraseResult {
  meanOfSentenceMeans: number;
  globalNpMean: number;
  maxNpSize: number;
  totalNps: number;
  perSentenceMeans: number[];
  perSentenceNpSizes: number[][];
}

/**
 * Réplica exata de `MeanNounPhrase.value_for_text` (`text_metrics/metrics/guten.py:5469-5472`):
 * média por sentença dos tamanhos de NPs de alto nível, seguida pela média entre sentenças.
 */
export function computeMeanNounPhrase(
  sentences: TokenAnnotation[][]
): MeanNounPhraseResult {
  const perSentenceMeans: number[] = [];
  const perSentenceNpSizes: number[][] = [];
  const allSizes: number[] = [];

  for (const tokens of sentences) {
    const groups = new Map<number, number>();
    for (const tok of tokens) {
      if (tok.npGroupId !== undefined) {
        groups.set(tok.npGroupId, (groups.get(tok.npGroupId) ?? 0) + 1);
      }
    }
    const sizes = Array.from(groups.values());
    perSentenceNpSizes.push(sizes);
    if (sizes.length > 0) {
      allSizes.push(...sizes);
      perSentenceMeans.push(sizes.reduce((a, b) => a + b, 0) / sizes.length);
    } else {
      perSentenceMeans.push(0);
    }
  }

  const meanOfSentenceMeans = perSentenceMeans.length
    ? perSentenceMeans.reduce((a, b) => a + b, 0) / perSentenceMeans.length
    : 0;
  const globalNpMean = allSizes.length
    ? allSizes.reduce((a, b) => a + b, 0) / allSizes.length
    : 0;

  return {
    meanOfSentenceMeans,
    globalNpMean,
    maxNpSize: allSizes.length ? Math.max(...allSizes) : 0,
    totalNps: allSizes.length,
    perSentenceMeans,
    perSentenceNpSizes,
  };
}

