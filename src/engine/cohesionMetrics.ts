import type {
  CohesionLink,
  SentenceAnnotation,
  TokenAnnotation,
} from '../schema/metric.schema';

export interface ArgumentOverlapResult {
  score: number;
  matches: number;
  pairs: number;
  links: CohesionLink[];
}

/**
 * Réplica exata de `AdjacentArgumentOverlap` e `ArgumentOverlap`
 * (`nilc-nlp/nilcmetrix/text_metrics/metrics/coref.py:62-162`).
 */
export function computeArgumentOverlap(
  sentences: TokenAnnotation[][],
  mode: 'adjacent' | 'all' = 'adjacent'
): ArgumentOverlapResult {
  if (sentences.length <= 1) {
    return { score: 0, matches: 0, pairs: 0, links: [] };
  }

  const argSentences = sentences.map((sent) =>
    sent.filter(
      (tok) =>
        tok.highlightTag === 'arg' ||
        tok.pos === 'N' ||
        tok.pos === 'NPROP' ||
        tok.pos?.startsWith('PRO')
    )
  );

  const links: CohesionLink[] = [];
  let matches = 0;
  let pairs = 0;

  for (let i = 0; i < argSentences.length; i++) {
    const jStart = i + 1;
    const jEnd = mode === 'adjacent' ? Math.min(i + 2, argSentences.length) : argSentences.length;

    for (let j = jStart; j < jEnd; j++) {
      pairs += 1;
      for (const t1 of argSentences[i]) {
        for (const t2 of argSentences[j]) {
          if (t1.text.toLowerCase() === t2.text.toLowerCase()) {
            matches += 1;
            links.push({
              fromSentence: i,
              toSentence: j,
              fromTokenId: t1.id,
              toTokenId: t2.id,
              sharedLemma: t1.text.toLowerCase(),
              kind: j === i + 1 ? 'adjacent' : 'global',
            });
          }
        }
      }
    }
  }

  return {
    score: pairs ? matches / pairs : 0,
    matches,
    pairs,
    links,
  };
}

export function cosineSimilarity(v1: number[], v2: number[]): number {
  let dot = 0;
  let n1 = 0;
  let n2 = 0;
  const len = Math.min(v1.length, v2.length);
  for (let i = 0; i < len; i++) {
    dot += v1[i] * v2[i];
    n1 += v1[i] * v1[i];
    n2 += v2[i] * v2[i];
  }
  const denom = Math.sqrt(n1) * Math.sqrt(n2);
  return denom ? dot / denom : 0;
}

/**
 * Réplica exata de `LsaSentenceAdjacentMean` (`text_metrics/metrics/lsa.py:42-95`).
 */
export function computeLsaAdjacentMean(topicVectors: number[][]): {
  adjacentMean: number;
  allPairsMean: number;
  matrix: number[][];
} {
  const n = topicVectors.length;
  const matrix: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => cosineSimilarity(topicVectors[i], topicVectors[j]))
  );

  if (n < 2) {
    return { adjacentMean: 0, allPairsMean: 0, matrix };
  }

  let adjSum = 0;
  for (let i = 0; i < n - 1; i++) {
    adjSum += matrix[i][i + 1];
  }

  let allSum = 0;
  let allCount = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      allSum += matrix[i][j];
      allCount += 1;
    }
  }

  return {
    adjacentMean: adjSum / (n - 1),
    allPairsMean: allCount ? allSum / allCount : 0,
    matrix,
  };
}

/**
 * Réplica exata de `AdjacentStemOverlap` (`coref.py:213-267` + `resource_pool.py:403-427`):
 * compara lemas DELAF (sem POS) de palavras de conteúdo em sentenças adjacentes ou globais.
 */
