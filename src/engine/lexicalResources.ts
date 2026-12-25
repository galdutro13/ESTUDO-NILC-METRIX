import type { TokenAnnotation } from '../schema/metric.schema';

const FIRST_PERSON_SET = new Set(['eu', 'nós']);
const ALL_PERSONAL_PRONOUNS = new Set([
  'eu',
  'tu',
  'você',
  'vocês',
  'ele',
  'ela',
  'nós',
  'vós',
  'eles',
  'elas',
]);

const LIGHT_VERBS = new Set(['dar', 'fazer', 'passar', 'pegar', 'ser', 'ter', 'ir']);

export interface VerbalTenseSlot {
  code: string;
  labelPt: string;
  moodPt: 'Indicativo' | 'Subjuntivo' | 'Imperativo';
  regexStr: string;
}

export const VERBAL_TENSE_MOOD_SLOTS: VerbalTenseSlot[] = [
  { code: 'PR_IND', labelPt: 'Presente', moodPt: 'Indicativo', regexStr: 'V.*PR.*IND' },
  { code: 'IMPF_IND', labelPt: 'Pret. Imperfeito', moodPt: 'Indicativo', regexStr: 'V.*IMPF.*IND' },
  { code: 'PS_IND', labelPt: 'Pret. Perfeito', moodPt: 'Indicativo', regexStr: 'V.*PS.*IND' },
  { code: 'MQP_IND', labelPt: 'Mais-que-perfeito', moodPt: 'Indicativo', regexStr: 'V.*MQP.*IND' },
  { code: 'FUT_IND', labelPt: 'Futuro do Presente', moodPt: 'Indicativo', regexStr: 'V.*FUT.*IND' },
  { code: 'COND', labelPt: 'Futuro do Pretérito', moodPt: 'Indicativo', regexStr: 'V.*COND' },
  { code: 'PR_SUBJ', labelPt: 'Presente', moodPt: 'Subjuntivo', regexStr: 'V.*PR.*SUBJ' },
  { code: 'IMPF_SUBJ', labelPt: 'Pret. Imperfeito', moodPt: 'Subjuntivo', regexStr: 'V.*IMPF.*SUBJ' },
  { code: 'FUT_SUBJ', labelPt: 'Futuro', moodPt: 'Subjuntivo', regexStr: 'V.*FUT.*SUBJ' },
  { code: 'IMP', labelPt: 'Imperativo', moodPt: 'Imperativo', regexStr: 'V.*IMP ' },
];

/**
 * Réplica de `SimpleWords` (`text_metrics/metrics/aic.py:73-79`).
 */
export function computeSimpleWordRatio(tokens: TokenAnnotation[]): {
  ratio: number;
  simpleCount: number;
  totalContent: number;
} {
  const cw = tokens.filter((t) => t.isContentWord === true);
  const simple = cw.filter((t) => t.highlightTag === 'simple');
  return {
    ratio: cw.length ? simple.length / cw.length : 0,
    simpleCount: simple.length,
    totalContent: cw.length,
  };
}

/**
 * Réplica de `FirstPersonPronouns` (`text_metrics/metrics/aic.py:150-172`)
 * com toggles didáticos para "a gente" e sujeito nulo (pro-drop).
 */
export function computeFirstPersonPronouns(
  tokens: TokenAnnotation[],
  options: { includeAGente?: boolean; includeProDropVerbs?: boolean } = {}
): {
  ratio: number;
  firstPersonCount: number;
  totalMarkers: number;
} {
  const { includeAGente = false, includeProDropVerbs = false } = options;
  let first = 0;
  let total = 0;

  for (const tok of tokens) {
    const low = tok.text.toLowerCase();
    if (ALL_PERSONAL_PRONOUNS.has(low)) {
      total += 1;
      if (FIRST_PERSON_SET.has(low)) first += 1;
    } else if (includeAGente && tok.highlightTag === 'a-gente') {
      total += 1;
      first += 1;
    } else if (includeProDropVerbs && tok.highlightTag === 'pro-drop') {
      total += 1;
      first += 1;
    }
  }

  return {
    ratio: total > 0 ? first / total : 0,
    firstPersonCount: first,
    totalMarkers: total,
  };
}

/**
 * Réplica de `ContentWordsFrequencyBrWaC` (`freq.py:152-160` + `resource_pool.py:517`):
 * No código oficial, palavras OOV recebem 0 e PERMANECEM no denominador!
 */
