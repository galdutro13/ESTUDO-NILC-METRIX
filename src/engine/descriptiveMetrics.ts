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
