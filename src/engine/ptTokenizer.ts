/**
 * Tokenizador e sentenciador determinístico client-side para Português Brasileiro,
 * preservando offsets exatos (start, end) no texto original do usuário para
 * permitir destaques visuais contínuos sem alterar espaços ou pontuação.
 *
 * Alinhado à estrutura de `resource_pool.py` (`_sentences`, `_tokens`, `_all_words`)
 * do NILC-Metrix (NLTK Punkt PT + word_tokenize + filtragem não-pontuação).
 */

export interface LiveToken {
  index: number;
  wordIndex: number | null;
  sentenceIndex: number;
  text: string;
  lower: string;
  start: number;
  end: number;
  isWord: boolean;
}

export interface LiveSentence {
  index: number;
  text: string;
  start: number;
  end: number;
  tokens: LiveToken[];
  words: LiveToken[];
}

export interface LiveTokenizedDocument {
  rawText: string;
  sentences: LiveSentence[];
  tokens: LiveToken[];
  words: LiveToken[];
}

const PT_ABBREVIATIONS = new Set([
  'sr',
  'sra',
  'srs',
  'sras',
  'dr',
  'dra',
  'drs',
  'dras',
  'prof',
  'profa',
  'profs',
  'art',
  'obs',
  'etc',
  'ex',
  'pág',
  'pag',
  'núm',
  'num',
  'tel',
  'av',
  'd',
  'sto',
  'sta',
  'ltda',
  'fig',
  'cap',
]);

// Pontos e vírgulas entre dígitos pertencem ao número (1.000,50). A pontuação final fica fora.
const TOKEN_REGEX = /\d+(?:[.,]\d+)+|[A-Za-zÀ-ÖØ-öø-ÿ0-9]+(?:-[A-Za-zÀ-ÖØ-öø-ÿ0-9]+)*|[^\s]/g;
const WORD_TEST_REGEX = /[A-Za-zÀ-ÖØ-öø-ÿ0-9]/;
const SENTENCE_BREAK_REGEX = /([.!?…]+[”"’')\]»]*)(\s+)/g;

interface TextSpan {
  start: number;
  end: number;
}

function splitParagraphSpans(rawText: string): TextSpan[] {
  const spans: TextSpan[] = [];
  const lineRegex = /[^\r\n]+/g;
  for (const match of rawText.matchAll(lineRegex)) {
    const raw = match[0];
    const leadTrim = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const start = (match.index ?? 0) + leadTrim;
    spans.push({ start, end: start + trimmed.length });
  }
  return spans;
}

function endsWithPtAbbreviation(segment: string): boolean {
  const match = segment.match(/([A-Za-zÀ-ÖØ-öø-ÿ]+)\.$/);
  if (!match) return false;
  return PT_ABBREVIATIONS.has(match[1].toLowerCase());
}

export function splitPortugueseSentenceSpans(rawText: string): TextSpan[] {
  const paragraphSpans = splitParagraphSpans(rawText);
  const sentenceSpans: TextSpan[] = [];

  for (const para of paragraphSpans) {
    const paraText = rawText.slice(para.start, para.end);
    let curStart = 0;

    for (const match of paraText.matchAll(SENTENCE_BREAK_REGEX)) {
      const punctPart = match[1];
      const matchIndex = match.index ?? 0;
      const breakEnd = matchIndex + punctPart.length;
      const nextStart = matchIndex + match[0].length;
      const candidate = paraText.slice(curStart, breakEnd);

      // Evita quebra falsa em abreviações comuns em PT-BR (Dr., Sra., Art., D., etc.)
      if (punctPart === '.' && endsWithPtAbbreviation(candidate)) {
        continue;
      }

      // Reticências seguidas de letra minúscula continuam a mesma sentença
      if (
        (punctPart.startsWith('...') || punctPart.startsWith('…')) &&
        nextStart < paraText.length &&
        /^[a-zà-öø-ÿ]/.test(paraText.slice(nextStart))
      ) {
        continue;
      }

      const trimmed = candidate.trim();
      if (trimmed) {
        const lead = candidate.length - candidate.trimStart().length;
        sentenceSpans.push({
          start: para.start + curStart + lead,
          end: para.start + curStart + lead + trimmed.length,
        });
      }
      curStart = nextStart;
    }

    if (curStart < paraText.length) {
      const tail = paraText.slice(curStart);
      const trimmed = tail.trim();
      if (trimmed) {
        const lead = tail.length - tail.trimStart().length;
        sentenceSpans.push({
          start: para.start + curStart + lead,
          end: para.start + curStart + lead + trimmed.length,
        });
      }
    }
  }

  return sentenceSpans;
}

export function splitPortugueseSentences(rawText: string): string[] {
  return splitPortugueseSentenceSpans(rawText).map((s) =>
    rawText.slice(s.start, s.end)
  );
}

export function tokenizePortugueseText(rawText: string): LiveTokenizedDocument {
  const sentenceSpans = splitPortugueseSentenceSpans(rawText);
  const sentences: LiveSentence[] = [];
  const allTokens: LiveToken[] = [];
  const allWords: LiveToken[] = [];

  let globalTokenIndex = 0;
  let globalWordIndex = 0;

  for (let sIdx = 0; sIdx < sentenceSpans.length; sIdx++) {
    const span = sentenceSpans[sIdx];
    const sentText = rawText.slice(span.start, span.end);
    const sentTokens: LiveToken[] = [];
    const sentWords: LiveToken[] = [];

    for (const match of sentText.matchAll(TOKEN_REGEX)) {
      const tokText = match[0];
      const relIndex = match.index ?? 0;
      const isWord = WORD_TEST_REGEX.test(tokText);
      const token: LiveToken = {
        index: globalTokenIndex,
        wordIndex: isWord ? globalWordIndex : null,
        sentenceIndex: sIdx,
        text: tokText,
        lower: tokText.toLowerCase(),
        start: span.start + relIndex,
        end: span.start + relIndex + tokText.length,
        isWord,
      };

      globalTokenIndex += 1;
      sentTokens.push(token);
      allTokens.push(token);

      if (isWord) {
        globalWordIndex += 1;
        sentWords.push(token);
        allWords.push(token);
      }
    }

    sentences.push({
      index: sIdx,
      text: sentText,
      start: span.start,
      end: span.end,
      tokens: sentTokens,
      words: sentWords,
    });
  }

  return {
    rawText,
    sentences,
    tokens: allTokens,
    words: allWords,
  };
}