export function computeStemOverlap(
  sentences: TokenAnnotation[][],
  mode: 'adjacent' | 'all' = 'adjacent',
  matchBy: 'lemma' | 'exact' = 'lemma'
): ArgumentOverlapResult {
  if (sentences.length <= 1) {
    return { score: 0, matches: 0, pairs: 0, links: [] };
  }

  const cwSentences = sentences.map((sent) =>
    sent.filter((tok) => tok.isContentWord === true)
  );

  const links: CohesionLink[] = [];
  let matches = 0;
  let pairs = 0;

  for (let i = 0; i < cwSentences.length; i++) {
    const jStart = i + 1;
    const jEnd = mode === 'adjacent' ? Math.min(i + 2, cwSentences.length) : cwSentences.length;

    for (let j = jStart; j < jEnd; j++) {
      pairs += 1;
      for (const t1 of cwSentences[i]) {
        const k1 = (matchBy === 'lemma' ? t1.lemma ?? t1.text : t1.text).toLowerCase();
        for (const t2 of cwSentences[j]) {
          const k2 = (matchBy === 'lemma' ? t2.lemma ?? t2.text : t2.text).toLowerCase();
          if (k1 === k2) {
            matches += 1;
            links.push({
              fromSentence: i,
              toSentence: j,
              fromTokenId: t1.id,
              toTokenId: t2.id,
              sharedLemma: k1,
              kind: j === i + 1 ? 'adjacent' : 'global',
            });
          }
        }
      }
    }
  }

  return {
    score: pairs ? matches / pairs : 0,
    matches,
    pairs,
    links,
  };
}

export interface LsaGivennessStep {
  sentenceIndex: number;
  givenness: number;
  novelty: number;
  adjacentCosine: number;
  cumulativeVector: number[];
}

/**
 * Réplica exata de `LsaGivennessMean` (`lsa.py:259-302`):
 * cosseno entre S_i e o vetor acumulado de todos os tokens anteriores (S_0..S_{i-1}).
 */
export function computeLsaGivenness(topicVectors: number[][]): {
  givennessMean: number;
  adjacentMean: number;
  steps: LsaGivennessStep[];
} {
  const n = topicVectors.length;
  if (n < 2) {
    return { givennessMean: 0, adjacentMean: 0, steps: [] };
  }

  let cum = [...topicVectors[0]];
  const steps: LsaGivennessStep[] = [];

  for (let i = 1; i < n; i++) {
    const giv = cosineSimilarity(topicVectors[i], cum);
    const adj = cosineSimilarity(topicVectors[i], topicVectors[i - 1]);
    steps.push({
      sentenceIndex: i,
      givenness: giv,
      novelty: Math.max(0, 1 - giv),
      adjacentCosine: adj,
      cumulativeVector: [...cum],
    });
    cum = cum.map((v, d) => v + topicVectors[i][d]);
  }

  const givennessMean =
    steps.reduce((acc, s) => acc + s.givenness, 0) / steps.length;
  const adjacentMean =
    steps.reduce((acc, s) => acc + s.adjacentCosine, 0) / steps.length;

  return { givennessMean, adjacentMean, steps };
}

export interface CrossEntropySentenceStat {
  sentenceIndex: number;
  charLength: number;
  wordCount: number;
  logProb: number;
  charEntropy: number;
  tokenEntropy: number;
}

export interface CrossEntropyStats {
  charEntropyMean: number;
  tokenEntropyMean: number;
  approxPerplexity: number;
  perSentence: CrossEntropySentenceStat[];
}

/**
 * Réplica exata de `CrossEntropy.value_for_text` (`syntax.py:258-282`):
 * `-1 / len(sent) * lm.score(sent)` divide a log10-probabilidade do KenLM pelo
 * número de CARACTERES da string limpa (contrastado com a divisão por palavras/tokens).
 */
export function computeCrossEntropyStats(
  sentences: SentenceAnnotation[]
): CrossEntropyStats {
  if (sentences.length === 0) {
    return {
      charEntropyMean: 0,
      tokenEntropyMean: 0,
      approxPerplexity: 1,
      perSentence: [],
    };
  }

  const perSentence: CrossEntropySentenceStat[] = sentences.map((s) => {
    const logProb = s.kenlmLogProb ?? -35;
    const charLength = Math.max(s.charLength ?? s.text.trim().length, 1);
    const wordCount = Math.max(s.tokens.length, 1);
    const charEntropy = -logProb / charLength;
    const tokenEntropy = -logProb / wordCount;
    return {
      sentenceIndex: s.index,
      charLength,
      wordCount,
      logProb,
      charEntropy,
      tokenEntropy,
    };
  });

  const charEntropyMean =
    perSentence.reduce((a, b) => a + b.charEntropy, 0) / perSentence.length;
  const tokenEntropyMean =
    perSentence.reduce((a, b) => a + b.tokenEntropy, 0) / perSentence.length;

  return {
    charEntropyMean,
    tokenEntropyMean,
    approxPerplexity: Math.pow(10, tokenEntropyMean),
    perSentence,
  };
}

