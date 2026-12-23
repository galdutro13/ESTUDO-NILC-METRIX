import type { TokenAnnotation } from '../schema/metric.schema';

export interface LexiconProfileSummary {
  mean: number;
  std: number;
  totalContentWords: number;
  coveredWords: number;
  oovWords: number;
  coverageRate: number;
  bands: {
    b1_25: number;
    b25_4: number;
    b4_55: number;
    b55_7: number;
  };
}

/**
 * Réplica de `ConcretudeMean`, `ConcretudeStd` e faixas em
 * `nilc-nlp/nilcmetrix/text_metrics/metrics/guten.py:47-390`, com suporte opcional
 * à simulação didática de imputação OOV.
 */
export function computeLexiconProfile(
  tokens: TokenAnnotation[],
  options: { imputeOov?: boolean; oovValue?: number } = {}
): LexiconProfileSummary {
  const { imputeOov = false, oovValue = 2.0 } = options;
  const contentTokens = tokens.filter((t) => t.isContentWord === true);
  const coveredValues: number[] = [];
  const effectiveValues: number[] = [];

  for (const tok of contentTokens) {
    if (typeof tok.lexiconScore === 'number') {
      coveredValues.push(tok.lexiconScore);
      effectiveValues.push(tok.lexiconScore);
    } else if (imputeOov) {
      effectiveValues.push(oovValue);
    }
  }

  const n = effectiveValues.length;
  const mean = n ? effectiveValues.reduce((a, b) => a + b, 0) / n : 0;
  const variance = n
    ? effectiveValues.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / n
    : 0;

  let b1_25 = 0;
  let b25_4 = 0;
  let b4_55 = 0;
  let b55_7 = 0;

  for (const v of effectiveValues) {
    if (v < 2.5) b1_25 += 1;
    else if (v < 4.0) b25_4 += 1;
    else if (v < 5.5) b4_55 += 1;
    else b55_7 += 1;
  }

  return {
    mean,
    std: Math.sqrt(variance),
    totalContentWords: contentTokens.length,
    coveredWords: coveredValues.length,
    oovWords: contentTokens.length - coveredValues.length,
    coverageRate: contentTokens.length ? coveredValues.length / contentTokens.length : 0,
    bands: {
      b1_25: n ? b1_25 / n : 0,
      b25_4: n ? b25_4 / n : 0,
      b4_55: n ? b4_55 / n : 0,
      b55_7: n ? b55_7 / n : 0,
    },
  };
}
