import familiarForms from '../content/generated/dalechall.json';
/**
 * Fachada unificada de análise ao vivo 100% client-side para as 13 métricas
 * viáveis no navegador com alta fidelidade ao NILC-Metrix:
 *  - Faixa 1 (9 métricas): superfície, silabificação CECI e pronomes pessoais
 *  - Faixa 2 (4 métricas): Dale-Chall e conectivos com a tabela oficial de 171 entradas (ignore_pos=True)
 */

import {
  classifySentenceLengthBuckets,
  computeSentenceDispersion,
  computeSentenceLengthStats,
  type SentenceBucketStats,
  type SentenceDispersionStats,
  type SentenceLengthStats,
} from './descriptiveMetrics';
import {
  computeBrunet,
  computeClassicTtr,
  computeHonore,
  computeMattr,
} from './lexicalDiversity';
import {
  classifyFleschBand,
  computeFleschPt,
  computeDaleChallAdapted,
  splitSyllablesPt,
} from './readability';
import {
  analyzeConnectivesLive,
  type LiveConnectivesAnalysis,
} from './connectivesEngine';
import {
  tokenizePortugueseText,
  type LiveToken,
  type LiveTokenizedDocument,
} from './ptTokenizer';

const daleChallVocabulary = new Set(familiarForms);

export const LIVE_MAX_CHARS = 25000;

export const LIVE_METRIC_IDS = [
  'words_per_sentence',
  'sentence_length_standard_deviation',
  'long_sentence_ratio',
  'flesch',
  'gunning_fox',
  'dalechall_adapted',
  'ttr',
  'brunet',
  'honore',
  'first_person_pronouns',
  'conn_ratio',
  'add_neg_conn_ratio',
  'tmp_pos_conn_ratio',
] as const;

export type LiveMetricId = (typeof LIVE_METRIC_IDS)[number];

export interface LiveMetricMetaEntry {
  tier: 'surface' | 'light-lexicon';
  tierLabelPt: string;
  group: 'sentences' | 'readability' | 'diversity' | 'pronouns' | 'connectives';
  decimals: number;
}

export const LIVE_METRIC_META: Record<LiveMetricId, LiveMetricMetaEntry> = {
  words_per_sentence: {
    tier: 'surface',
    tierLabelPt: 'Superfície',
    group: 'sentences',
    decimals: 2,
  },
  sentence_length_standard_deviation: {
    tier: 'surface',
    tierLabelPt: 'Superfície',
    group: 'sentences',
    decimals: 2,
  },
  long_sentence_ratio: {
    tier: 'surface',
    tierLabelPt: 'Superfície',
    group: 'sentences',
    decimals: 3,
  },
  flesch: {
    tier: 'surface',
    tierLabelPt: 'CECI PT-BR',
    group: 'readability',
    decimals: 2,
  },
  dalechall_adapted: {
    tier: 'light-lexicon',
    tierLabelPt: 'DELAF e Biderman',
    group: 'readability',
    decimals: 3,
  },
  gunning_fox: {
    tier: 'surface',
    tierLabelPt: 'CECI PT-BR',
    group: 'readability',
    decimals: 2,
  },
  ttr: {
    tier: 'surface',
    tierLabelPt: 'Superfície',
    group: 'diversity',
    decimals: 3,
  },
  brunet: {
    tier: 'surface',
    tierLabelPt: 'Superfície',
    group: 'diversity',
    decimals: 2,
  },
  honore: {
    tier: 'surface',
    tierLabelPt: 'Superfície',
    group: 'diversity',
    decimals: 2,
  },
  first_person_pronouns: {
    tier: 'surface',
    tierLabelPt: 'Lista fechada (10 pronomes)',
    group: 'pronouns',
    decimals: 3,
  },
  conn_ratio: {
    tier: 'light-lexicon',
    tierLabelPt: 'Lista oficial (171 conectivos · ignore_pos=True)',
    group: 'connectives',
    decimals: 3,
  },
  add_neg_conn_ratio: {
    tier: 'light-lexicon',
    tierLabelPt: 'Lista oficial (10 adversativos · ignore_pos=True)',
    group: 'connectives',
    decimals: 3,
  },
  tmp_pos_conn_ratio: {
    tier: 'light-lexicon',
    tierLabelPt: 'Lista oficial (54 temporais · ignore_pos=True)',
    group: 'connectives',
    decimals: 3,
  },
};

