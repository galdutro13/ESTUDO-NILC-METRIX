export interface SentenceLengthStats {
  words: number;
  sentences: number;
  mean: number;
  median: number;
  std: number;
  min: number;
  max: number;
}

/**
 * Calcula média (`words_per_sentence`, basic_counts.py:247-248), mediana e
 * desvio-padrão (`sentence_length_standard_deviation`, guten.py:3512-3514).
 */
export function computeSentenceLengthStats(lengths: number[]): SentenceLengthStats {
  const sentences = lengths.length;
  if (sentences === 0) {
    return { words: 0, sentences: 0, mean: 0, median: 0, std: 0, min: 0, max: 0 };
  }

  const words = lengths.reduce((a, b) => a + b, 0);
  const mean = words / sentences;
  const sorted = [...lengths].sort((a, b) => a - b);
  const mid = Math.floor(sentences / 2);
  const median =
    sentences % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const variance =
    lengths.reduce((acc, l) => acc + Math.pow(l - mean, 2), 0) / sentences;

  return {
    words,
    sentences,
    mean,
    median,
    std: Math.sqrt(variance),
    min: sorted[0],
    max: sorted[sorted.length - 1],
  };
}

/**
 * Simula erro clássico do sentenciador NLTK ao quebrar uma abreviação com ponto
 * (ex.: "Dr." ou "Jeffrey C. Hall") em duas sentenças sem alterar o total de palavras.
 */
export function simulateAbbreviationSplit(
  lengths: number[],
  targetIdx = 0
): number[] {
  if (lengths.length === 0) return [];
  const idx = Math.min(Math.max(targetIdx, 0), lengths.length - 1);
  const target = lengths[idx];
  if (target < 4) return [...lengths];
  const left = Math.max(2, Math.round(target * 0.35));
  const right = target - left;
  return [...lengths.slice(0, idx), left, right, ...lengths.slice(idx + 1)];
}

export interface SentenceDispersionStats {
  mean: number;
  stdPop: number;
  stdSample: number;
  min: number;
  max: number;
  cv: number;
}

/**
 * Réplica exata de `SentenceLengthStandardDeviation` (`guten.py:3471-3515`):
 * `np.std(lengths)` aplica `ddof=0` (populacional, divisor S), contrastado
 * aqui com o desvio-padrão amostral (`ddof=1`, divisor S − 1), indefinido para S < 2.
 */
export function computeSentenceDispersion(
  lengths: number[]
): SentenceDispersionStats {
  const n = lengths.length;
  if (n === 0) {
    return { mean: 0, stdPop: 0, stdSample: Number.NaN, min: 0, max: 0, cv: 0 };
  }
  const mean = lengths.reduce((a, b) => a + b, 0) / n;
  const ss = lengths.reduce((acc, l) => acc + Math.pow(l - mean, 2), 0);
  const stdPop = Math.sqrt(ss / n);
  const stdSample = n > 1 ? Math.sqrt(ss / (n - 1)) : Number.NaN;
  return {
    mean,
    stdPop,
    stdSample,
    min: Math.min(...lengths),
    max: Math.max(...lengths),
    cv: mean > 0 ? stdPop / mean : 0,
  };
}

export const SENTENCE_LENGTH_CUTOFFS = {
  CURTA: 11.763,
  MEDIA: 13.027,
  LONGA: 15.908,
} as const;

export interface SentenceBucketStats {
  totalSentences: number;
  mean: number;
  shortCount: number;
  mediumShortCount: number;
  mediumLongCount: number;
  veryLongCount: number;
  shortRatio: number;
  mediumShortRatio: number;
  mediumLongRatio: number;
  veryLongRatio: number;
}

/**
 * Réplica exata de `VeryLongSentencesRate` (`guten.py:3308-3375`, slug `long_sentence_ratio`)
 * com os 3 cortes decimais empíricos 11.763 / 13.027 / 15.908.
 */
export function classifySentenceLengthBuckets(
  lengths: number[]
): SentenceBucketStats {
  const n = lengths.length;
  if (n === 0) {
    return {
      totalSentences: 0,
      mean: 0,
      shortCount: 0,
      mediumShortCount: 0,
      mediumLongCount: 0,
      veryLongCount: 0,
      shortRatio: 0,
      mediumShortRatio: 0,
      mediumLongRatio: 0,
      veryLongRatio: 0,
    };
  }
  let shortCount = 0;
  let mediumShortCount = 0;
  let mediumLongCount = 0;
  let veryLongCount = 0;
  for (const len of lengths) {
    if (len < SENTENCE_LENGTH_CUTOFFS.CURTA) shortCount += 1;
    else if (len < SENTENCE_LENGTH_CUTOFFS.MEDIA) mediumShortCount += 1;
    else if (len < SENTENCE_LENGTH_CUTOFFS.LONGA) mediumLongCount += 1;
    else veryLongCount += 1;
  }
  const mean = lengths.reduce((a, b) => a + b, 0) / n;
  return {
    totalSentences: n,
    mean,
    shortCount,
    mediumShortCount,
    mediumLongCount,
    veryLongCount,
    shortRatio: shortCount / n,
    mediumShortRatio: mediumShortCount / n,
    mediumLongRatio: mediumLongCount / n,
    veryLongRatio: veryLongCount / n,
  };
}
