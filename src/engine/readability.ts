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

const WORD_REGEX = /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:-[A-Za-zÀ-ÖØ-öø-ÿ]+)*/g;
const SENTENCE_SPLIT_REGEX = /(?<=[.!?])\s+/;
const VOWEL_SET = new Set('aáàâãeéêiíoóôõuúü'.split(''));
const INSEPARABLE_CLUSTERS = new Set([
  'ch',
  'lh',
  'nh',
  'bl',
  'br',
  'cl',
  'cr',
  'dr',
  'fl',
  'fr',
  'gl',
  'gr',
  'pl',
  'pr',
  'tl',
  'tr',
  'vr',
  'qu',
  'gu',
]);
const DIPHTHONGS = new Set([
  'ai',
  'au',
  'ei',
  'eu',
  'éu',
  'oi',
  'ói',
  'ou',
  'ui',
  'ão',
  'ãe',
  'õe',
  'ia',
  'ie',
  'io',
  'iu',
  'ua',
  'ue',
  'uo',
]);

function isVowel(ch: string): boolean {
  return VOWEL_SET.has(ch.toLowerCase());
}

/**
 * Divisor silábico ortográfico didático para Português Brasileiro.
 * Nota: o NILC-Metrix oficial utiliza CECISyllableSeparator (ReGra, Martins et al., 1998).
 */
export function splitSyllablesPt(word: string): string[] {
  const trimmed = word.trim();
  if (!trimmed) return [];
  if (trimmed.includes('-')) {
    return trimmed
      .split('-')
      .filter(Boolean)
      .flatMap((part) => splitSyllablesPt(part));
  }

  const lower = trimmed.toLowerCase();
  const chars = Array.from(trimmed);
  const lowChars = Array.from(lower);

  // Marca núcleos vocálicos
  const vowelIndices: number[] = [];
  for (let i = 0; i < lowChars.length; i++) {
    // 'u' mudo em qu/gu seguido de e/i não forma núcleo separado
    if (
      lowChars[i] === 'u' &&
      i > 0 &&
      (lowChars[i - 1] === 'q' || lowChars[i - 1] === 'g') &&
      i + 1 < lowChars.length &&
      'eéêií'.includes(lowChars[i + 1])
    ) {
      continue;
    }
    if (isVowel(lowChars[i])) {
      vowelIndices.push(i);
    }
  }

  if (vowelIndices.length <= 1) {
    return [trimmed];
  }

  // Agrupa ditongos/tritongos contíguos no mesmo núcleo silábico
  const nuclei: Array<{ start: number; end: number }> = [];
  for (const idx of vowelIndices) {
    const prev = nuclei[nuclei.length - 1];
    if (prev && idx === prev.end + 1) {
      const pair = lowChars[prev.end] + lowChars[idx];
      const accentedHiatus = 'íú'.includes(lowChars[idx]);
      if (!accentedHiatus && DIPHTHONGS.has(pair)) {
        prev.end = idx;
      } else {
        nuclei.push({ start: idx, end: idx });
      }
    } else {
      nuclei.push({ start: idx, end: idx });
    }
  }

  if (nuclei.length <= 1) {
    return [trimmed];
  }

  // Determina os pontos de corte entre núcleos consecutivos
  const cutPoints: number[] = [];
  for (let k = 0; k < nuclei.length - 1; k++) {
    const leftEnd = nuclei[k].end;
    const rightStart = nuclei[k + 1].start;
    const betweenCount = rightStart - leftEnd - 1;

    if (betweenCount === 0) {
      // Hiato (duas vogais em sílabas distintas)
      cutPoints.push(rightStart);
    } else if (betweenCount === 1) {
      // V-CV: a consoante inicia a sílaba seguinte
      cutPoints.push(leftEnd + 1);
    } else if (betweenCount === 2) {
      const cluster = lowChars[leftEnd + 1] + lowChars[leftEnd + 2];
      if (INSEPARABLE_CLUSTERS.has(cluster)) {
        cutPoints.push(leftEnd + 1);
      } else {
        cutPoints.push(leftEnd + 2);
      }
    } else {
      const lastTwo = lowChars[rightStart - 2] + lowChars[rightStart - 1];
      if (INSEPARABLE_CLUSTERS.has(lastTwo)) {
        cutPoints.push(rightStart - 2);
      } else {
        cutPoints.push(rightStart - 1);
      }
    }
  }

  const syllables: string[] = [];
  let start = 0;
  for (const cut of cutPoints) {
    syllables.push(chars.slice(start, cut).join(''));
    start = cut;
  }
  syllables.push(chars.slice(start).join(''));
  return syllables.filter(Boolean);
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
  return text.match(WORD_REGEX) ?? [];
}

export function analyzeFleschText(
  text: string,
  catalogSyllables?: ReadonlyMap<string, string[]>
): FleschAnalysis {
  const rawSentences = text
    .trim()
    .split(SENTENCE_SPLIT_REGEX)
    .map((s) => s.trim())
    .filter(Boolean);

  const tokenizedSentences = rawSentences.map((sent) => {
    const words = tokenizePortugueseWords(sent);
    return {
      text: sent,
      tokens: words.map((w) => ({
        text: w,
        syllables: catalogSyllables?.get(w) ?? splitSyllablesPt(w),
      })),
    };
  });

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