const LIVE_METRIC_SET = new Set<string>(LIVE_METRIC_IDS);

export function isLiveAnalyzableMetric(id: string): id is LiveMetricId {
  return LIVE_METRIC_SET.has(id);
}

export interface LiveTrapPreset {
  buttonLabelPt: string;
  explanationPt: string;
  text: string;
}

export const LIVE_TRAP_PRESETS: Record<LiveMetricId, LiveTrapPreset> = {
  dalechall_adapted: {
    buttonLabelPt: 'Armadilha: limite de 5%',
    explanationPt: 'Apenas “dolo” fica fora da lista em 20 palavras. Remova uma palavra familiar para ultrapassar 5% e observar o acréscimo de 3,6365.',
    text: 'O juiz ouviu as partes e também a criança. Depois ele explicou que o caso era muito grave. Havia dolo.',
  },
  flesch: {
    buttonLabelPt: 'Armadilha: Jargão curto',
    explanationPt:
      'Frases curtíssimas e palavras monossilábicas/dissilábicas técnicas enganam o Flesch, que classifica o texto jurídico como "muito fácil".',
    text: 'O réu tem dolo. O juiz vê nexo. A lei fixa o ônus. O ato gera risco. O bem vai a hasta.',
  },
  gunning_fox: {
    buttonLabelPt: 'Armadilha: Polissílabas simples',
    explanationPt:
      'Palavras cotidianas com 3+ sílabas ("professora", "bicicleta", "chocolate") empurram o Gunning Fog para nível universitário no português.',
    text: 'A professora preparou chocolate para comemorar o aniversário da estudante. A menina pedalou sua bicicleta amarela pela avenida iluminada.',
  },
  words_per_sentence: {
    buttonLabelPt: 'Armadilha: Outlier + abreviação',
    explanationPt:
      'Três frases telegráficas mascaradas por um único período gigante elevam a média muito acima da mediana.',
    text: 'Choveu forte. A rua alagou. O trânsito parou. Entretanto, conforme o relatório divulgado pela defesa civil municipal após a inspeção técnica realizada durante toda a madrugada nos bairros ribeirinhos afetados pela tempestade, os moradores devem aguardar a liberação oficial das vias principais.',
  },
  sentence_length_standard_deviation: {
    buttonLabelPt: 'Armadilha: 1 frase (ddof=0 → 0,00)',
    explanationPt:
      'Com uma única sentença longa, `np.std(..., ddof=0)` retorna 0,00 — igual a um texto com ritmo perfeitamente constante.',
    text: 'Quando um texto inteiro é redigido em um único período extenso cheio de intercalações e modificadores encadeados, o desvio-padrão populacional colapsa para zero porque não há segunda frase para comparar.',
  },
  long_sentence_ratio: {
    buttonLabelPt: 'Armadilha: Fronteira 15 → 16 palavras',
    explanationPt:
      'Todas as frases têm 15 palavras (`long_sentence_ratio = 0,000`). Adicione apenas 1 palavra em cada frase para saltar para `1,000`!',
    text: 'A equipe revisou o protocolo clínico completo antes de liberar a vacina no posto municipal. O boletim semanal confirmou a queda constante nos casos graves registrados na região sul inteira.',
  },
  ttr: {
    buttonLabelPt: 'Armadilha: Repetição longa (>100 tokens)',
    explanationPt:
      'Quando o texto ultrapassa 100 palavras com vocabulário repetitivo, a TTR clássica despenca enquanto o MATTR (janela w=100) se estabiliza.',
    text: 'O sistema analisa o texto e mede o texto com rigor. O texto curto parece rico porque cada palavra aparece poucas vezes no texto. Quando o texto cresce e repete o tema do texto em novas frases sobre o mesmo texto, a razão clássica cai sem parar. O sistema analisa o texto e mede o texto com rigor. O texto curto parece rico porque cada palavra aparece poucas vezes no texto. Quando o texto cresce e repete o tema do texto em novas frases sobre o mesmo texto, a razão clássica cai sem parar. O sistema analisa o texto e mede o texto com rigor no estudo de PLN.',
  },
  brunet: {
    buttonLabelPt: 'Armadilha: Escala invertida',
    explanationPt:
      'Repare que aumentar a repetição de palavras FAZ O ÍNDICE DE BRUNET SUBIR (pior diversidade), ao contrário do TTR.',
    text: 'A casa tem porta. A porta da casa abre. A casa tem janela e a janela da casa fecha. A porta e a janela ficam na casa.',
  },
  honore: {
    buttonLabelPt: 'Armadilha: Singularidade V₁ = V',
    explanationPt:
      'Sem nenhuma palavra repetida, `1 − V₁/V = 0` aciona a guarda artificial `divisor = 0.1` (`tokens.py:300-302`), derrubando o escore de forma não-monotônica.',
    text: 'Pesquisadores brasileiros avaliaram métricas linguísticas complexas durante seminário acadêmico interdisciplinar hoje.',
  },
  first_person_pronouns: {
    buttonLabelPt: 'Armadilha: Sujeito oculto + "a gente"',
    explanationPt:
      'Verbos na 1ª pessoa sem pronome explícito e a forma "a gente" não entram na lista `[eu, nós]` de `aic.py` — a métrica retorna `0,000`!',
    text: 'Acordamos cedo, revisamos todos os dados da pesquisa e apresentamos o relatório. A gente percebeu que ele concordou com a proposta.',
  },
  conn_ratio: {
    buttonLabelPt: 'Armadilha: Homógrafos (ignore_pos=True)',
    explanationPt:
      'Sem POS tagger, "como" (verbo comer) e "para" (verbo parar / preposição) são contados como conectivos reais em `connectives.py`.',
    text: 'Eu como frutas pela manhã e o ônibus para na esquina. A criança corre para a escola e como pão caseiro.',
  },
  add_neg_conn_ratio: {
    buttonLabelPt: 'Armadilha: "antes" temporal e "ainda"',
    explanationPt:
      'Como `add_neg_conn_ratio` roda com `ignore_pos=True`, "antes" temporal e "ainda" de continuidade disparam falsos positivos adversativos.',
    text: 'O laboratório abriu antes das oito horas e a equipe ainda organizava as amostras antes do início da aula.',
  },
  tmp_pos_conn_ratio: {
    buttonLabelPt: 'Armadilha: "assim" modal e "mal"',
    explanationPt:
      'As palavras "assim" (modo), "mal" (substantivo/modo) e "apenas" (restrição) entram na lista de 54 temporais positivos sem checar classe gramatical.',
    text: 'O projeto avançou assim mesmo, com apenas dois sensores. O mal foi corrigido quando o equipamento funcionava mal.',
  },
};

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

