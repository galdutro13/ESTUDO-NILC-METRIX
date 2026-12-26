/**
 * Porte TypeScript 1:1 do separador silábico `CECISyllableSeparator` utilizado
 * como padrão oficial no NILC-Metrix (`text_metrics/tools/syllable/ceci.py`).
 *
 * Algoritmo original (ReGra):
 *   Martins, R. T.; Hasegawa, R.; Nunes, M. G. V.; Montilha, G.; Oliveira Jr., O. N. (1998).
 *   Linguistic issues in the development of ReGra: a Grammar Checker for Brazilian Portuguese.
 *   Natural Language Engineering, 4(4), 287–307. Cambridge University Press.
 *
 * Porte Python original:
 *   Copyright (C) 2014 Andre Luiz Verucci da Cunha (Coh-Metrix-Dementia / NILC-Metrix).
 *   Licenciado sob GNU GPL-3.0+ / GNU AGPL-3.0 (https://github.com/nilc-nlp/nilcmetrix).
 */

const TAB_CECI: readonly string[] = [
  ' aáãâbcçdeéêfghiíjklmnoóôõpqrstuúüvwxyz',
  'a11113311011111111111101101111101 1 101',
  'á    11110  11 0 111110   111111  1 101',
  'ã        0            0      0       0 ',
  'â    11110     11111110   11111 1 1 101',
  'b000022 200022 002 0220000220220002  0 ',
  'c0000 22 000  000  0240000  002000   0 ',
  'ç0000    000   0      0000     000   0 ',
  'd0000222200022200222220000220220002  00',
  'e1  1111111 11 0111111111 111110101 101',
  'é0   1111   11 0 1 1110   111110  1 101',
  'ê0   1111   11   1 1110   111110  1 101',
  'f0000    000   00  0 20000  0 2000   0 ',
  'g0000    000  000  0240000  0  000   0 ',
  'h0000    000   00     0000     000   0 ',
  'i1111111111111 111 11111111111111 1 101',
  'í1   11111  11 1 111111   11111   1 101',
  'j0000    000   00     0000     000   0 ',
  'k0000    000   00  0 40000  0  000   0 ',
  'l0000222200022000220220000222220002 202',
  'm00002   000   00   2400002    000   0 ',
  'n0000 22200022000222220000 22220002 202',
  'o0111311101111 011111111111111101 11101',
  'ó0   1111   11 0 111111   11111   1 101',
  'ô0   1111   11   1 111    11111   1 101',
  'õ        0                           0 ',
  'p0000 22 000  000  0 40000  044000   0 ',
  'q0000    000   00  0  0000  0  000   0 ',
  'r0000222200022000222220000222220002 202',
  's00002222000220002222200002222200022202',
  't0000    000  000  0020000  020000   0 ',
  'u0111111101111 011111101101111111 1 101',
  'ú1   11111  11 1 111111   11101   1 101',
  'ü        000   00     0000           0 ',
  'v0000    000  000  0  0000  0  000   0 ',
  'w0000    000  000  0  0000  0  000   0 ',
  'x0000222200022 002222200002222200022202',
  'y00001111000110001111100001111100011111',
  'z00002222000220002222200002222200022222',
];

const CECI_LETTERS = TAB_CECI[0];
const CECI_VOWELS = 'aáãâeéêiíoóôõuúü';
const ALPHA_REGEX = /^\p{L}$/u;

function isAlphaChar(ch: string): boolean {
  return ALPHA_REGEX.test(ch);
}

function isCeciVowel(ch: string): boolean {
  return CECI_VOWELS.includes(ch.toLowerCase());
}

function getTransition(la: string, le: string): string {
  const line = CECI_LETTERS.indexOf(la);
  const col = CECI_LETTERS.indexOf(le);
  if (line === -1 || col === -1) return ' ';
  return TAB_CECI[line][col] ?? ' ';
}

function getAction(la: string, le: string): number {
  if (!isAlphaChar(la)) return 2;
  if (!isAlphaChar(le)) return 3;
  const code = getTransition(la, le);
  if (code.trim() === '') return 0;
  return Number(code);
}

/**
 * Separa uma palavra portuguesa em sílabas usando exatamente a tabela
 * e a máquina de estados de `CECISyllableSeparator.separate` (`ceci.py:55-127`).
 */
export function separateSyllablesCeci(rawWord: string): string[] {
  const trimmed = rawWord.trim();
  if (!trimmed) return [];

  let word = trimmed;
  let hasCrasis = false;
  if (word[0] === 'à') {
    hasCrasis = true;
    word = 'a' + word.slice(1);
  } else if (word[0] === 'À') {
    hasCrasis = true;
    word = 'A' + word.slice(1);
  }

  word += ' ';
  let noSyllables = 1;
  let startSyllable = true;
  let result = word[0];
  let la = 0;
  let le = 1;

  while (le < word.length) {
    const action = getAction(word[la].toLowerCase(), word[le].toLowerCase());

    if (action === 0) {
      result += word[le];
      startSyllable = false;
    } else if (action === 1) {
      result += ' ';
      noSyllables += 1;
      result += word[le];
      startSyllable = true;
    } else if (action === 2) {
      if (startSyllable && noSyllables > 1) {
        result = result.slice(0, -2) + result.slice(-1);
        noSyllables -= 1;
      }
      result += ' ';
      noSyllables += 1;
      result += word[le];
      startSyllable = true;
    } else if (action === 3) {
      if (startSyllable && !isCeciVowel(word[la]) && noSyllables !== 1) {
        if (result.length > 2) {
          result = result.slice(0, -2) + result.slice(-1);
        }
        noSyllables -= 1;
      }
      result += ' ';
      noSyllables += 1;
      result += word[le];
      startSyllable = true;
    } else if (action === 4) {
      if (startSyllable && noSyllables === 1) {
        result += word[le];
        startSyllable = false;
      } else {
        if (startSyllable && noSyllables > 1) {
          result = result.slice(0, -2) + result.slice(-1);
          noSyllables -= 1;
        }
        result += ' ';
        noSyllables += 1;
        result += word[le];
        startSyllable = true;
      }
    }

    la += 1;
    le += 1;
  }

  if (hasCrasis) {
    result = 'à' + result.slice(1);
  }

  return result.trim().split(' ').filter(Boolean);
}
