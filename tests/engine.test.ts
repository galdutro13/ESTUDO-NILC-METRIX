import { describe, expect, it } from 'vitest';
import {
  computeDaleChallAdapted,
  computeFleschPt,
  splitSyllablesPt,
} from '../src/engine/readability';
import {
  computeBrunet,
  computeClassicTtr,
  computeHonore,
  computeHonoreParametric,
  computeMattr,
} from '../src/engine/lexicalDiversity';
import {
  computeDependencyDistance,
  computeFrazierFromTree,
  computeMeanNounPhrase,
  computeYngveFromTree,
} from '../src/engine/syntaxMetrics';
import {
  computeSentenceLengthStats,
  simulateAbbreviationSplit,
} from '../src/engine/descriptiveMetrics';
import {
  computeAgeOfAcquisitionMean,
  computeBrwacZipfMean,
  computeFirstPersonPronouns,
  computeLogicOperatorsStats,
  computeMinBrwacZipf,
  computeSimpleWordRatio,
  computeTepAmbiguity,
  computeVerbalTimeMoodsDiversity,
} from '../src/engine/lexicalResources';
import {
  computeArgumentOverlap,
  computeLsaAdjacentMean,
  computeLsaGivenness,
  computeStemOverlap,
} from '../src/engine/cohesionMetrics';
import { computeLexiconProfile } from '../src/engine/lexiconProfile';
import { getMetricById } from '../src/content/catalog';