export interface LivePronounSpan {
  startChar: number;
  endChar: number;
  text: string;
  kind: 'first-person' | 'other-personal' | 'a-gente';
}

export interface LiveSyllableToken {
  token: LiveToken;
  syllables: string[];
  isComplex3: boolean;
  isComplex4: boolean;
}

export interface LiveTextAnalysis {
  rawText: string;
  truncated: boolean;
  charCount: number;
  wordCount: number;
  sentenceCount: number;
  doc: LiveTokenizedDocument;

  scores: Record<LiveMetricId, number>;

  sentences: {
    lengths: number[];
    stats: SentenceLengthStats;
    dispersion: SentenceDispersionStats;
    buckets: SentenceBucketStats;
  };

  readability: {
    syllablesTotal: number;
    asl: number;
    asw: number;
    flesch: number;
    fleschBand: { labelPt: string; tone: 'low' | 'mid' | 'high' };
    daleChall: ReturnType<typeof computeDaleChallAdapted> & {
      unfamiliar: LiveToken[];
      unfamiliarPct: number;
    };
    gunningFog: number;
    gunningFogAt4: number;
    complex3Count: number;
    complex3Pct: number;
    complex4Count: number;
    syllableTokens: LiveSyllableToken[];
  };

  diversity: {
    n: number;
    v: number;
    v1: number;
    hapaxRatio: number;
    classicTtr: number;
    mattr100: number;
    brunet: number;
    honore: number;
    honoreGuardTriggered: boolean;
    wordFreq: Map<string, number>;
  };