export interface AnaphoricCandidateLink {
  fromSentence: number;
  toSentence: number;
  fromTokenId: number;
  toTokenId: number;
  nounText: string;
  pronounText: string;
  category: string;
  isDuplicate: boolean;
  kind: 'adjacent' | 'global';
}

export interface AnaphoricPronounSummary {
  sentenceIndex: number;
  tokenId: number;
  text: string;
  category: string;
  candidateCount: number;
  duplicateCount: number;
}

export interface AnaphoricCandidatesResult {
  score: number;
  totalCandidates: number;
  duplicateCandidates: number;
  pronounCount: number;
  links: AnaphoricCandidateLink[];
  perPronoun: AnaphoricPronounSummary[];
}

function matchGenderNumber(nounGn?: string, pronGn?: string): boolean {
  if (!nounGn || !pronGn) return false;
  if (pronGn === 'ap') return nounGn === 'mp' || nounGn === 'fp';
  if (pronGn === 'as') return nounGn === 'ms' || nounGn === 'fs';
  return nounGn === pronGn;
}

/**
 * Réplica exata de `AnaphoricReferencesBase` (`anaphoras.py:26-123, 267-318`):
 * `windowSize = 5` corresponde a `anaphoric_refs` e `windowSize = 1` a `adjacent_refs`;
 * `deduplicate = false` reproduz o comportamento oficial sem deduplicação de substantivos repetidos.
 */
export function computeAnaphoricCandidates(
  sentences: SentenceAnnotation[],
  options: { windowSize?: number; deduplicate?: boolean } = {}
): AnaphoricCandidatesResult {
  const { windowSize = 5, deduplicate = false } = options;
  if (sentences.length <= 1) {
    return {
      score: 0,
      totalCandidates: 0,
      duplicateCandidates: 0,
      pronounCount: 0,
      links: [],
      perPronoun: [],
    };
  }

  const links: AnaphoricCandidateLink[] = [];
  const perPronoun: AnaphoricPronounSummary[] = [];
  let totalCandidates = 0;
  let duplicateCandidates = 0;
  let pronounCount = 0;

  for (let i = 1; i < sentences.length; i++) {
    const startPrev = Math.max(i - windowSize, 0);
    for (const tok of sentences[i].tokens) {
      if (tok.highlightTag !== 'anaphor') continue;
      pronounCount += 1;
      const cat = tok.genderNumber ?? '';
      const seen = new Set<string>();
      let candsForPron = 0;
      let dupsForPron = 0;

      for (let prev = startPrev; prev < i; prev++) {
        for (const cand of sentences[prev].tokens) {
          if ((cand.pos === 'N' || cand.pos === 'NPROP') && matchGenderNumber(cand.genderNumber, cat)) {
            const key = cand.text.toLowerCase();
            const isDup = seen.has(key);
            if (isDup) {
              dupsForPron += 1;
              duplicateCandidates += 1;
              if (deduplicate) continue;
            } else {
              seen.add(key);
            }
            candsForPron += 1;
            totalCandidates += 1;
            links.push({
              fromSentence: prev,
              toSentence: i,
              fromTokenId: cand.id,
              toTokenId: tok.id,
              nounText: cand.text,
              pronounText: tok.text,
              category: cat,
              isDuplicate: isDup,
              kind: prev === i - 1 ? 'adjacent' : 'global',
            });
          }
        }
      }

      perPronoun.push({
        sentenceIndex: i,
        tokenId: tok.id,
        text: tok.text,
        category: cat,
        candidateCount: candsForPron,
        duplicateCount: dupsForPron,
      });
    }
  }

  return {
    score: pronounCount > 0 ? totalCandidates / pronounCount : 0,
    totalCandidates,
    duplicateCandidates,
    pronounCount,
    links,
    perPronoun,
  };
}