export function computeBrwacZipfMean(
  tokens: TokenAnnotation[],
  options: { excludeOov?: boolean } = {}
): {
  mean: number;
  minZipf: number;
  linearRawMean: number;
  totalContentWords: number;
  coveredWords: number;
  oovWords: number;
} {
  const { excludeOov = false } = options;
  const cw = tokens.filter((t) => t.isContentWord === true);
  const covered: number[] = [];
  const effective: number[] = [];
  let rawSum = 0;

  for (const tok of cw) {
    rawSum += tok.rawFreq ?? 0;
    if (typeof tok.lexiconScore === 'number') {
      covered.push(tok.lexiconScore);
      effective.push(tok.lexiconScore);
    } else if (!excludeOov) {
      effective.push(0);
    }
  }

  const mean = effective.length
    ? effective.reduce((a, b) => a + b, 0) / effective.length
    : 0;

  return {
    mean,
    minZipf: effective.length ? Math.min(...effective) : 0,
    linearRawMean: cw.length ? rawSum / cw.length : 0,
    totalContentWords: cw.length,
    coveredWords: covered.length,
    oovWords: cw.length - covered.length,
  };
}

/**
 * Réplica de `ContentWordsAmbiguity` (`guten.py:3566-3586`) com toggle pedagógico
 * para remover verbos leves hiperpolissêmicos.
 */
export function computeTepAmbiguity(
  tokens: TokenAnnotation[],
  options: { excludeLightVerbs?: boolean } = {}
): {
  meanSenses: number;
  totalSenses: number;
  coveredWords: number;
  oovWords: number;
  excludedLightVerbs: number;
} {
  const { excludeLightVerbs = false } = options;
  const cw = tokens.filter((t) => t.isContentWord === true);
  let sumSenses = 0;
  let covered = 0;
  let oov = 0;
  let excluded = 0;

  for (const tok of cw) {
    if (tok.pos === 'PDEN' || tok.lemma == null) continue;
    const lemma = tok.lemma.toLowerCase();
    if (excludeLightVerbs && tok.pos === 'V' && LIGHT_VERBS.has(lemma)) {
      excluded += 1;
      continue;
    }
    // O TeP retorna zero se o lema não tiver sentidos na classe consultada.
    if (tok.lexiconScore == null || tok.lexiconScore === 0) {
      oov += 1;
    } else {
      sumSenses += tok.lexiconScore;
      covered += 1;
    }
  }

  const total = covered + oov;
  return {
    meanSenses: total ? sumSenses / total : 0,
    totalSenses: sumSenses,
    coveredWords: covered,
    oovWords: oov,
    excludedLightVerbs: excluded,
  };
}

/**
 * Réplica de `VerbalMoodsTimeDiversity` (`guten_palavras.py:3355-3405`):
 * contagem binária (0..10) de tempos-modos finitos presentes.
 */
export function computeVerbalTimeMoodsDiversity(tokens: TokenAnnotation[]): {
  diversity: number;
  activeCodes: Set<string>;
  finiteVerbCount: number;
} {
  const valid = new Set(VERBAL_TENSE_MOOD_SLOTS.map((s) => s.code));
  const activeCodes = new Set<string>();
  let finiteVerbCount = 0;

  for (const tok of tokens) {
    if (tok.tenseMood && valid.has(tok.tenseMood)) {
      activeCodes.add(tok.tenseMood);
      finiteVerbCount += 1;
    }
  }

  return {
    diversity: activeCodes.size,
    activeCodes,
    finiteVerbCount,
  };
}

/**
 * Réplica de `IdadeAquisicaoMean` (`guten.py:1701-1712`):
 * média de AoA (1..7) sobre palavras de conteúdo cobertas, com contraste opcional
 * de Concretude (`altScore`) e imputação didática de OOV.
 */
export function computeAgeOfAcquisitionMean(
  tokens: TokenAnnotation[],
  options: { imputeOov?: boolean; oovValue?: number } = {}
): {
  meanAoA: number;
  meanConcreteness: number;
  coveredWords: number;
  oovWords: number;
  totalContentWords: number;
} {
  const { imputeOov = false, oovValue = 7.0 } = options;
  const cw = tokens.filter((t) => t.isContentWord === true);
  const aoaVals: number[] = [];
  const concVals: number[] = [];
  let covered = 0;
  let oov = 0;

  for (const tok of cw) {
    if (typeof tok.lexiconScore === 'number') {
      aoaVals.push(tok.lexiconScore);
      covered += 1;
    } else {
      oov += 1;
      if (imputeOov) aoaVals.push(oovValue);
    }
    if (typeof tok.altScore === 'number') {
      concVals.push(tok.altScore);
    }
  }

  return {
    meanAoA: aoaVals.length
      ? aoaVals.reduce((a, b) => a + b, 0) / aoaVals.length
      : 0,
    meanConcreteness: concVals.length
      ? concVals.reduce((a, b) => a + b, 0) / concVals.length
      : 0,
    coveredWords: covered,
    oovWords: oov,
    totalContentWords: cw.length,
  };
}

