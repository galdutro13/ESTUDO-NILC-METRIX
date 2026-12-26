/**
 * Motor client-side de conectivos fiel a `text_metrics/metrics/connectives.py`
 * e `text_metrics/utils.py:165-218` (`count_occurrences_for_all(..., ignore_pos=True)`),
 * alimentado pelas 171 entradas oficiais extraídas de `env/cohmetrix_pt_br`.
 */

import connectivesRaw from '../content/generated/connectives.json';
import type { LiveTokenizedDocument } from './ptTokenizer';

export type ConnectiveSubtype =
  | 'additive_pos'
  | 'additive_neg'
  | 'temporal_pos'
  | 'temporal_neg'
  | 'causal_pos'
  | 'causal_neg'
  | 'logic_pos'
  | 'logic_neg';

export interface ConnectiveEntry {
  id: number;
  text: string;
  tokens: string[];
  flags: ConnectiveSubtype[];
}

export interface ConnectiveMatch {
  sentenceIndex: number;
  startTokenIndex: number;
  endTokenIndex: number; // inclusivo na lista global de tokens
  startChar: number;
  endChar: number;
  matchedText: string;
  canonical: string;
  flags: ConnectiveSubtype[];
  isHomographTrap: boolean;
  trapHintPt?: string;
}

export interface ConnectiveGroupResult {
  count: number;
  ratio: number;
  rawMatches: ConnectiveMatch[];
  displaySpans: ConnectiveMatch[]; // sem sobreposição, priorizando locuções mais longas
  homographMatches: ConnectiveMatch[];
}

export interface LiveConnectivesAnalysis {
  all: ConnectiveGroupResult;
  additiveNeg: ConnectiveGroupResult;
  temporalPos: ConnectiveGroupResult;
  countsBySubtype: Record<ConnectiveSubtype, number>;
}

export const CONNECTIVES_SOURCE = connectivesRaw.source;
export const OFFICIAL_CONNECTIVES: readonly ConnectiveEntry[] =
  connectivesRaw.entries as ConnectiveEntry[];

export const CONNECTIVE_SUBTYPE_LABEL: Record<ConnectiveSubtype, string> = {
  additive_pos: 'Aditivo positivo',
  additive_neg: 'Aditivo negativo (adversativo)',
  temporal_pos: 'Temporal positivo',
  temporal_neg: 'Temporal negativo',
  causal_pos: 'Causal positivo',
  causal_neg: 'Causal negativo',
  logic_pos: 'Lógico positivo',
  logic_neg: 'Lógico negativo',
};

const HOMOGRAPH_TRAPS: Record<string, string> = {
  como: 'Pode ser verbo ("eu como") ou comparativo, mas `ignore_pos=True` sempre o conta.',
  para: 'Pode ser preposição de destino ou verbo ("ele para"), mas entra como conectivo causal.',
  antes: 'Na lista oficial é contado como adversativo e temporal mesmo em uso puramente temporal/espacial.',
  assim: 'Mesmo como advérbio de modo ("fez assim"), é contado em `tmp_pos_conn_ratio` com `ignore_pos=True`.',
  mal: 'Substantivo ("o mal") ou advérbio ("escreveu mal") conta como temporal positivo sem POS.',
  já: 'Advérbio de tempo imediato sempre contado como conectivo temporal positivo.',
  ainda: 'Advérbio de continuidade ("ainda está aqui") conta como adversativo em `add_neg_conn_ratio`.',
  apenas: 'Advérbio restritivo ("apenas dois") também consta em `tmp_pos_conn_ratio`.',
};

const ADD_NEG_ENTRIES = OFFICIAL_CONNECTIVES.filter((e) =>
  e.flags.includes('additive_neg')
);
const TMP_POS_ENTRIES = OFFICIAL_CONNECTIVES.filter((e) =>
  e.flags.includes('temporal_pos')
);

function findOccurrences(
  doc: LiveTokenizedDocument,
  entries: readonly ConnectiveEntry[]
): ConnectiveMatch[] {
  const matches: ConnectiveMatch[] = [];

  for (const sent of doc.sentences) {
    const toks = sent.tokens;
    const n = toks.length;
    for (const entry of entries) {
      const op = entry.tokens;
      const len = op.length;
      if (len === 0 || len > n) continue;

      for (let i = 0; i <= n - len; i++) {
        if (toks[i].lower !== op[0]) continue;
        let ok = true;
        for (let k = 1; k < len; k++) {
          if (toks[i + k].lower !== op[k]) {
            ok = false;
            break;
          }
        }
        if (ok) {
          const firstTok = toks[i];
          const lastTok = toks[i + len - 1];
          const trapHintPt = HOMOGRAPH_TRAPS[entry.text.toLowerCase()];
          matches.push({
            sentenceIndex: sent.index,
            startTokenIndex: firstTok.index,
            endTokenIndex: lastTok.index,
            startChar: firstTok.start,
            endChar: lastTok.end,
            matchedText: doc.rawText.slice(firstTok.start, lastTok.end),
            canonical: entry.text,
            flags: entry.flags,
            isHomographTrap: Boolean(trapHintPt),
            trapHintPt,
          });
        }
      }
    }
  }

  return matches;
}

/**
 * Seleciona spans sem sobreposição para destaque limpo sobre o texto do usuário,
 * priorizando locuções multipalavra mais longas quando houver sub-padrão contido.
 */
function resolveNonOverlappingSpans(matches: ConnectiveMatch[]): ConnectiveMatch[] {
  const sorted = [...matches].sort((a, b) => {
    if (a.startChar !== b.startChar) return a.startChar - b.startChar;
    return b.endChar - b.startChar - (a.endChar - a.startChar);
  });

  const accepted: ConnectiveMatch[] = [];
  let cursorEnd = -1;

  for (const m of sorted) {
    if (m.startChar >= cursorEnd) {
      accepted.push(m);
      cursorEnd = m.endChar;
    }
  }

  return accepted;
}

function summarizeGroup(
  rawMatches: ConnectiveMatch[],
  totalWords: number
): ConnectiveGroupResult {
  const displaySpans = resolveNonOverlappingSpans(rawMatches);
  const homographMatches = rawMatches.filter((m) => m.isHomographTrap);
  return {
    count: rawMatches.length,
    ratio: totalWords > 0 ? rawMatches.length / totalWords : 0,
    rawMatches,
    displaySpans,
    homographMatches,
  };
}

export function analyzeConnectivesLive(
  doc: LiveTokenizedDocument
): LiveConnectivesAnalysis {
  const totalWords = doc.words.length;
  const allMatches = findOccurrences(doc, OFFICIAL_CONNECTIVES);
  const addNegMatches = findOccurrences(doc, ADD_NEG_ENTRIES);
  const tmpPosMatches = findOccurrences(doc, TMP_POS_ENTRIES);

  const countsBySubtype: Record<ConnectiveSubtype, number> = {
    additive_pos: 0,
    additive_neg: 0,
    temporal_pos: 0,
    temporal_neg: 0,
    causal_pos: 0,
    causal_neg: 0,
    logic_pos: 0,
    logic_neg: 0,
  };

  for (const m of allMatches) {
    for (const flag of m.flags) {
      countsBySubtype[flag] += 1;
    }
  }

  return {
    all: summarizeGroup(allMatches, totalWords),
    additiveNeg: summarizeGroup(addNegMatches, totalWords),
    temporalPos: summarizeGroup(tmpPosMatches, totalWords),
    countsBySubtype,
  };
}