describe('Motor Didático NILC-Metrix — Fidelidade às Fórmulas Oficiais', () => {
  it('reproduz exatamente o exemplo oficial de Flesch (basic_counts.py:54-58)', () => {
    // 3 sentenças, 69 palavras (ASL = 23), 160 sílabas (ASW = 160/69 = 2.31884)
    const fleschExact = computeFleschPt(23, 160 / 69);
    expect(fleschExact).toBeCloseTo(29.316, 2);
  });

  it('silabifica palavras portuguesas com dígrafos, encontros consonantais e hiatos', () => {
    expect(splitSyllablesPt('vacina')).toEqual(['va', 'ci', 'na']);
    expect(splitSyllablesPt('saúde')).toEqual(['sa', 'ú', 'de']);
    expect(splitSyllablesPt('pau-brasil').length).toBe(3);
  });

  it('reproduz o golden oficial de Brunet em bone_uniforme (N=95, V=78 → 9.19946)', () => {
    const w = computeBrunet(95, 78);
    expect(w).toBeCloseTo(9.19946, 4);
  });

  it('reproduz exatamente MATTR(w=100) vs TTR clássica', () => {
    // Quando N <= 100, MATTR(100) == V/N
    const shortTokens = ['o', 'gato', 'viu', 'o', 'rato'];
    expect(computeMattr(shortTokens, 100)).toBeCloseTo(computeClassicTtr(shortTokens), 6);

    // Em sequência repetitiva longa (>100), MATTR estabiliza enquanto TTR clássica despenca
    const block = Array.from({ length: 50 }, (_, i) => `palavra_${i}`);
    const repeated = [...block, ...block, ...block, ...block]; // 200 tokens, 50 types
    expect(computeClassicTtr(repeated)).toBeCloseTo(0.25, 5);
    expect(computeMattr(repeated, 50)).toBeCloseTo(1.0, 5);
  });

  it('calcula Honoré com guarda de divisão por zero (tokens.py:300-304)', () => {
    // Todos hapax (V1 == V): divisor cai para 0.1
    const allUnique = ['um', 'dois', 'tres', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];
    expect(computeHonore(allUnique)).toBeCloseTo(1000, 3);
  });

  it('calcula dep_distance exatamente como média da SOMA por sentença (syntax.py:240-255)', () => {
    const metric = getMetricById('dep_distance')!;
    const sampleLow = metric.contrastingExamples.samples[0];
    const sampleHigh = metric.contrastingExamples.samples[1];

    const resLow = computeDependencyDistance(
      sampleLow.annotations.sentences.map((s) => s.tokens)
    );
    const resHigh = computeDependencyDistance(
      sampleHigh.annotations.sentences.map((s) => s.tokens)
    );

    expect(resLow.meanSentenceSum).toBeCloseTo(sampleLow.oracleScore, 4);
    expect(resHigh.meanSentenceSum).toBeCloseTo(sampleHigh.oracleScore, 4);
    expect(resHigh.meanSentenceSum).toBeGreaterThan(resLow.meanSentenceSum * 5);
  });

  it('calcula Yngve exatamente como soma dos pesos direita→esquerda (syntax.py:81-99)', () => {
    const metric = getMetricById('yngve')!;
    const lowTree = metric.contrastingExamples.samples[0].annotations.sentences[0].constituencyTree!;
    const highTree = metric.contrastingExamples.samples[1].annotations.sentences[0].constituencyTree!;

    const resLow = computeYngveFromTree(lowTree);
    const resHigh = computeYngveFromTree(highTree);

    expect(resLow.sentenceScore).toBeCloseTo(
      metric.contrastingExamples.samples[0].oracleScore,
      4
    );
    expect(resHigh.sentenceScore).toBeCloseTo(
      metric.contrastingExamples.samples[1].oracleScore,
      4
    );
    expect(resHigh.sentenceScore).toBeGreaterThan(resLow.sentenceScore);
  });

  it('calcula adj_arg_ovl exatamente igual a coref.py:62-162', () => {
    const metric = getMetricById('adj_arg_ovl')!;
    const sLow = metric.contrastingExamples.samples[0];
    const sHigh = metric.contrastingExamples.samples[1];

    const resLow = computeArgumentOverlap(
      sLow.annotations.sentences.map((s) => s.tokens),
      'adjacent'
    );
    const resHigh = computeArgumentOverlap(
      sHigh.annotations.sentences.map((s) => s.tokens),
      'adjacent'
    );

    expect(resLow.score).toBeCloseTo(sLow.oracleScore, 4);
    expect(resHigh.score).toBe(0);
  });

  it('calcula lsa_adj_mean via cosseno adjacente (lsa.py:42-95)', () => {
    const metric = getMetricById('lsa_adj_mean')!;
    const vecsLow = metric.contrastingExamples.samples[0].annotations.semanticMatrix!.topicVectors;
    const vecsHigh = metric.contrastingExamples.samples[1].annotations.semanticMatrix!.topicVectors;

    const resLow = computeLsaAdjacentMean(vecsLow);
    const resHigh = computeLsaAdjacentMean(vecsHigh);

    expect(resLow.adjacentMean).toBeCloseTo(
      metric.contrastingExamples.samples[0].oracleScore,
      3
    );
    expect(resHigh.adjacentMean).toBeCloseTo(
      metric.contrastingExamples.samples[1].oracleScore,
      3
    );
  });

  it('calcula concretude_mean e demonstra queda ao imputar OOV', () => {
    const metric = getMetricById('concretude_mean')!;
    const tokensHigh = metric.contrastingExamples.samples[1].annotations.sentences.flatMap(
      (s) => s.tokens
    );
    const official = computeLexiconProfile(tokensHigh, { imputeOov: false });
    const imputed = computeLexiconProfile(tokensHigh, { imputeOov: true, oovValue: 2.0 });

    expect(official.mean).toBeCloseTo(
      metric.contrastingExamples.samples[1].oracleScore,
      4
    );
    expect(official.oovWords).toBe(4);
    expect(imputed.mean).toBeLessThan(official.mean);
  });

  it('calcula words_per_sentence com média, mediana e queda por quebra em abreviação', () => {
    const stats = computeSentenceLengthStats([7, 8, 9, 43, 2]);
    expect(stats.mean).toBeCloseTo(13.8, 3);
    expect(stats.median).toBe(8);
    const broken = simulateAbbreviationSplit([7, 8, 9, 43, 2], 3);
    const brokenStats = computeSentenceLengthStats(broken);
    expect(brokenStats.sentences).toBe(6);
    expect(brokenStats.mean).toBeLessThan(stats.mean);
  });

  it('reproduz simple_word_ratio e first_person_pronouns (aic.py)', () => {
    const sw = getMetricById('simple_word_ratio')!;
    const swTokens = sw.contrastingExamples.samples[0].annotations.sentences.flatMap((s) => s.tokens);
    expect(computeSimpleWordRatio(swTokens).ratio).toBeCloseTo(
      sw.contrastingExamples.samples[0].oracleScore,
      4
    );

    const fp = getMetricById('first_person_pronouns')!;
    const fpHigh = fp.contrastingExamples.samples[1].annotations.sentences.flatMap((s) => s.tokens);
    expect(computeFirstPersonPronouns(fpHigh).ratio).toBeCloseTo(0.75, 4);
  });

  it('reproduz mean_noun_phrase como média das médias por sentença (guten.py:5470-5472)', () => {
    const mnp = getMetricById('mean_noun_phrase')!;
    const sHigh = mnp.contrastingExamples.samples[1];
    const res = computeMeanNounPhrase(sHigh.annotations.sentences.map((s) => s.tokens));
    expect(res.meanOfSentenceMeans).toBeCloseTo(sHigh.oracleScore, 4);
    expect(res.maxNpSize).toBe(11);
  });

  it('reproduz cw_freq_brwac (OOV=0 no denominador) e contraste ao excluir OOV', () => {
    const brwac = getMetricById('cw_freq_brwac')!;
    const tokensHigh = brwac.contrastingExamples.samples[1].annotations.sentences.flatMap(
      (s) => s.tokens
    );
    const official = computeBrwacZipfMean(tokensHigh, { excludeOov: false });
    const excluded = computeBrwacZipfMean(tokensHigh, { excludeOov: true });
    expect(official.mean).toBeCloseTo(brwac.contrastingExamples.samples[1].oracleScore, 4);
    expect(official.oovWords).toBe(2);
    expect(excluded.mean).toBeGreaterThan(official.mean);
  });

  it('reproduz content_words_ambiguity e queda ao remover verbos leves (TeP 2.0)', () => {
    const amb = getMetricById('content_words_ambiguity')!;
    const tokensLow = amb.contrastingExamples.samples[0].annotations.sentences.flatMap(
      (s) => s.tokens
    );
    const official = computeTepAmbiguity(tokensLow, { excludeLightVerbs: false });
    const noLight = computeTepAmbiguity(tokensLow, { excludeLightVerbs: true });
    expect(official.meanSenses).toBeCloseTo(amb.contrastingExamples.samples[0].oracleScore, 4);
    expect(noLight.meanSenses).toBeLessThan(official.meanSenses);
  });

  it('inclui lemas sem sentidos no TeP e descarta ocorrências sem lema DELAF', () => {
    const sample = getMetricById('content_words_ambiguity')!.contrastingExamples.samples[1];
    const tokens = sample.annotations.sentences.flatMap((s) => s.tokens);
    const result = computeTepAmbiguity([
      ...tokens,
      { id: 17, text: 'xyz', pos: 'N', isContentWord: true, lexiconScore: null },
    ]);
    expect(result.totalSenses).toBe(19);
    expect(result.oovWords).toBe(2);
    expect(result.meanSenses).toBeCloseTo(19 / 14, 10);
    expect(sample.oracleScore).toBeCloseTo(19 / 14, 4);
  });

  it('reproduz verbal_time_moods_diversity (contagem binária 0..10 de guten_palavras.py)', () => {
    const vtm = getMetricById('verbal_time_moods_diversity')!;
    const lowToks = vtm.contrastingExamples.samples[0].annotations.sentences.flatMap((s) => s.tokens);
    const highToks = vtm.contrastingExamples.samples[1].annotations.sentences.flatMap((s) => s.tokens);
    expect(computeVerbalTimeMoodsDiversity(lowToks).diversity).toBe(2);
    expect(computeVerbalTimeMoodsDiversity(highToks).diversity).toBe(6);
  });

  it('reproduz a descontinuidade de Honoré (divisor=0.1 em V1=V) e o golden menino_colou', () => {
    const atGuard = computeHonoreParametric(12, 1.0, true);
    const beforeGuard = computeHonoreParametric(12, 10 / 11, true);
    expect(atGuard.guardTriggered).toBe(true);
    expect(atGuard.score).toBeCloseTo(1079.18125, 4);
    expect(beforeGuard.score).toBeCloseTo(1100 * Math.log10(12), 8);
    expect(beforeGuard.score).toBeGreaterThan(atGuard.score);
  });

  it('reproduz Dale-Chall adaptado e o degrau descontínuo +3,6365 em PDW > 5%', () => {
    const below = computeDaleChallAdapted(5.0, 10);
    const above = computeDaleChallAdapted(5.1, 10);
    expect(below.appliedThresholdBonus).toBe(false);
    expect(above.appliedThresholdBonus).toBe(true);
    expect(above.score - below.score).toBeGreaterThan(3.6);
  });

  it('reproduz Frazier max-trigram (syntax.py:153-191) nos textos contrastantes', () => {
    const frazier = getMetricById('frazier')!;
    const lowTree = frazier.contrastingExamples.samples[0].annotations.sentences[0].constituencyTree!;
    const highTree = frazier.contrastingExamples.samples[1].annotations.sentences[0].constituencyTree!;
    const resLow = computeFrazierFromTree(lowTree);
    const resHigh = computeFrazierFromTree(highTree);
    expect(resLow.sentenceScore).toBeCloseTo(frazier.contrastingExamples.samples[0].oracleScore, 4);
    expect(resHigh.sentenceScore).toBeCloseTo(frazier.contrastingExamples.samples[1].oracleScore, 4);
    expect(resHigh.sentenceScore).toBeGreaterThan(resLow.sentenceScore);
  });

  it('reproduz adj_stem_ovl (lemas DELAF) recuperando flexões invisíveis à forma exata', () => {
    const stem = getMetricById('adj_stem_ovl')!;
    const sentsLow = stem.contrastingExamples.samples[0].annotations.sentences.map((s) => s.tokens);
    const byLemma = computeStemOverlap(sentsLow, 'adjacent', 'lemma');
    const byExact = computeStemOverlap(sentsLow, 'adjacent', 'exact');
    expect(byLemma.score).toBeCloseTo(1.5, 4);
    expect(byExact.score).toBe(0);
  });

  it('reproduz lsa_givenness_mean (vetor cumulativo S_0..S_{i-1} em lsa.py:259-302)', () => {
    const giv = getMetricById('lsa_givenness_mean')!;
    const vecsLow = giv.contrastingExamples.samples[0].annotations.semanticMatrix!.topicVectors;
    const resLow = computeLsaGivenness(vecsLow);
    expect(resLow.givennessMean).toBeCloseTo(giv.contrastingExamples.samples[0].oracleScore, 3);
    expect(resLow.givennessMean).toBeGreaterThan(resLow.adjacentMean);
  });

  it('reproduz idade_aquisicao_mean, logic_operators (com bugs macmorpho.py) e min_cw_freq_brwac', () => {
    const aoa = getMetricById('idade_aquisicao_mean')!;
    const aoaHigh = aoa.contrastingExamples.samples[1].annotations.sentences.flatMap((s) => s.tokens);
    const aoaOfficial = computeAgeOfAcquisitionMean(aoaHigh, { imputeOov: false });
    const aoaImputed = computeAgeOfAcquisitionMean(aoaHigh, { imputeOov: true, oovValue: 7.0 });
    expect(aoaOfficial.meanAoA).toBeCloseTo(aoa.contrastingExamples.samples[1].oracleScore, 4);
    expect(aoaImputed.meanAoA).toBeGreaterThan(aoaOfficial.meanAoA);

    const logic = getMetricById('logic_operators')!;
    const logicHigh = logic.contrastingExamples.samples[1].annotations.sentences.flatMap((s) => s.tokens);
    const logicOff = computeLogicOperatorsStats(logicHigh, { fixTagsetBugs: false });
    const logicFixed = computeLogicOperatorsStats(logicHigh, { fixTagsetBugs: true });
    expect(logicOff.ratio).toBeCloseTo(logic.contrastingExamples.samples[1].oracleScore, 4);
    expect(logicFixed.count).toBe(logicOff.count + 2);
    for (const fixTagsetBugs of [false, true]) {
      const byForm = computeLogicOperatorsStats(logicHigh, { ignorePos: true, fixTagsetBugs });
      expect(byForm.ratio).toBe(6 / 19);
      expect(byForm.bugMissed).toBe(0);
    }

    const minBrwac = getMetricById('min_cw_freq_brwac')!;
    const sentsHigh = minBrwac.contrastingExamples.samples[1].annotations.sentences.map((s) => s.tokens);
    const minOff = computeMinBrwacZipf(sentsHigh, { excludeOov: false });
    const minExcl = computeMinBrwacZipf(sentsHigh, { excludeOov: true });
    expect(minOff.meanOfMins).toBeCloseTo(minBrwac.contrastingExamples.samples[1].oracleScore, 4);
    expect(minExcl.meanOfMins).toBeCloseTo(3.3333, 3);
  });
});