/**
 * Réplica de `LogicOperatorsRatio` (`logic_ops.py:60-66` + `macmorpho.py:91-115`),
 * com toggles pedagógicos para `ignore_pos=True` e correção dos bugs de `macmorpho.py`.
 */
export function computeLogicOperatorsStats(
  tokens: TokenAnnotation[],
  options: { ignorePos?: boolean; fixTagsetBugs?: boolean } = {}
): {
  ratio: number;
  count: number;
  totalWords: number;
  bugMissed: number;
  posFiltered: number;
} {
  const { ignorePos = false, fixTagsetBugs = false } = options;
  let count = 0;
  let bugMissed = 0;
  let posFiltered = 0;

  for (const tok of tokens) {
    if (tok.highlightTag === 'logic-op') {
      count += 1;
    } else if (tok.highlightTag === 'logic-op-bug-missed') {
      if (ignorePos || fixTagsetBugs) count += 1;
      else bugMissed += 1;
    } else if (tok.highlightTag === 'pos-filtered') {
      posFiltered += 1;
      if (ignorePos) count += 1;
    }
  }

  const totalWords = tokens.length;
  return {
    ratio: totalWords ? count / totalWords : 0,
    count,
    totalWords,
    bugMissed,
    posFiltered,
  };
}

export interface SentenceMinZipfDetail {
  sentenceIndex: number;
  minZipf: number;
  bottleneckWord: string;
  bottleneckIsOov: boolean;
  sentenceMeanZipf: number;
}

/**
 * Réplica exata de `MinimumContentWordsFrequencyBrWaC` (`freq.py:168-172` + `resource_pool.py:517`):
 * OOV recebe 0 antes de `min(f)` em cada sentença; retorna a média dos mínimos sentenciais.
 */
export function computeMinBrwacZipf(
  sentences: TokenAnnotation[][],
  options: { excludeOov?: boolean } = {}
): {
  meanOfMins: number;
  cwMean: number;
  oovWords: number;
  perSentence: SentenceMinZipfDetail[];
} {
  const { excludeOov = false } = options;
  const perSentence: SentenceMinZipfDetail[] = [];
  const allVals: number[] = [];
  let oovWords = 0;

  sentences.forEach((tokens, sIdx) => {
    const cw = tokens.filter((t) => t.isContentWord === true);
    if (cw.length === 0) return;

    const scored: Array<{ word: string; val: number; isOov: boolean }> = [];
    for (const tok of cw) {
      if (typeof tok.lexiconScore === 'number') {
        scored.push({ word: tok.text, val: tok.lexiconScore, isOov: false });
        allVals.push(tok.lexiconScore);
      } else {
        oovWords += 1;
        if (!excludeOov) {
          scored.push({ word: tok.text, val: 0, isOov: true });
          allVals.push(0);
        }
      }
    }

    if (scored.length === 0) return;
    let minItem = scored[0];
    for (const item of scored) {
      if (item.val < minItem.val) minItem = item;
    }
    const sentMean =
      scored.reduce((acc, s) => acc + s.val, 0) / scored.length;
    perSentence.push({
      sentenceIndex: sIdx,
      minZipf: minItem.val,
      bottleneckWord: minItem.word,
      bottleneckIsOov: minItem.isOov,
      sentenceMeanZipf: sentMean,
    });
  });

  const meanOfMins = perSentence.length
    ? perSentence.reduce((a, s) => a + s.minZipf, 0) / perSentence.length
    : 0;
  const cwMean = allVals.length
    ? allVals.reduce((a, b) => a + b, 0) / allVals.length
    : 0;

  return { meanOfMins, cwMean, oovWords, perSentence };
}

/**
 * Réplica exata de `HypernymsVerbs` (`hypernyms.py:23-75`):
 * seleciona verbos e particípios, omite OOV, mantém 0 para verbos sem hiperônimos
 * e aceita auxiliares etiquetados como V pelo modelo distribuído.
 */
