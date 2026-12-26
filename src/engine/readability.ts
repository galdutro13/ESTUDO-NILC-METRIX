import { separateSyllablesCeci } from './ceciSyllabifier';
import { tokenizePortugueseText } from './ptTokenizer';

export interface FleschAnalysis {
  words: number;
  sentences: number;
  syllables: number;
  asl: number;
  asw: number;
  score: number;
  band: { labelPt: string; tone: 'low' | 'mid' | 'high' };
  tokenizedSentences: Array<{
    text: string;
    tokens: Array<{ text: string; syllables: string[] }>;
  }>;
}

/**
 * Divisor silábico para Português Brasileiro baseado no porte fiel do
 * `CECISyllableSeparator` (ReGra, Martins et al., 1998), padrão oficial do NILC-Metrix.
 */
export function splitSyllablesPt(word: string): string[] {
  return separateSyllablesCeci(word);
}

/**
 * Fórmula oficial do Índice Flesch adaptado ao português (Martins et al., 1996)
 * auditada em `nilc-nlp/nilcmetrix/text_metrics/metrics/basic_counts.py:73-74`.
 */
export function computeFleschPt(asl: number, asw: number): number {
  // Coeficientes em milésimos para preservar o arredondamento de casos como −100,895.
  return (248835 - 1015 * asl - 84600 * asw) / 1000;
}

export function classifyFleschBand(score: number): {
  labelPt: string;
  tone: 'low' | 'mid' | 'high';
} {
  if (score >= 75) return { labelPt: 'Muito fácil', tone: 'low' };
  if (score >= 50) return { labelPt: 'Fácil / Acessível', tone: 'mid' };
  if (score >= 25) return { labelPt: 'Difícil', tone: 'mid' };
  return { labelPt: 'Muito difícil', tone: 'high' };
}

export function tokenizePortugueseWords(text: string): string[] {
  return tokenizePortugueseText(text).words.map((w) => w.text);
}

export function analyzeFleschText(
  text: string,
  catalogSyllables?: ReadonlyMap<string, string[]>
): FleschAnalysis {
  const doc = tokenizePortugueseText(text);

  const tokenizedSentences = doc.sentences.map((sent) => ({
    text: sent.text,
    tokens: sent.words.map((w) => ({
      text: w.text,
      syllables: catalogSyllables?.get(w.text) ?? splitSyllablesPt(w.text),
    })),
  }));

  const sentences = Math.max(tokenizedSentences.length, 1);
  const allTokens = tokenizedSentences.flatMap((s) => s.tokens);
  const words = Math.max(allTokens.length, 1);
  const syllables = allTokens.reduce((acc, tok) => acc + Math.max(tok.syllables.length, 1), 0);
  const asl = words / sentences;
  const asw = syllables / words;
  const score = computeFleschPt(asl, asw);

  return {
    words: allTokens.length,
    sentences: tokenizedSentences.length,
    syllables,
    asl,
    asw,
    score,
    band: classifyFleschBand(score),
    tokenizedSentences,
  };
}

export interface DaleChallResult {
  score: number;
  rawWithoutBonus: number;
  appliedThresholdBonus: boolean;
  band: { labelPt: string; tone: 'low' | 'mid' | 'high' };
}

export function classifyDaleChallBand(score: number): {
  labelPt: string;
  tone: 'low' | 'mid' | 'high';
} {
  if (score < 6.0) return { labelPt: 'Elementar (≤ 5,9)', tone: 'low' };
  if (score < 9.0) return { labelPt: 'Intermediário (6,0–8,9)', tone: 'mid' };
  if (score < 10.0) return { labelPt: 'Universitário (9,0–9,9)', tone: 'high' };
  return { labelPt: 'Pós-graduação (≥ 10,0)', tone: 'high' };
}

/**
 * Réplica exata de `DaleChall.value_for_text` (`text_metrics/metrics/guten.py:5139-5152`):
 * DC = 0.1579 * PDW + 0.0496 * ASL + (3.6365 se PDW > 5).
 */
export function computeDaleChallAdapted(
  unfamiliarPct: number,
  asl: number
): DaleChallResult {
  const rawWithoutBonus = 0.1579 * unfamiliarPct + 0.0496 * asl;
  const appliedThresholdBonus = unfamiliarPct > 5;
  const score = appliedThresholdBonus ? rawWithoutBonus + 3.6365 : rawWithoutBonus;
  return {
    score,
    rawWithoutBonus,
    appliedThresholdBonus,
    band: classifyDaleChallBand(score),
  };
}

export interface GunningFogResult {
  fog: number;
  asl: number;
  asw: number;
  words: number;
  sentences: number;
  complexCount: number;
  complexPct: number;
  fleschContrast: number;
  tokens: Array<{ text: string; syllables: string[]; isComplex: boolean }>;
}

/**
 * Réplica exata de `GunningFog.value_for_text` (`guten.py:5155-5201`, slug `gunning_fox`):
 * `0.4 * (ASL + 100 * complexCount / N)`, permitindo variar `minComplexSyllables`
 * (3 oficial inglês vs. 4 adaptado ao português) e contrastar com `flesch`.
 */
export function computeGunningFogPt(
  text: string,
  minComplexSyllables = 3,
  catalogSyllables?: ReadonlyMap<string, string[]>
): GunningFogResult {
  const analysis = analyzeFleschText(text, catalogSyllables);
  const flatTokens = analysis.tokenizedSentences.flatMap((s) =>
    s.tokens.map((tok) => ({
      text: tok.text,
      syllables: tok.syllables,
      isComplex: tok.syllables.length >= minComplexSyllables,
    }))
  );
  const words = flatTokens.length;
  const sentences = analysis.sentences;
  const complexCount = flatTokens.filter((t) => t.isComplex).length;
  const asl = sentences > 0 ? words / sentences : 0;
  const complexPct = words > 0 ? (100 * complexCount) / words : 0;
  const fog = 0.4 * (asl + complexPct);

  return {
    fog,
    asl,
    asw: analysis.asw,
    words,
    sentences,
    complexCount,
    complexPct,
    fleschContrast: analysis.score,
    tokens: flatTokens,
  };
}
