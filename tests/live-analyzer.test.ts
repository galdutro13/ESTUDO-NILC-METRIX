/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { catalog, getMetricById } from '../src/content/catalog';
import { separateSyllablesCeci } from '../src/engine/ceciSyllabifier';
import { tokenizePortugueseText } from '../src/engine/ptTokenizer';
import {
  CONNECTIVES_SOURCE,
  OFFICIAL_CONNECTIVES,
  analyzeConnectivesLive,
} from '../src/engine/connectivesEngine';
import {
  LIVE_MAX_CHARS,
  LIVE_METRIC_IDS,
  analyzeLiveText,
  isLiveAnalyzableMetric,
} from '../src/engine/liveTextAnalyzer';

describe('Motor Client-Side de Texto Livre (13 Métricas)', () => {
  it('expõe exatamente as 13 métricas viáveis 100% client-side', () => {
    expect(LIVE_METRIC_IDS).toHaveLength(13);
    expect(isLiveAnalyzableMetric('flesch')).toBe(true);
    expect(isLiveAnalyzableMetric('gunning_fox')).toBe(true);
    expect(isLiveAnalyzableMetric('conn_ratio')).toBe(true);
    expect(isLiveAnalyzableMetric('add_neg_conn_ratio')).toBe(true);
    expect(isLiveAnalyzableMetric('tmp_pos_conn_ratio')).toBe(true);
    expect(isLiveAnalyzableMetric('yngve')).toBe(false);
    expect(isLiveAnalyzableMetric('cross_entropy')).toBe(false);
    expect(isLiveAnalyzableMetric('positive_words')).toBe(false);
  });

  it('tokeniza preservando offsets exatos, hífens e abreviações comuns em PT-BR', () => {
    const raw =
      'O Dr. Silva analisou o pau-brasil na Sra. Maria.\nNova frase com 1970 e revisão!';
    const doc = tokenizePortugueseText(raw);
    expect(doc.sentences).toHaveLength(2);
    expect(doc.words.map((w) => w.text)).toContain('pau-brasil');
    expect(doc.words.map((w) => w.text)).toContain('1970');
    for (const tok of doc.tokens) {
      expect(raw.slice(tok.start, tok.end)).toBe(tok.text);
    }
  });

  it('preserva separadores entre dígitos e isola a pontuação ao redor do número', () => {
    const raw = 'Tenho 1.000,50 reais. Paguei 7,5, depois 2.000 e 10.';
    const res = analyzeLiveText(raw);
    expect(res.sentences.lengths).toEqual([3, 6]);
    expect(res.doc.tokens.map((t) => t.text)).toEqual([
      'Tenho', '1.000,50', 'reais', '.', 'Paguei', '7,5', ',', 'depois', '2.000', 'e', '10', '.',
    ]);
    for (const tok of res.doc.tokens) {
      expect(raw.slice(tok.start, tok.end)).toBe(tok.text);
    }
    expect(res.scores.words_per_sentence).toBe(4.5);
    expect(res.scores.conn_ratio).toBeCloseTo(2 / 9);
  });

  it.each(LIVE_METRIC_IDS)('reproduz os dois exemplos do catálogo de %s', (id) => {
    const samples = getMetricById(id)!.contrastingExamples.samples;
    expect(samples).toHaveLength(2);
    for (const sample of samples) {
      const score = analyzeLiveText(sample.rawText).scores[id];
      expect(score, sample.labelPt).toBeCloseTo(sample.oracleScore, 4);
      expect(score, sample.labelPt).toBeCloseTo(sample.didacticScore, 4);
    }
  });

  it('distingue desvio amostral indefinido de dispersão nula', () => {
    const single = analyzeLiveText('Uma frase.');
    expect(single.scores.sentence_length_standard_deviation).toBe(0);
    expect(single.sentences.dispersion.stdSample).toBeNaN();
    expect(analyzeLiveText('').sentences.dispersion.stdSample).toBeNaN();
    expect(analyzeLiveText('Uma frase. Outra frase.').sentences.dispersion.stdSample).toBe(0);
  });

  it('reproduz CECISyllableSeparator (ceci.py) em palavras PT-BR e casos de borda', () => {
    expect(separateSyllablesCeci('')).toEqual([]);
    expect(separateSyllablesCeci('   ')).toEqual([]);
    expect(separateSyllablesCeci('vacina')).toEqual(['va', 'ci', 'na']);
    expect(separateSyllablesCeci('saúde')).toEqual(['sa', 'ú', 'de']);
    expect(separateSyllablesCeci('pau-brasil')).toEqual(['pau-', 'bra', 'sil']);
    expect(separateSyllablesCeci('circadiano')).toEqual(['cir', 'ca', 'di', 'a', 'no']);
    expect(separateSyllablesCeci('norte-americanos')).toHaveLength(7);
    expect(separateSyllablesCeci('à')).toEqual(['à']);
    expect(separateSyllablesCeci('1970')).toEqual(['1970']);
  });

  it('carrega as 171 entradas oficiais de conectivos e detecta locuções multipalavra + homógrafos', () => {
    expect(CONNECTIVES_SOURCE.count).toBe(171);
    expect(OFFICIAL_CONNECTIVES).toHaveLength(171);

    const raw =
      'Além disso, eu como cedo, mas logo após saio pelo contrário do esperado antes da aula.';
    const doc = tokenizePortugueseText(raw);
    const conn = analyzeConnectivesLive(doc);

    const canonicals = conn.all.rawMatches.map((m) => m.canonical);
    expect(canonicals).toContain('além disso');
    expect(canonicals).toContain('como');
    expect(canonicals).toContain('mas');
    expect(canonicals).toContain('logo após');
    expect(canonicals).toContain('pelo contrário');
    expect(canonicals).toContain('antes');

    expect(conn.additiveNeg.count).toBeGreaterThanOrEqual(3); // mas, pelo contrário, antes
    expect(conn.temporalPos.count).toBeGreaterThanOrEqual(2); // logo após, antes
    expect(conn.all.homographMatches.some((m) => m.canonical === 'como')).toBe(true);
    expect(conn.all.homographMatches.some((m) => m.canonical === 'antes')).toBe(true);

    // Spans visuais não devem se sobrepor
    for (let i = 1; i < conn.all.displaySpans.length; i++) {
      expect(conn.all.displaySpans[i].startChar).toBeGreaterThanOrEqual(
        conn.all.displaySpans[i - 1].endChar
      );
    }
  });

  it('trata casos extremos em analyzeLiveText (vazio, singularidade V1=V, "a gente" e truncamento)', () => {
    const empty = analyzeLiveText('   ');
    expect(empty.wordCount).toBe(0);
    expect(empty.sentenceCount).toBe(0);
    expect(empty.scores.flesch).toBe(0);

    const unique = analyzeLiveText('Pesquisadores brasileiros avaliaram métricas complexas hoje.');
    expect(unique.diversity.honoreGuardTriggered).toBe(true);
    expect(unique.scores.honore).toBeCloseTo(100 * Math.log10(6) / 0.1, 4);

    const aGente = analyzeLiveText('A gente revisou o texto e ele gostou muito.');
    expect(aGente.pronouns.aGenteCount).toBe(1);
    expect(aGente.pronouns.firstPersonCount).toBe(0);
    expect(aGente.pronouns.totalPersonalCount).toBe(1);
    expect(aGente.scores.first_person_pronouns).toBe(0);

    const huge = 'palavra '.repeat(5000);
    const trunc = analyzeLiveText(huge);
    expect(trunc.truncated).toBe(true);
    expect(trunc.rawText.length).toBe(LIVE_MAX_CHARS);
  });

  it('reproduz as 13 métricas de menino_colou sem depender do clone de auditoria', () => {
    // Sempre executado (inclusive no CI sem pipeline/vendor): menino_colou
    const meninoRes = analyzeLiveText(
      'O menino colou na prova até que a professora descobriu sua artimanha.'
    );
    expect(meninoRes.wordCount).toBe(12);
    expect(meninoRes.sentenceCount).toBe(1);
    expect(meninoRes.scores.flesch).toBeCloseTo(53.355, 4);
    expect(meninoRes.scores.dalechall_adapted).toBeCloseTo(6.86337, 5);
    expect(meninoRes.scores.gunning_fox).toBeCloseTo(18.13333, 4);
    expect(meninoRes.scores.ttr).toBeCloseTo(1.0, 4);
    expect(meninoRes.scores.brunet).toBeCloseTo(5.20226, 4);
    expect(meninoRes.scores.honore).toBeCloseTo(1079.18125, 4);
    expect(meninoRes.scores.words_per_sentence).toBeCloseTo(12.0, 4);
    expect(meninoRes.scores.sentence_length_standard_deviation).toBeCloseTo(0.0, 4);
    expect(meninoRes.scores.long_sentence_ratio).toBeCloseTo(0.0, 4);
    expect(meninoRes.scores.first_person_pronouns).toBeCloseTo(0.0, 4);
    expect(meninoRes.scores.conn_ratio).toBeCloseTo(0.08333, 4);
    expect(meninoRes.scores.add_neg_conn_ratio).toBeCloseTo(0.0, 4);
    expect(meninoRes.scores.tmp_pos_conn_ratio).toBeCloseTo(0.0, 4);
  });

  it('aplica o acréscimo de Dale-Chall apenas acima de 5% e inclui formas desconhecidas', () => {
    expect(analyzeLiveText('').scores.dalechall_adapted).toBe(0);
    const text = 'CASAS '.repeat(18) + 'dolo.';
    const atLimit = analyzeLiveText('Casa ' + text);
    expect(atLimit.readability.daleChall.unfamiliar.map(t => t.text)).toEqual(['dolo']);
    expect(atLimit.scores.dalechall_adapted).toBeCloseTo(0.1579 * 5 + 0.0496 * 20, 8);
    expect(analyzeLiveText(text).scores.dalechall_adapted)
      .toBeCloseTo(0.1579 * 100 / 19 + 0.0496 * 19 + 3.6365, 8);
    expect(analyzeLiveText('Xyzabc, xyzabc.').readability.daleChall.unfamiliarPct).toBe(100);
  });

  const vendorInputs = import.meta.glob<string>(
    '../pipeline/vendor/nilcmetrix/tests/inputs/*.txt',
    { query: '?raw', import: 'default', eager: true }
  );
  const vendorGoldens = import.meta.glob<Record<string, number>>(
    '../pipeline/vendor/nilcmetrix/tests/goldens/*.json',
    { import: 'default', eager: true }
  );

  it.skipIf(Object.keys(vendorInputs).length === 0)(
    'confere a paridade e as divergências documentadas nos 12 textos oficiais',
    () => {
      expect(catalog.goldenSnapshots).toHaveLength(12);
      const divergent: string[] = [];
      for (const { id, sourceInputPath, sourceGoldenPath } of catalog.goldenSnapshots) {
        const raw = vendorInputs[`../pipeline/vendor/nilcmetrix/${sourceInputPath}`];
        const golden = vendorGoldens[`../pipeline/vendor/nilcmetrix/${sourceGoldenPath}`];
        expect(raw, id).toBeTruthy();
        expect(golden, id).toBeDefined();
        const res = analyzeLiveText(raw);
        const expectedDaleChall: Record<string, number> = {
          alienista_enredo: 10.24860, memorias_postumas_cap1: 10.39171,
          nobel_circadiano: 12.31934, pau_brasil: 9.49824,
        };
        expect(res.scores.dalechall_adapted, id)
          .toBeCloseTo(expectedDaleChall[id] ?? golden.dalechall_adapted, 5);
        const differences = LIVE_METRIC_IDS.map(
          (metricId) => Math.abs(res.scores[metricId] - golden[metricId])
        );
        expect(differences.every(Number.isFinite), id).toBe(true);
        if (Math.max(...differences) < 0.00005) {
          expect(res.wordCount, id).toBe(golden.words);
          expect(res.sentenceCount, id).toBe(golden.sentences);
        } else {
          divergent.push(id);
        }
        if (id === 'nobel_circadiano') {
          expect([golden.sentences, res.sentenceCount]).toEqual([4, 5]);
          expect([golden.long_sentence_ratio, res.scores.long_sentence_ratio]).toEqual([0.75, 0.4]);
        }
        if (id === 'memorias_postumas_cap1') {
          expect([golden.sentences, res.sentenceCount]).toEqual([83, 84]);
        }
        if (id === 'alienista_enredo') {
          expect([golden.words, res.wordCount]).toEqual([725, 723]);
        }
        if (id === 'pau_brasil') {
          expect([golden.words, res.wordCount]).toEqual([110, 109]);
        }
      }
      expect(divergent.sort()).toEqual([
        'alienista_enredo', 'memorias_postumas_cap1', 'nobel_circadiano', 'pau_brasil',
      ]);
    }
  );
});