export function computeVerbHypernyms(
  tokens: TokenAnnotation[],
  options: { excludeAuxiliaries?: boolean } = {}
): {
  mean: number;
  totalHypernyms: number;
  coveredVerbs: number;
  oovVerbs: number;
  auxiliaryVerbs: number;
  totalVerbs: number;
} {
  const { excludeAuxiliaries = false } = options;
  const verbs = tokens.filter(
    (t) => t.pos === 'V' || t.pos === 'PCP'
  );
  let totalHypernyms = 0;
  let coveredVerbs = 0;
  let oovVerbs = 0;
  let auxiliaryVerbs = 0;

  for (const tok of verbs) {
    if (tok.highlightTag === 'verb-aux') {
      auxiliaryVerbs += 1;
      if (excludeAuxiliaries) continue;
    }
    if (tok.lexiconScore === null || tok.lexiconScore === undefined) {
      oovVerbs += 1;
      continue;
    }
    totalHypernyms += tok.lexiconScore;
    coveredVerbs += 1;
  }

  return {
    mean: coveredVerbs > 0 ? totalHypernyms / coveredVerbs : 0,
    totalHypernyms,
    coveredVerbs,
    oovVerbs,
    auxiliaryVerbs,
    totalVerbs: verbs.length,
  };
}

// As listas guardam o trecho encontrado por cada padrão, inclusive repetições.
// Na simulação com fullmatch, cada palavra contribui no máximo uma vez por léxico.
export function liwcTokenHits(tok: TokenAnnotation, fullMatch: boolean, negate: boolean) {
  const pos = tok.liwcPositiveMatches ?? [];
  const neg = tok.liwcNegativeMatches ?? [];
  const fullPositive = Number(pos.includes(tok.text));
  const positive = fullMatch ? fullPositive : pos.length;
  const negative = fullMatch ? Number(neg.includes(tok.text)) : neg.length;
  const negated = tok.highlightTag === 'liwc-pos-negated';
  const transfer = negate && negated;
  return {
    positive: transfer ? 0 : positive,
    negative: negative + (transfer ? positive : 0),
    extra: transfer ? 0 : positive - fullPositive,
    negated: negated && !transfer ? fullPositive : 0,
  };
}

/**
 * Réplica auditada de `PositiveWords` / `NegativeWords` (`liwc.py:26-135` + `tools/liwc.py:5-22`)
 * permitindo alternar independentemente os 3 achados críticos do código:
 * (1) bug `re.findall` sem `\b` (`simulateSubstringBug`),
 * (2) cegueira à negação (`accountForNegation`),
 * (3) denominador `content_words` do código vs. todas as palavras da docstring (`divideByAllWords`).
 */
export function computeLiwcPositiveStats(
  tokens: TokenAnnotation[],
  options: {
    simulateSubstringBug?: boolean;
    accountForNegation?: boolean;
    divideByAllWords?: boolean;
  } = {}
): {
  positiveRatio: number;
  negativeRatio: number;
  positiveHits: number;
  negativeHits: number;
  truePositives: number;
  substringBugHits: number;
  negatedPositives: number;
  denominator: number;
  contentWords: number;
  totalWords: number;
} {
  const {
    simulateSubstringBug = true,
    accountForNegation = false,
    divideByAllWords = false,
  } = options;
  const cw = tokens.filter((t) => t.isContentWord === true);
  let positiveHits = 0;
  let negativeHits = 0;
  let substringBugHits = 0;
  let negatedPositives = 0;
  for (const tok of cw) {
    const hits = liwcTokenHits(tok, !simulateSubstringBug, accountForNegation);
    positiveHits += hits.positive;
    negativeHits += hits.negative;
    substringBugHits += hits.extra;
    negatedPositives += hits.negated;
  }
  const truePositives = positiveHits - substringBugHits - negatedPositives;
  const denominator = divideByAllWords ? tokens.length : cw.length;

  return {
    positiveRatio: denominator > 0 ? positiveHits / denominator : 0,
    negativeRatio: denominator > 0 ? negativeHits / denominator : 0,
    positiveHits,
    negativeHits,
    truePositives,
    substringBugHits,
    negatedPositives,
    denominator,
    contentWords: cw.length,
    totalWords: tokens.length,
  };
}

/**
 * Réplica de `AddNegConnectivesRatio` (`connectives.py:216-265`):
 * usa ignore_pos=True. A simulação contextual remove os usos temporais anotados.
 */
export function computeAdversativeConnectives(
  tokens: TokenAnnotation[],
  options: { filterTemporal?: boolean } = {}
): {
  ratio: number;
  count: number;
  trueAdversatives: number;
  ignorePosTraps: number;
  totalWords: number;
} {
  const { filterTemporal = false } = options;
  let trueAdversatives = 0;
  let ignorePosTraps = 0;

  for (const tok of tokens) {
    if (tok.highlightTag === 'conn-add-neg') trueAdversatives += 1;
    else if (tok.highlightTag === 'conn-trap') ignorePosTraps += 1;
  }

  const count = trueAdversatives + (filterTemporal ? 0 : ignorePosTraps);
  const totalWords = tokens.length;

  return {
    ratio: totalWords > 0 ? count / totalWords : 0,
    count,
    trueAdversatives,
    ignorePosTraps,
    totalWords,
  };
}