  pronouns: {
    firstPersonCount: number;
    otherPersonalCount: number;
    totalPersonalCount: number;
    ratio: number;
    aGenteCount: number;
    spans: LivePronounSpan[];
  };

  connectives: LiveConnectivesAnalysis;
}

export function analyzeLiveText(
  inputText: string,
  options: { catalogSyllables?: ReadonlyMap<string, string[]> } = {}
): LiveTextAnalysis {
  const truncated = inputText.length > LIVE_MAX_CHARS;
  const rawText = truncated ? inputText.slice(0, LIVE_MAX_CHARS) : inputText;
  const doc = tokenizePortugueseText(rawText);

  const wordCount = doc.words.length;
  const sentenceCount = doc.sentences.length;
  const lengths = doc.sentences.map((s) => s.words.length);

  // 1. Sentenças: words_per_sentence, sentence_length_standard_deviation, long_sentence_ratio
  const sentStats = computeSentenceLengthStats(lengths);
  const dispersion = computeSentenceDispersion(lengths);
  const buckets = classifySentenceLengthBuckets(lengths);

  // 2. Leiturabilidade: CECI para Flesch e Fog, DELAF/Biderman para Dale-Chall.
  const syllableTokens: LiveSyllableToken[] = doc.words.map((token) => {
    const syllables =
      options.catalogSyllables?.get(token.text) ?? splitSyllablesPt(token.text);
    const count = Math.max(syllables.length, 1);
    return {
      token,
      syllables: syllables.length > 0 ? syllables : [token.text],
      isComplex3: count >= 3,
      isComplex4: count >= 4,
    };
  });

  const syllablesTotal = syllableTokens.reduce(
    (acc, item) => acc + item.syllables.length,
    0
  );
  const asl = sentenceCount > 0 ? wordCount / sentenceCount : 0;
  // Dale-Chall inclui todas as palavras, inclusive formas ausentes do DELAF.
  const unfamiliar = doc.words.filter((token) => !daleChallVocabulary.has(token.lower));
  const unfamiliarPct = wordCount ? (unfamiliar.length / wordCount) * 100 : 0;
  const daleChall = { ...computeDaleChallAdapted(unfamiliarPct, asl), unfamiliar, unfamiliarPct };
  const asw = wordCount > 0 ? syllablesTotal / wordCount : 0;
  const flesch = wordCount > 0 && sentenceCount > 0 ? computeFleschPt(asl, asw) : 0;
  const fleschBand = classifyFleschBand(flesch);

  const complex3Count = syllableTokens.filter((t) => t.isComplex3).length;
  const complex4Count = syllableTokens.filter((t) => t.isComplex4).length;
  const complex3Pct = wordCount > 0 ? (100 * complex3Count) / wordCount : 0;
  const complex4Pct = wordCount > 0 ? (100 * complex4Count) / wordCount : 0;
  const gunningFog =
    wordCount > 0 && sentenceCount > 0 ? 0.4 * (asl + complex3Pct) : 0;
  const gunningFogAt4 =
    wordCount > 0 && sentenceCount > 0 ? 0.4 * (asl + complex4Pct) : 0;

  // 3. Diversidade lexical: ttr (MATTR w=100), brunet, honore
  const lowerWords = doc.words.map((w) => w.lower);
  const wordFreq = new Map<string, number>();
  for (const w of lowerWords) {
    wordFreq.set(w, (wordFreq.get(w) ?? 0) + 1);
  }
  const v = wordFreq.size;
  let v1 = 0;
  for (const c of wordFreq.values()) {
    if (c === 1) v1 += 1;
  }
  const hapaxRatio = v > 0 ? v1 / v : 0;
  const classicTtr = computeClassicTtr(lowerWords);
  const mattr100 = computeMattr(lowerWords, 100);
  const brunet = computeBrunet(wordCount, v);
  const honore = computeHonore(lowerWords);
  const honoreGuardTriggered = v > 0 && v1 === v;

  // 4. Pronomes pessoais (first_person_pronouns) + detecção didática de "a gente"
  let firstPersonCount = 0;
  let otherPersonalCount = 0;
  let aGenteCount = 0;
  const pronounSpans: LivePronounSpan[] = [];

  for (const sent of doc.sentences) {
    for (let i = 0; i < sent.tokens.length; i++) {
      const tok = sent.tokens[i];
      if (tok.isWord && ALL_PERSONAL_PRONOUNS.has(tok.lower)) {
        const isFirst = FIRST_PERSON_SET.has(tok.lower);
        if (isFirst) firstPersonCount += 1;
        else otherPersonalCount += 1;
        pronounSpans.push({
          startChar: tok.start,
          endChar: tok.end,
          text: tok.text,
          kind: isFirst ? 'first-person' : 'other-personal',
        });
      } else if (
        tok.lower === 'a' &&
        i + 1 < sent.tokens.length &&
        sent.tokens[i + 1].lower === 'gente'
      ) {
        const nextTok = sent.tokens[i + 1];
        aGenteCount += 1;
        pronounSpans.push({
          startChar: tok.start,
          endChar: nextTok.end,
          text: rawText.slice(tok.start, nextTok.end),
          kind: 'a-gente',
        });
      }
    }
  }

  const totalPersonalCount = firstPersonCount + otherPersonalCount;
  const firstPersonRatio =
    totalPersonalCount > 0 ? firstPersonCount / totalPersonalCount : 0;

  // 5. Conectivos oficiais (171 entradas, ignore_pos=True)
  const connectives = analyzeConnectivesLive(doc);

  const scores: Record<LiveMetricId, number> = {
    words_per_sentence: sentStats.mean,
    sentence_length_standard_deviation: dispersion.stdPop,
    long_sentence_ratio: buckets.veryLongRatio,
    flesch,
    gunning_fox: gunningFog,
    dalechall_adapted: daleChall.score,
    ttr: mattr100,
    brunet,
    honore,
    first_person_pronouns: firstPersonRatio,
    conn_ratio: connectives.all.ratio,
    add_neg_conn_ratio: connectives.additiveNeg.ratio,
    tmp_pos_conn_ratio: connectives.temporalPos.ratio,
  };

  return {
    rawText,
    truncated,
    charCount: inputText.length,
    wordCount,
    sentenceCount,
    doc,
    scores,
    sentences: {
      lengths,
      stats: sentStats,
      dispersion,
      buckets,
    },
    readability: {
      daleChall,
      syllablesTotal,
      asl,
      asw,
      flesch,
      fleschBand,
      gunningFog,
      gunningFogAt4,
      complex3Count,
      complex3Pct,
      complex4Count,
      syllableTokens,
    },
    diversity: {
      n: wordCount,
      v,
      v1,
      hapaxRatio,
      classicTtr,
      mattr100,
      brunet,
      honore,
      honoreGuardTriggered,
      wordFreq,
    },
    pronouns: {
      firstPersonCount,
      otherPersonalCount,
      totalPersonalCount,
      ratio: firstPersonRatio,
      aGenteCount,
      spans: pronounSpans,
    },
    connectives,
  };
}
