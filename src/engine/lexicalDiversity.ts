/**
 * Métricas de Diversidade Lexical auditadas em:
 * - `nilc-nlp/nilcmetrix/text_metrics/metrics/tokens.py` (TTR, Brunet, Honoré)
 * - `nilc-nlp/nilcmetrix/text_metrics/resource_pool.py:567-602` (_mattr)
 */

export function computeClassicTtr(tokens: string[]): number {
  if (tokens.length === 0) return 0;
  const types = new Set(tokens.map((t) => t.toLowerCase()));
  return types.size / tokens.length;
}

/**
 * Réplica exata de `DefaultResourcePool._mattr(tokens, w=100)` em `resource_pool.py:567-602`.
 */
export function computeMattr(tokens: string[], windowSize = 100): number {
  const n = tokens.length;
  if (n === 0) return 0;

  const lowered = tokens.map((t) => t.toLowerCase());
  const w = Math.min(windowSize, n);
  const freq = new Map<string, number>();

  for (let i = 0; i < w; i++) {
    freq.set(lowered[i], (freq.get(lowered[i]) ?? 0) + 1);
  }

  let sumRatios = freq.size / w;
  let windowCount = 1;

  for (let p = 1; p <= n - w; p++) {
    const outTok = lowered[p - 1];
    const outCount = freq.get(outTok) ?? 0;
    if (outCount <= 1) {
      freq.delete(outTok);
    } else {
      freq.set(outTok, outCount - 1);
    }

    const inTok = lowered[p + w - 1];
    freq.set(inTok, (freq.get(inTok) ?? 0) + 1);
    sumRatios += freq.size / w;
    windowCount += 1;
  }

  return sumRatios / windowCount;
}

/**
 * Réplica exata de `BrunetIndex.value_for_text` (`tokens.py:241-247`):
 * W = N ** (V ** -0.165)
 */
export function computeBrunet(
  tokenCount: number,
  typeCount: number,
  constantA = 0.165
): number {
  if (tokenCount <= 0 || typeCount <= 0) return 0;
  return Math.pow(tokenCount, Math.pow(typeCount, -constantA));
}

export function computeBrunetFromTokens(tokens: string[], constantA = 0.165): number {
  const types = new Set(tokens.map((t) => t.toLowerCase()));
  return computeBrunet(tokens.length, types.size, constantA);
}

/**
 * Réplica exata de `HoroneStatistic.value_for_text` (`tokens.py:292-306`):
 * R = 100 * log10(N) / (1 - V1 / V), com guarda divisor=0.1 se V1 == V.
 */
export function computeHonore(tokens: string[]): number {
  if (tokens.length === 0) return 0;
  const counts = new Map<string, number>();
  for (const raw of tokens) {
    const w = raw.toLowerCase();
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const v = counts.size;
  if (v === 0) return 0;
  let v1 = 0;
  for (const c of counts.values()) {
    if (c === 1) v1 += 1;
  }
  let divisor = 1 - v1 / v;
  if (divisor === 0) divisor = 0.1;
  return (100 * Math.log10(tokens.length)) / divisor;
}

export interface HonoreParametricResult {
  score: number;
  divisor: number;
  guardTriggered: boolean;
}

/**
 * Avalia Honoré R de forma paramétrica a partir de N e da razão V1/V,
 * replicando a guarda oficial `if divisor == 0: divisor = 0.1` (`tokens.py:300-304`).
 */
export function computeHonoreParametric(
  nTokens: number,
  hapaxRatio: number,
  useOfficialGuard = true
): HonoreParametricResult {
  if (nTokens <= 1) return { score: 0, divisor: 1, guardTriggered: false };
  const clamped = Math.min(1, Math.max(0, hapaxRatio));
  const rawDivisor = Number((1 - clamped).toFixed(6));
  if (rawDivisor <= 0) {
    if (useOfficialGuard) {
      return {
        score: (100 * Math.log10(nTokens)) / 0.1,
        divisor: 0.1,
        guardTriggered: true,
      };
    }
    return { score: Infinity, divisor: 0, guardTriggered: false };
  }
  return {
    score: (100 * Math.log10(nTokens)) / rawDivisor,
    divisor: rawDivisor,
    guardTriggered: false,
  };
}

export function buildHonoreSingularitySeries(nTokens: number): Array<{
  hapaxRatio: number;
  score: number;
  guardTriggered: boolean;
}> {
  const ratios: number[] = [];
  for (let p = 20; p <= 96; p += 4) ratios.push(p / 100);
  ratios.push(0.97, 0.98, 0.99, 1.0);
  return ratios.map((r) => {
    const res = computeHonoreParametric(nTokens, r, true);
    return {
      hapaxRatio: r,
      score: res.score,
      guardTriggered: res.guardTriggered,
    };
  });
}

export interface LengthBiasPoint {
  n: number;
  v: number;
  classicTtr: number;
  mattr: number;
  brunet: number;
}

export function buildLengthBiasSeries(
  tokens: string[],
  windowSize = 100,
  step = 10
): LengthBiasPoint[] {
  const points: LengthBiasPoint[] = [];
  for (let n = Math.min(20, tokens.length); n <= tokens.length; n += step) {
    const slice = tokens.slice(0, n);
    const v = new Set(slice.map((t) => t.toLowerCase())).size;
    points.push({
      n,
      v,
      classicTtr: v / n,
      mattr: computeMattr(slice, windowSize),
      brunet: computeBrunet(n, v),
    });
  }
  if (points.length === 0 || points[points.length - 1].n !== tokens.length) {
    const v = new Set(tokens.map((t) => t.toLowerCase())).size;
    points.push({
      n: tokens.length,
      v,
      classicTtr: tokens.length ? v / tokens.length : 0,
      mattr: computeMattr(tokens, windowSize),
      brunet: computeBrunet(tokens.length, v),
    });
  }
  return points;
}

/**
 * Curva paramétrica baseada na Lei de Heaps (V = min(N, round(k * N^beta)))
 * para explorar o comportamento assintótico de Brunet W vs. TTR clássica.
 */
export function simulateHeapsPoint(n: number, richnessFactor: number, beta = 0.68): {
  n: number;
  v: number;
  classicTtr: number;
  brunet: number;
} {
  // Mapeia richnessFactor [0.45, 0.95] para um coeficiente realista de Heaps em PT-BR
  const k = 1.6 + richnessFactor * 2.8;
  const v = Math.max(1, Math.min(n, Math.round(k * Math.pow(n, beta))));
  return {
    n,
    v,
    classicTtr: v / n,
    brunet: computeBrunet(n, v),
  };
}
